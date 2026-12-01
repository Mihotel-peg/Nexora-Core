/* =============================================================================
   views/app.js —— 金库工作台
   首页 / 存款 / 提现 / 理财 / 贷款 / 流水 / 我的
   所有资金类操作统一走 pinSheet（6 位交易密码）→ 后端二次校验
   ============================================================================= */

import { api, session, money, CHANNEL_LABEL, TYPE_LABEL } from '../api.js';
import {
  icon, toast, toastOk, toastErr, pinSheet, openSheet, withLoading,
  formatDate, escapeHtml, bindSpotlight, debounce,
} from '../ui.js';
import { askSetupPayPassword } from './auth.js';

const TABS = [
  { id: 'home', label: '首页', icon: 'home' },
  { id: 'deposit', label: '存款', icon: 'deposit' },
  { id: 'withdraw', label: '提现', icon: 'withdraw' },
  { id: 'wealth', label: '理财', icon: 'wealth' },
  { id: 'loan', label: '贷款', icon: 'loan' },
  { id: 'transactions', label: '流水', icon: 'list' },
  { id: 'profile', label: '我的', icon: 'user' },
];

const state = {
  profile: null,
  products: [],
  holdings: [],
  loans: [],
  transactions: [],
};

/* --------------------------------------------------------------- 页面骨架 */

export function appView({ params } = {}) {
  const tab = TABS.some((t) => t.id === params?.tab) ? params.tab : 'home';

  if (!session.isLoggedIn) {
    location.hash = '#auth/login';
    return { html: '<div class="page"></div>' };
  }

  const user = session.user || {};

  return {
    html: `
      <div class="workspace">
        <aside class="sidebar glass">
          <div class="sidebar__user">
            <div class="avatar">${escapeHtml((user.nickname || '寰').slice(0, 1))}</div>
            <div>
              <strong>${escapeHtml(user.nickname || '寰序用户')}</strong>
              <span>${escapeHtml(maskPhone(user.phone || ''))}</span>
            </div>
          </div>
          ${TABS.map(
            (t) => `<a class="nav-item ${t.id === tab ? 'is-active' : ''}" href="#app/${t.id}" data-nav>
                      ${icon(t.icon)}<span>${t.label}</span></a>`,
          ).join('')}
          <div class="sidebar__foot">
            寰序核心 · Nexora Core<br/>数据实时写入本机 MySQL
          </div>
        </aside>

        <div class="content" id="content">
          <div class="skeleton" style="height:220px"></div>
          <div class="skeleton" style="height:120px"></div>
        </div>
      </div>

      <nav class="tabbar">
        ${TABS.filter((t) => ['home', 'wealth', 'loan', 'transactions', 'profile'].includes(t.id))
          .map(
            (t) => `<a class="${t.id === tab ? 'is-active' : ''}" href="#app/${t.id}" data-nav>
                      ${icon(t.icon)}<span>${t.label}</span></a>`,
          )
          .join('')}
      </nav>
    `,
    nav: true,
    mount(root) {
      root.querySelectorAll('[data-spot]').forEach((el) => bindSpotlight(el));
      renderTab(tab, root).catch((err) => {
        if (err.message) toastErr(err.message);
      });
    },
  };
}

async function renderTab(tab, root) {
  const content = root.querySelector('#content');
  if (!content) return;

  await loadProfile();

  switch (tab) {
    case 'deposit':
      renderDeposit(content);
      break;
    case 'withdraw':
      renderWithdraw(content);
      break;
    case 'wealth':
      await renderWealth(content);
      break;
    case 'loan':
      await renderLoan(content);
      break;
    case 'transactions':
      await renderTransactions(content);
      break;
    case 'profile':
      renderProfile(content);
      break;
    default:
      await renderHome(content);
  }
}

async function loadProfile() {
  if (!state.profile) {
    state.profile = await api('/api/account/profile');
  }
  return state.profile;
}

/* ------------------------------------------------------------------ 首页 */

async function renderHome(content) {
  const [txns, holdings] = await Promise.all([
    api('/api/account/transactions?limit=6'),
    api('/api/wealth/holdings'),
  ]);
  state.transactions = txns;
  state.holdings = holdings;

  const p = state.profile;

  content.innerHTML = `
    <div class="content__head">
      <div>
        <h1>晚上好，${escapeHtml(p.nickname)}</h1>
        <p>这里是你的私人金库，一切数字都可追溯。</p>
      </div>
      <span class="tag tag--mint">${icon('shield', 12)} 已验证</span>
    </div>

    <section class="balance-card">
      <div class="balance-card__top">
        <span class="balance-card__label">可用余额 · CNY</span>
        <span class="tag tag--blue">活期</span>
      </div>
      <div class="balance-card__amount"><span id="balanceValue">${money(p.balance)}</span><small>元</small></div>
      <div class="balance-card__no">${escapeHtml(p.accountNo || '')}</div>
      <div class="balance-card__actions">
        <a class="btn btn--primary" href="#app/deposit" data-nav>${icon('deposit', 16)} 存入</a>
        <a class="btn btn--ghost" href="#app/withdraw" data-nav>${icon('withdraw', 16)} 提现</a>
        <a class="btn btn--quiet" href="#app/transactions" data-nav>查看全部流水 →</a>
      </div>
    </section>

    <section class="quick-grid">
      ${quickCard('deposit', '存款', '银行卡 / 微信 / 支付宝')}
      ${quickCard('withdraw', '提现', '实时回到你的渠道')}
      ${quickCard('wealth', '理财', '月利率最高 1.30%')}
      ${quickCard('loan', '贷款', '年利率低至 3%')}
    </section>

    <div class="split">
      <section class="panel glass">
        <div class="panel__head"><h2>最近流水</h2><a href="#app/transactions" data-nav>全部</a></div>
        <div class="txns">
          ${txns.length ? txns.map(txnRow).join('') : emptyBlock('还没有流水', '先存入一笔，看看金库动起来')}
        </div>
      </section>

      <section class="panel glass">
        <div class="panel__head"><h2>我的持仓</h2><a href="#app/wealth" data-nav>去理财</a></div>
        ${
          holdings.length
            ? holdings
                .slice(0, 4)
                .map(
                  (h) => `
            <div class="holding">
              <div class="holding__main">
                <div class="holding__name">${escapeHtml(h.productName)}</div>
                <div class="holding__meta">${h.termMonths} 个月 · 月利率 ${(h.monthlyRate * 100).toFixed(2)}% · ${formatDate(h.startAt)}</div>
              </div>
              <div class="holding__amount">
                <strong>${money(h.principal)}</strong>
                <span>+${money(h.expectedInterest)}</span>
              </div>
            </div>`,
                )
                .join('')
            : emptyBlock('暂无持仓', '选一款期限，让钱开始计时')
        }
      </section>
    </div>
  `;
}

function quickCard(tab, title, desc) {
  const map = { deposit: 'deposit', withdraw: 'withdraw', wealth: 'wealth', loan: 'loan' };
  return `
    <a class="quick glass glass--spot" href="#app/${tab}" data-nav data-spot>
      <div class="quick__icon">${icon(map[tab], 20)}</div>
      <strong>${title}</strong>
      <span>${desc}</span>
    </a>`;
}

/* ------------------------------------------------------------------ 存款 */

function renderDeposit(content) {
  content.innerHTML = `
    <div class="content__head">
      <div><h1>存入资金</h1><p>支持银行卡、微信、支付宝三种通道，实时入账。</p></div>
      <span class="tag">余额 ${money(state.profile.balance)} 元</span>
    </div>

    <section class="panel glass" style="max-width:620px">
      <div class="field">
        <label class="field__label">存入金额</label>
        <div class="amount-field"><span>¥</span><input id="depositAmount" inputmode="decimal" placeholder="0.00" /></div>
      </div>

      <div class="field" style="margin-top:20px">
        <label class="field__label">资金来源</label>
        <div class="channels" id="depositChannels">
          ${channelButton('BANK_CARD', 'card', '银行卡', true)}
          ${channelButton('WECHAT', 'wechat', '微信')}
          ${channelButton('ALIPAY', 'alipay', '支付宝')}
        </div>
      </div>

      <div class="pill-row" style="margin-top:18px">
        ${[1000, 5000, 10000, 50000].map((v) => `<button class="pill" data-amount="${v}">+${v.toLocaleString('zh-CN')}</button>`).join('')}
      </div>

      <div class="divider"></div>
      <p class="faint" style="font-size:12px">资金变动需验证 6 位交易密码，密码由你注册后设置并加密存储。</p>
      <button class="btn btn--primary btn--block btn--lg" id="depositSubmit" style="margin-top:16px">确认存入</button>
    </section>
  `;

  bindChannels(content, 'depositChannels');
  content.querySelectorAll('[data-amount]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = content.querySelector('#depositAmount');
      input.value = btn.dataset.amount;
      input.focus();
    });
  });

  content.querySelector('#depositSubmit').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const amount = parseAmount(content.querySelector('#depositAmount').value);
    const channel = activeChannel(content, 'depositChannels');
    if (!amount) return toastErr('请输入大于 0 的金额');

    const result = await pinSheet({
      title: '确认存入',
      desc: `${CHANNEL_LABEL[channel]} → 金库 · ¥${money(amount)}`,
      onSubmit: (pin) => api('/api/account/deposit', { method: 'POST', body: { amount, channel, payPassword: pin } }),
    });
    if (!result) return;

    state.profile.balance = result.balance;
    toastOk(`已存入 ¥${money(amount)}，余额 ¥${money(result.balance)}`);
    const valueEl = document.getElementById('balanceValue');
    if (valueEl) valueEl.textContent = money(result.balance);
    renderDeposit(content);
  });
}

/* ------------------------------------------------------------------ 提现 */

function renderWithdraw(content) {
  content.innerHTML = `
    <div class="content__head">
      <div><h1>提现</h1><p>把金库里的资金转出到你的银行卡、微信或支付宝。</p></div>
      <span class="tag">可用 ${money(state.profile.balance)} 元</span>
    </div>

    <section class="panel glass" style="max-width:620px">
      <div class="field">
        <label class="field__label">提现金额 <span class="field__hint">可提现 ${money(state.profile.balance)} 元</span></label>
        <div class="amount-field"><span>¥</span><input id="withdrawAmount" inputmode="decimal" placeholder="0.00" /></div>
      </div>

      <div class="field" style="margin-top:20px">
        <label class="field__label">到账渠道</label>
        <div class="channels" id="withdrawChannels">
          ${channelButton('BANK_CARD', 'card', '银行卡', true)}
          ${channelButton('WECHAT', 'wechat', '微信')}
          ${channelButton('ALIPAY', 'alipay', '支付宝')}
        </div>
      </div>

      <div class="pill-row" style="margin-top:18px">
        <button class="pill" data-ratio="0.5">提现 50%</button>
        <button class="pill" data-ratio="1">全部提现</button>
      </div>

      <div class="divider"></div>
      <button class="btn btn--primary btn--block btn--lg" id="withdrawSubmit">确认提现</button>
    </section>
  `;

  bindChannels(content, 'withdrawChannels');
  content.querySelectorAll('[data-ratio]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ratio = Number(btn.dataset.ratio);
      content.querySelector('#withdrawAmount').value = (state.profile.balance * ratio).toFixed(2);
    });
  });

  content.querySelector('#withdrawSubmit').addEventListener('click', async () => {
    const amount = parseAmount(content.querySelector('#withdrawAmount').value);
    const channel = activeChannel(content, 'withdrawChannels');
    if (!amount) return toastErr('请输入大于 0 的金额');
    if (amount > Number(state.profile.balance)) return toastErr('可用余额不足');

    const result = await pinSheet({
      title: '确认提现',
      desc: `金库 → ${CHANNEL_LABEL[channel]} · ¥${money(amount)}`,
      onSubmit: (pin) => api('/api/account/withdraw', { method: 'POST', body: { amount, channel, payPassword: pin } }),
    });
    if (!result) return;

    state.profile.balance = result.balance;
    toastOk(`已提现 ¥${money(amount)}，余额 ¥${money(result.balance)}`);
    renderWithdraw(content);
  });
}

/* ------------------------------------------------------------------ 理财 */

async function renderWealth(content) {
  const [products, holdings] = await Promise.all([
    api('/api/wealth/products'),
    api('/api/wealth/holdings'),
  ]);
  state.products = products;
  state.holdings = holdings;

  content.innerHTML = `
    <div class="content__head">
      <div><h1>理财产品</h1><p>月利率按期限分档，单利计息，到期一次性还本付息。</p></div>
      <span class="tag tag--gold">${icon('wealth', 12)} 4 档期限</span>
    </div>

    <div class="product-grid">
      ${products.map(productCard).join('')}
    </div>

    <section class="panel glass" style="margin-top:8px">
      <div class="panel__head"><h2>我的持仓</h2><span class="faint" style="font-size:12px">${holdings.length} 笔</span></div>
      ${holdings.length ? holdings.map(holdingRow).join('') : emptyBlock('暂无持仓', '选择上方任一产品开始')}
    </section>
  `;

  content.querySelectorAll('[data-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const product = products.find((p) => p.code === btn.dataset.buy);
      if (product) openBuySheet(product);
    });
  });

  content.querySelectorAll('[data-redeem]').forEach((btn) => {
    btn.addEventListener('click', () => redeem(btn.dataset.redeem));
  });
}

function productCard(p) {
  return `
    <article class="product glass glass--spot" data-spot>
      <div class="product__top">
        <div>
          <div class="product__name">${escapeHtml(p.name)}</div>
          <div class="product__term">${p.termMonths} 个月 · ${p.riskLevel} · 起投 ${money(p.minAmount)}</div>
        </div>
        <div class="product__rate">
          <strong>${(p.monthlyRate * 100).toFixed(2)}<small>%</small></strong>
          <span>月利率</span>
        </div>
      </div>
      <p class="muted" style="font-size:12.5px">${escapeHtml(p.tagline || '')}</p>
      <div class="product__facts">
        <div class="product__fact"><span>年化参考</span><strong>${(p.annualRate * 100).toFixed(2)}%</strong></div>
        <div class="product__fact"><span>万元到期收益</span><strong>¥${money(p.interestPer10k)}</strong></div>
      </div>
      <div class="product__actions">
        <button class="btn btn--gold" data-buy="${p.code}">立即购买</button>
      </div>
    </article>`;
}

function holdingRow(h) {
  return `
    <div class="holding">
      <div class="holding__main">
        <div class="holding__name">${escapeHtml(h.productName)}
          ${h.matured ? '<span class="tag tag--mint" style="margin-left:8px">已到期</span>' : ''}
        </div>
        <div class="holding__meta">
          ${h.termMonths} 个月 · ${money(h.principal)} 元 · 到期 ${formatDate(h.maturityAt)}
        </div>
      </div>
      <div class="holding__amount">
        <strong>${money(h.maturityAmount)}</strong>
        <span>利息 ${money(h.expectedInterest)}</span>
      </div>
      ${
        h.matured && h.status === 'ACTIVE'
          ? `<button class="btn btn--primary btn--sm" data-redeem="${h.id}">赎回</button>`
          : h.status === 'REDEEMED'
            ? '<span class="tag">已赎回</span>'
            : ''
      }
    </div>`;
}

function openBuySheet(product) {
  openSheet({
    title: `购买 ${product.name}`,
    desc: `${product.termMonths} 个月 · 月利率 ${(product.monthlyRate * 100).toFixed(2)}% · 起投 ${money(product.minAmount)} 元`,
    center: true,
    content: `
      <div class="field">
        <label class="field__label">购买金额</label>
        <div class="amount-field"><span>¥</span><input id="buyAmount" inputmode="decimal" placeholder="0.00" value="${product.minAmount}" /></div>
      </div>
      <div class="calc" style="padding:14px 0 0;background:none;border:none">
        <div class="calc__row"><span>预计到期利息</span><strong id="buyInterest">--</strong></div>
        <div class="calc__row calc__highlight"><span>到期本息合计</span><strong id="buyTotal">--</strong></div>
      </div>`,
    actions: [
      { label: '取消' },
      {
        label: '确认购买',
        variant: 'btn--primary',
        onClick: async ({ close }) => {
          const amount = parseAmount(document.getElementById('buyAmount').value);
          if (!amount) return toastErr('请输入购买金额');
          close();
          const result = await pinSheet({
            title: '确认购买',
            desc: `${product.name} · ¥${money(amount)} · ${product.termMonths} 个月`,
            onSubmit: (pin) => api('/api/wealth/buy', {
              method: 'POST',
              body: { productCode: product.code, amount, payPassword: pin },
            }),
          });
          if (!result) return;
          toastOk(`购买成功，预计利息 ¥${money(result.expectedInterest)}`);
          state.profile = null;
          await loadProfile();
          renderTab('wealth', document);
        },
      },
    ],
    onMount({ contentEl }) {
      const input = contentEl.querySelector('#buyAmount');
      const interestEl = contentEl.querySelector('#buyInterest');
      const totalEl = contentEl.querySelector('#buyTotal');
      const update = () => {
        const v = Number(input.value || 0);
        const interest = v * Number(product.monthlyRate) * product.termMonths;
        interestEl.textContent = `¥${money(interest)}`;
        totalEl.textContent = `¥${money(v + interest)}`;
      };
      input.addEventListener('input', update);
      update();
    },
  });
}

async function redeem(id) {
  const result = await pinSheet({
    title: '赎回理财',
    desc: '本金与利息将回到活期账户',
    onSubmit: (pin) => api(`/api/wealth/${id}/redeem`, { method: 'POST', body: { payPassword: pin } }),
  });
  if (!result) return;
  toastOk(`赎回成功，到账 ¥${money(result.credited)}`);
  state.profile = null;
  await loadProfile();
  renderTab('wealth', document);
}

/* ------------------------------------------------------------------ 贷款 */

async function renderLoan(content) {
  const loans = await api('/api/loan/list');
  state.loans = loans;

  content.innerHTML = `
    <div class="content__head">
      <div><h1>消费信贷</h1><p>按金额分档计息：10 万以内 6%，100 万以内 4%，更高 3%。</p></div>
      <span class="tag tag--blue">最高 500 万</span>
    </div>

    <div class="loan-grid">
      <section class="calc glass">
        <div class="field">
          <label class="field__label">借款金额</label>
          <div class="amount-field"><span>¥</span><input id="loanAmount" inputmode="decimal" value="50000" /></div>
        </div>

        <div class="field" style="margin-top:18px">
          <label class="field__label">期限（月）</label>
          <div class="pill-row" id="loanTerms">
            ${[3, 6, 12, 24, 36].map((m, i) => `<button class="pill ${i === 2 ? 'is-active' : ''}" data-term="${m}">${m} 个月</button>`).join('')}
          </div>
        </div>

        <div style="margin-top:22px">
          <div class="calc__row"><span>适用年利率</span><strong id="qRate">--</strong></div>
          <div class="calc__row"><span>利息总额</span><strong id="qInterest">--</strong></div>
          <div class="calc__row calc__highlight"><span>到期应还</span><strong id="qTotal">--</strong></div>
        </div>

        <button class="btn btn--primary btn--block btn--lg" id="loanApply" style="margin-top:18px">申请放款</button>
        <p class="faint" style="font-size:11.5px;margin-top:10px">放款即时进入活期余额；本息一次性结清。</p>
      </section>

      <section class="panel glass">
        <div class="panel__head"><h2>我的借据</h2><span class="faint" style="font-size:12px">${loans.length} 笔</span></div>
        ${loans.length ? loans.map(loanRow).join('') : emptyBlock('暂无借据', '左侧试算后即可申请')}
      </section>
    </div>
  `;

  let term = 12;
  const amountInput = content.querySelector('#loanAmount');
  const quote = debounce(async () => {
    const amount = parseAmount(amountInput.value);
    if (!amount) return;
    try {
      const q = await api('/api/loan/quote', { method: 'POST', body: { amount, termMonths: term } });
      content.querySelector('#qRate').textContent = `${(q.annualRate * 100).toFixed(1)}%`;
      content.querySelector('#qInterest').textContent = `¥${money(q.interest)}`;
      content.querySelector('#qTotal').textContent = `¥${money(q.totalRepayment)}`;
    } catch (err) {
      toastErr(err.message);
    }
  }, 220);

  amountInput.addEventListener('input', quote);
  content.querySelectorAll('#loanTerms .pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      content.querySelectorAll('#loanTerms .pill').forEach((b) => b.classList.toggle('is-active', b === btn));
      term = Number(btn.dataset.term);
      quote();
    });
  });
  quote();

  content.querySelector('#loanApply').addEventListener('click', async () => {
    const amount = parseAmount(amountInput.value);
    if (!amount) return toastErr('请输入借款金额');
    const result = await pinSheet({
      title: '确认借款',
      desc: `¥${money(amount)} · ${term} 个月 · 放款至活期`,
      onSubmit: (pin) => api('/api/loan/apply', {
        method: 'POST',
        body: { amount, termMonths: term, purpose: '综合消费', payPassword: pin },
      }),
    });
    if (!result) return;
    toastOk(`放款成功，年利率 ${(result.annualRate * 100).toFixed(1)}%`);
    state.profile = null;
    await loadProfile();
    renderTab('loan', document);
  });

  content.querySelectorAll('[data-repay]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.repay;
      const result = await pinSheet({
        title: '结清贷款',
        desc: '一次性偿还剩余本息',
        onSubmit: (pin) => api(`/api/loan/${id}/repay`, { method: 'POST', body: { payPassword: pin } }),
      });
      if (!result) return;
      toastOk(`已结清 ¥${money(result.repaid)}`);
      state.profile = null;
      await loadProfile();
      renderTab('loan', document);
    });
  });
}

function loanRow(loan) {
  const active = loan.status === 'ACTIVE';
  return `
    <div class="holding">
      <div class="holding__main">
        <div class="holding__name">
          ¥${money(loan.amount)}
          <span class="tag ${active ? 'tag--gold' : 'tag--mint'}" style="margin-left:8px">${active ? '还款中' : '已结清'}</span>
        </div>
        <div class="holding__meta">
          年利率 ${(loan.annualRate * 100).toFixed(1)}% · ${loan.termMonths} 个月 · 到期 ${formatDate(loan.dueAt)}
        </div>
      </div>
      <div class="holding__amount">
        <strong>${money(loan.totalRepayment)}</strong>
        <span>利息 ${money(loan.totalInterest)}</span>
      </div>
      ${active ? `<button class="btn btn--ghost btn--sm" data-repay="${loan.id}">结清</button>` : ''}
    </div>`;
}

/* ------------------------------------------------------------------ 流水 */

async function renderTransactions(content) {
  const txns = await api('/api/account/transactions?limit=100');
  content.innerHTML = `
    <div class="content__head">
      <div><h1>交易流水</h1><p>每一笔资金变动都由后端记账，数据库可逐条核对。</p></div>
      <span class="tag">${txns.length} 条</span>
    </div>
    <section class="panel glass">
      <div class="txns">
        ${txns.length ? txns.map(txnRow).join('') : emptyBlock('还没有流水', '从存入开始你的第一条记录')}
      </div>
    </section>`;
}

function txnRow(t) {
  const incoming = Number(t.amount) >= 0;
  return `
    <div class="txn">
      <div class="txn__icon">${icon(txnIcon(t.type), 18)}</div>
      <div class="txn__body">
        <div class="txn__title">${TYPE_LABEL[t.type] || t.type}
          <span class="tag" style="font-size:10px;padding:1px 8px">${CHANNEL_LABEL[t.channel] || t.channel}</span>
        </div>
        <div class="txn__meta">${formatDate(t.createdAt)} · 余额 ${money(t.balanceAfter)}</div>
      </div>
      <div class="txn__amount ${incoming ? 'is-in' : 'is-out'}">
        ${incoming ? '+' : '-'}${money(Math.abs(Number(t.amount)))}
      </div>
    </div>`;
}

function txnIcon(type) {
  switch (type) {
    case 'DEPOSIT': return 'deposit';
    case 'WITHDRAW': return 'withdraw';
    case 'INVEST': return 'wealth';
    case 'REDEEM': return 'check';
    case 'LOAN_DISBURSE': return 'loan';
    case 'LOAN_REPAY': return 'check';
    default: return 'list';
  }
}

/* ------------------------------------------------------------------ 我的 */

function renderProfile(content) {
  const p = state.profile;
  content.innerHTML = `
    <div class="content__head">
      <div><h1>我的账户</h1><p>账户信息、交易密码与安全设置。</p></div>
    </div>

    <div class="split">
      <section class="panel glass">
        <div class="panel__head"><h2>账户资料</h2><span class="tag tag--mint">已实名（演示）</span></div>
        <div class="kv"><span>昵称</span><strong>${escapeHtml(p.nickname)}</strong></div>
        <div class="kv"><span>手机号</span><strong class="mono">${escapeHtml(p.phone)}</strong></div>
        <div class="kv"><span>金库账号</span><strong class="mono">${escapeHtml(p.accountNo || '')}</strong></div>
        <div class="kv"><span>可用余额</span><strong>¥${money(p.balance)}</strong></div>
        <div class="kv"><span>开户时间</span><strong>${formatDate(p.createdAt)}</strong></div>
      </section>

      <section class="panel glass">
        <div class="panel__head"><h2>安全设置</h2></div>
        <div class="kv"><span>登录密码</span><strong>已设置（BCrypt 散列）</strong></div>
        <div class="kv"><span>交易密码</span>
          <strong>${p.payPasswordSet ? '已设置（6 位数字）' : '<span style="color:var(--gold)">未设置</span>'}</strong>
        </div>
        <div class="kv"><span>数据存储</span><strong>MySQL · nexora_core</strong></div>

        <button class="btn btn--primary btn--block" id="payPwdBtn" style="margin-top:18px">
          ${p.payPasswordSet ? '重设交易密码' : '立即设置交易密码'}
        </button>
        <button class="btn btn--ghost btn--block" id="joinBtn" style="margin-top:10px">加入我们</button>
        <button class="btn btn--danger btn--block" id="logoutBtn" style="margin-top:10px">退出登录</button>
      </section>
    </div>
  `;

  content.querySelector('#payPwdBtn').addEventListener('click', async () => {
    const ok = await askSetupPayPassword();
    if (ok) {
      state.profile.payPasswordSet = true;
      renderProfile(content);
    }
  });

  content.querySelector('#joinBtn').addEventListener('click', () => {
    location.hash = '#join';
  });

  content.querySelector('#logoutBtn').addEventListener('click', async () => {
    try {
      await api('/api/account/logout', { method: 'POST' });
    } catch {
      /* 忽略网络错误，本地也会清理 */
    }
    session.clear();
    state.profile = null;
    toastOk('已退出登录');
    location.hash = '#/';
  });
}

/* ------------------------------------------------------------------ 工具 */

function channelButton(value, iconName, label, active = false) {
  return `
    <button type="button" class="channel ${active ? 'is-active' : ''}" data-channel="${value}">
      <span class="channel__icon">${icon(iconName, 18)}</span>
      <span class="channel__name">${label}</span>
    </button>`;
}

function bindChannels(content, containerId) {
  const box = content.querySelector(`#${containerId}`);
  box.querySelectorAll('.channel').forEach((btn) => {
    btn.addEventListener('click', () => {
      box.querySelectorAll('.channel').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });
}

function activeChannel(content, containerId) {
  const active = content.querySelector(`#${containerId} .channel.is-active`);
  return active ? active.dataset.channel : 'BANK_CARD';
}

function parseAmount(raw) {
  const value = Number(String(raw || '').replace(/[,\s]/g, ''));
  if (!Number.isFinite(value) || value <= 0) {
    toastErr('请输入大于 0 的金额');
    return 0;
  }
  return Math.round(value * 100) / 100;
}

function emptyBlock(title, desc) {
  return `<div class="empty">
    <div class="empty__icon">${icon('sparkle', 20)}</div>
    <div>${escapeHtml(title)}</div>
    <div class="faint" style="font-size:12px">${escapeHtml(desc)}</div>
  </div>`;
}

function maskPhone(phone) {
  return phone ? `${phone.slice(0, 3)}****${phone.slice(7)}` : '';
}
