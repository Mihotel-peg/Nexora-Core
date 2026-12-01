/* =============================================================================
   api.js —— 与 Spring Boot 后端通信的薄封装
   · 统一响应体 {code, message, data}
   · 令牌存 localStorage，自动带 Authorization 头
   · code!==0 抛 ApiError，401 自动清理登录态
   ============================================================================= */

const TOKEN_KEY = 'nexora.token';
const USER_KEY = 'nexora.user';

export class ApiError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export const session = {
  get token() {
    return localStorage.getItem(TOKEN_KEY) || '';
  },
  get user() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch {
      return null;
    }
  },
  save(token, user) {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  setUser(user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  get isLoggedIn() {
    return Boolean(localStorage.getItem(TOKEN_KEY));
  },
};

/**
 * 发起请求。
 * @param {string} path 以 /api 开头的路径
 * @param {{method?: string, body?: object, silent?: boolean}} options
 */
export async function api(path, options = {}) {
  const { method = 'GET', body, silent = false } = options;
  const headers = { 'Content-Type': 'application/json' };

  if (session.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  let response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    if (!silent) throw new ApiError('网络连接失败，请确认后端服务已启动', -1);
    throw e;
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError('服务端返回了无法解析的内容', response.status);
  }

  if (payload.code === 0) {
    return payload.data;
  }

  if (payload.code === 401) {
    session.clear();
    if (!location.hash.startsWith('#auth')) {
      location.hash = '#auth/login';
    }
  }
  throw new ApiError(payload.message || '操作失败', payload.code);
}

/** 金额格式化：1234.5 → 1,234.50 */
export function money(value) {
  const n = Number(value || 0);
  return n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** 只取整数部分带千分位 */
export function money0(value) {
  return Number(value || 0).toLocaleString('zh-CN', { maximumFractionDigits: 0 });
}

/** 金额转中文大写读数（用于转账确认等场景） */
export function cents(value) {
  return Math.round(Number(value || 0) * 100);
}

export const CHANNEL_LABEL = {
  BANK_CARD: '银行卡',
  WECHAT: '微信',
  ALIPAY: '支付宝',
  SYSTEM: '系统内部',
};

export const TYPE_LABEL = {
  DEPOSIT: '存入',
  WITHDRAW: '提现',
  INVEST: '购买理财',
  REDEEM: '理财赎回',
  LOAN_DISBURSE: '贷款放款',
  LOAN_REPAY: '贷款还款',
};
