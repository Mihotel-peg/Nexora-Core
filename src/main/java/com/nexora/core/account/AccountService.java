package com.nexora.core.account;

import com.nexora.core.common.BizException;
import com.nexora.core.security.PasswordCrypto;
import com.nexora.core.txn.TransactionRecord;
import com.nexora.core.txn.TransactionRepository;
import com.nexora.core.user.User;
import com.nexora.core.user.UserRepository;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

/**
 * 账户核心服务：开户、存款、提现、余额、交易流水。
 *
 * <p>所有资金类操作都必须携带 6 位交易密码，服务端统一用
 * {@link #requirePayPassword(Long, String)} 校验，前端无法绕过。</p>
 */
@Service
public class AccountService {

    /** 允许的出入金渠道 */
    public static final Set<String> CHANNELS = Set.of("BANK_CARD", "WECHAT", "ALIPAY");
    /** 单笔金额上限（演示用，避免误输入天文数字） */
    private static final BigDecimal MAX_AMOUNT = new BigDecimal("50000000.00");

    private final AccountRepository accountRepository;
    private final UserRepository userRepository;
    private final TransactionRepository transactionRepository;
    private final PasswordCrypto crypto;
    private final SecureRandom random = new SecureRandom();

    public AccountService(AccountRepository accountRepository,
                          UserRepository userRepository,
                          TransactionRepository transactionRepository,
                          PasswordCrypto crypto) {
        this.accountRepository = accountRepository;
        this.userRepository = userRepository;
        this.transactionRepository = transactionRepository;
        this.crypto = crypto;
    }

    // ------------------------------------------------------------------ 开户

    /** 注册成功后自动开户（账号 NX + 14 位随机数字） */
    @Transactional
    public Account openFor(User user) {
        Account account = new Account();
        account.setUserId(user.getId());
        account.setAccountNo(generateAccountNo());
        account.setBalance(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        account.setCreatedAt(LocalDateTime.now());
        account.setUpdatedAt(LocalDateTime.now());
        return accountRepository.save(account);
    }

    @Transactional(readOnly = true)
    public Account requireByUserId(Long userId) {
        return accountRepository.findByUserId(userId)
                .orElseThrow(() -> new BizException(404, "账户不存在"));
    }

    // -------------------------------------------------------------- 交易密码

    /** 校验交易密码：未设置 → 引导设置；不匹配 → 明确报错 */
    @Transactional(readOnly = true)
    public void requirePayPassword(Long userId, String payPassword) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BizException(404, "用户不存在"));
        if (!user.isPayPasswordSet() || user.getPayPasswordHash() == null) {
            throw new BizException(400, "尚未设置交易密码，请先前往“我的-交易密码”设置");
        }
        if (payPassword == null || !payPassword.matches("\\d{6}")) {
            throw new BizException("请输入 6 位数字交易密码");
        }
        if (!crypto.matches(payPassword, user.getPayPasswordHash())) {
            throw new BizException("交易密码错误");
        }
    }

    // ------------------------------------------------------------------ 存款

    /**
     * 从他行卡 / 微信 / 支付宝入金。
     *
     * @param channel BANK_CARD | WECHAT | ALIPAY
     */
    @Transactional
    public BalanceView deposit(Long userId, BigDecimal amount, String channel, String payPassword) {
        requirePayPassword(userId, payPassword);
        BigDecimal value = normalizeAmount(amount);
        String normalizedChannel = normalizeChannel(channel);

        Account account = requireByUserId(userId);
        account.setBalance(account.getBalance().add(value));
        account.setUpdatedAt(LocalDateTime.now());
        try {
            accountRepository.saveAndFlush(account);
        } catch (OptimisticLockingFailureException e) {
            throw new BizException(409, "账户正在被其他操作占用，请稍后重试");
        }

        writeTxn(account, "DEPOSIT", normalizedChannel, value, "从" + channelLabel(normalizedChannel) + "存入");
        return new BalanceView(account.getAccountNo(), account.getBalance());
    }

    // ------------------------------------------------------------------ 提现

    /** 提现到银行卡 / 微信 / 支付宝，余额不足直接拒绝 */
    @Transactional
    public BalanceView withdraw(Long userId, BigDecimal amount, String channel, String payPassword) {
        requirePayPassword(userId, payPassword);
        BigDecimal value = normalizeAmount(amount);
        String normalizedChannel = normalizeChannel(channel);

        Account account = requireByUserId(userId);
        if (account.getBalance().compareTo(value) < 0) {
            throw new BizException("可用余额不足");
        }
        account.setBalance(account.getBalance().subtract(value));
        account.setUpdatedAt(LocalDateTime.now());
        try {
            accountRepository.saveAndFlush(account);
        } catch (OptimisticLockingFailureException e) {
            throw new BizException(409, "账户正在被其他操作占用，请稍后重试");
        }

        writeTxn(account, "WITHDRAW", normalizedChannel, value.negate(), "提现至" + channelLabel(normalizedChannel));
        return new BalanceView(account.getAccountNo(), account.getBalance());
    }

    // ------------------------------------------------------------------ 查询

    @Transactional(readOnly = true)
    public BalanceView balance(Long userId) {
        Account account = requireByUserId(userId);
        return new BalanceView(account.getAccountNo(), account.getBalance());
    }

    @Transactional(readOnly = true)
    public List<TransactionRecord> recentTransactions(Long userId, int limit) {
        List<TransactionRecord> all = transactionRepository.findByUserIdOrderByIdDesc(userId);
        return all.stream().limit(Math.max(1, Math.min(limit, 200))).toList();
    }

    /** 供理财/贷款服务在内部记账（入账为正、出账为负） */
    @Transactional
    public void applyDelta(Long userId, BigDecimal delta, String type, String memo) {
        Account account = requireByUserId(userId);
        BigDecimal next = account.getBalance().add(delta);
        if (next.compareTo(BigDecimal.ZERO) < 0) {
            throw new BizException("可用余额不足");
        }
        account.setBalance(next);
        account.setUpdatedAt(LocalDateTime.now());
        accountRepository.saveAndFlush(account);
        writeTxn(account, type, "SYSTEM", delta, memo);
    }

    // ---------------------------------------------------------------- 内部方法

    private void writeTxn(Account account, String type, String channel, BigDecimal signedAmount, String memo) {
        TransactionRecord txn = new TransactionRecord();
        txn.setUserId(account.getUserId());
        txn.setAccountId(account.getId());
        txn.setType(type);
        txn.setChannel(channel);
        txn.setAmount(signedAmount);
        txn.setBalanceAfter(account.getBalance());
        txn.setMemo(memo);
        txn.setCreatedAt(LocalDateTime.now());
        transactionRepository.save(txn);
    }

    private BigDecimal normalizeAmount(BigDecimal amount) {
        if (amount == null) {
            throw new BizException("请输入金额");
        }
        BigDecimal value = amount.setScale(2, RoundingMode.HALF_UP);
        if (value.compareTo(new BigDecimal("0.01")) < 0) {
            throw new BizException("金额必须大于 0");
        }
        if (value.compareTo(MAX_AMOUNT) > 0) {
            throw new BizException("单笔金额不能超过 5,000 万");
        }
        return value;
    }

    private String normalizeChannel(String channel) {
        String value = channel == null ? "" : channel.trim().toUpperCase();
        if (!CHANNELS.contains(value)) {
            throw new BizException("不支持的渠道");
        }
        return value;
    }

    private String channelLabel(String channel) {
        return switch (channel) {
            case "BANK_CARD" -> "银行卡";
            case "WECHAT" -> "微信";
            case "ALIPAY" -> "支付宝";
            default -> channel;
        };
    }

    private String generateAccountNo() {
        StringBuilder sb = new StringBuilder("NX");
        for (int i = 0; i < 14; i++) {
            sb.append(random.nextInt(10));
        }
        return sb.toString();
    }

    /** 余额视图 */
    public record BalanceView(String accountNo, BigDecimal balance) {
    }
}
