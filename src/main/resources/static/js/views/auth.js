/* =============================================================================
   views/auth.js —— 登录 / 注册 / 忘记密码
   ---------------------------------------------------------------------------
   注册严格按需求分三步：
     ① 手机号 + 4 字母图形验证码（错误提示“验证码错误”）
     ② 6 位短信验证码（演示环境弹窗直接展示）
     ③ 8-16 位字母+数字登录密码 → 写入 MySQL → 引导设置 6 位交易密码
   ============================================================================= */

import { api, session, ApiError } from '../api.js';
import { icon, toast, toastOk, toastErr, openSheet, pinSheet, withLoading, escapeHtml } from '../ui.js';

const PHONE_RE = /^1\d{10}$/;
const PWD_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,16}$/;

/* ---------------------------------------------------------------- 公共片段 */

function authShell({ title, subtitle, body, aside, links }) {
  return `
    <div class="auth">
      <aside class="auth__aside">
        <span class="eyebrow">Nexora Core</span>
        <h1 class="auth__slogan">寰序核心<br/>只做属于您的<br/><span class="gradient-text">私人金库</span>。</h1>
        <p class="auth__sub">${aside || '账户、理财、信贷与付款收在同一块玻璃里，所有数据都留在你自己的数据库中。'}</p>
        <div class="auth__steps" id="authSteps">
          ${links || ''}
        </div>
      </aside>

      <section class="auth-card glass glass--spot" id="authCard">
        <div class="auth-card__head">
          <h1>${title}</h1>
          <p>${subtitle}</p>
        </div>
        <div id="authBody">${body}</div>
      </section>
    </div>
  `;
}

function fieldError(id, message) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = message;
  el.classList.toggle('is-visible', Boolean(message));
}

/** 弹出“短信验证码”提示（模拟手机短信） */
function showSmsSheet(code, message, purposeLabel) {
  const digits = String(code).split('').map((d) => `<span>${d}</span>`).join('');
  openSheet({
    title: '短信验证码（模拟）',
    desc: `${purposeLabel} 验证码已“发送”至您的手机，演示环境下直接展示：`,
    center: true,
    content: `
      <div class="code-display">${digits}</div>
      <p class="faint" style="text-align:center;font-size:12px;margin-top:10px">${escapeHtml(message || '')}</p>
      <p class="faint" style="text-align:center;font-size:11.5px;margin-top:10px">
        真实环境请接入短信网关，此处仅为演示弹窗。
      </p>`,
    actions: [{ label: '知道了', variant: 'btn--primary' }],
  });
}

/** 发送短信验证码（可选图形验证码），返回 {code, message} */
async function sendSms({ phone, purpose, captchaToken, captchaCode }) {
  return api('/api/auth/sms', {
    method: 'POST',
    body: { phone, purpose, captchaToken, captchaCode },
  });
}

/* -------------------------------------------------------------- 登录视图 */

export function loginView() {
  return {
    html: authShell({
      title: '欢迎回到金库',
      subtitle: '使用手机号登录，支持密码与短信验证码两种方式。',
      body: `
        <div class="segmented" id="loginTabs">
          <span class="segmented__thumb" id="loginThumb"></span>
          <button type="button" class="is-active" data-tab="password">密码登录</button>
          <button type="button" data-tab="sms">验证码登录</button>
        </div>
        <form class="auth-form" id="loginForm" style="margin-top:22px"></form>`,
      links: `
        <div class="auth-step is-active"><span class="auth-step__dot">1</span><div><strong>手机号</strong><span>11 位，以 1 开头</span></div></div>
        <div class="auth-step is-active" style="margin-top:14px"><span class="auth-step__dot">2</span><div><strong>验证身份</strong><span>密码或短信验证码</span></div></div>
        <div class="auth-step" style="margin-top:14px"><span class="auth-step__dot">3</span><div><strong>进入金库</strong><span>查看余额、理财与信贷</span></div></div>`,
    }),
    mount(root) {
      const tabs = root.querySelector('#loginTabs');
      const thumb = root.querySelector('#loginThumb');
      const form = root.querySelector('#loginForm');
      const buttons = [...tabs.querySelectorAll('button')];
      let mode = 'password';

      const moveThumb = () => {
        const active = tabs.querySelector('button.is-active');
        thumb.style.width = `${active.offsetWidth}px`;
        thumb.style.transform = `translateX(${active.offsetLeft - 4}px)`;
      };

      const renderForm = () => {
        if (mode === 'password') {
          form.innerHTML = `
            <div class="field">
              <label class="field__label" for="loginPhone">手机号</label>
              <input class="input mono" id="loginPhone" inputmode="numeric" maxlength="11"
                     placeholder="请输入 11 位手机号" autocomplete="username" />
            </div>
            <div class="field">
              <label class="field__label" for="loginPwd">登录密码</label>
              <input class="input" id="loginPwd" type="password" maxlength="16"
                     placeholder="8-16 位字母与数字组合" autocomplete="current-password" />
            </div>
            <div class="form-error" id="loginError"></div>
            <button class="btn btn--primary btn--block btn--lg" type="submit" id="loginSubmit">登录</button>
            <div class="auth-form__row">
              <a href="#auth/forgot" data-nav>忘记密码？</a>
              <a href="#auth/register" data-nav>没有账户？立即开户</a>
            </div>`;
        } else {
          form.innerHTML = `
            <div class="field">
              <label class="field__label" for="smsPhone">手机号</label>
              <input class="input mono" id="smsPhone" inputmode="numeric" maxlength="11"
                     placeholder="请输入 11 位手机号" autocomplete="tel" />
            </div>
            <div class="field">
              <label class="field__label" for="smsCode">短信验证码
                <button class="btn btn--quiet btn--sm" type="button" id="sendSmsBtn">获取验证码</button>
              </label>
              <input class="input mono" id="smsCode" inputmode="numeric" maxlength="6" placeholder="6 位数字" />
            </div>
            <div class="form-error" id="loginError"></div>
            <button class="btn btn--primary btn--block btn--lg" type="submit" id="loginSubmit">登录</button>
            <div class="auth-form__row">
              <a href="#auth/forgot" data-nav>忘记密码？</a>
              <a href="#auth/register" data-nav>没有账户？立即开户</a>
            </div>`;

          form.querySelector('#sendSmsBtn').addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            const phone = form.querySelector('#smsPhone').value.trim();
            if (!PHONE_RE.test(phone)) {
              toastErr('请输入 11 位、以 1 开头的手机号');
              return;
            }
            await withLoading(btn, async () => {
              try {
                const result = await sendSms({ phone, purpose: 'LOGIN' });
                showSmsSheet(result.code, result.message, '登录');
                toastOk('验证码已发送（演示弹窗已展示）');
                startCountdown(btn, 60);
              } catch (err) {
                toastErr(err.message);
              }
            });
          });
        }
        moveThumb();
      };

      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          buttons.forEach((b) => b.classList.toggle('is-active', b === btn));
          mode = btn.dataset.tab;
          renderForm();
        });
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submit = form.querySelector('#loginSubmit');
        const phone = (mode === 'password'
          ? form.querySelector('#loginPhone')
          : form.querySelector('#smsPhone')).value.trim();

        fieldError('loginError', '');
        if (!PHONE_RE.test(phone)) {
          fieldError('loginError', '请输入 11 位、以 1 开头的手机号');
          return;
        }

        await withLoading(submit, async () => {
          try {
            const body = mode === 'password'
              ? { phone, password: form.querySelector('#loginPwd').value }
              : { phone, smsCode: form.querySelector('#smsCode').value.trim() };
            if (mode === 'password' && !body.password) {
              fieldError('loginError', '请输入密码');
              return;
            }
            const data = await api(`/api/auth/login/${mode === 'password' ? 'password' : 'sms'}`, {
              method: 'POST',
              body,
            });
            session.save(data.token, data.user);
            toastOk('登录成功，正在进入金库');
            if (!data.user.payPasswordSet) {
              await askSetupPayPassword();
            }
            location.hash = '#app/home';
          } catch (err) {
            fieldError('loginError', err.message);
          }
        });
      });

      renderForm();
      setTimeout(moveThumb, 0);
      window.addEventListener('resize', moveThumb, { once: true });
    },
  };
}

/* -------------------------------------------------------------- 注册向导 */

export function registerView({ params } = {}) {
  const isReset = (params?.mode || '') === 'reset';
  const state = {
    step: 1,
    phone: '',
    captchaToken: '',
    smsCode: '',
    mode: isReset ? 'RESET' : 'REGISTER',
  };

  const stepsAside = (active) => `
    <div class="auth-step ${active === 1 ? 'is-active' : 'is-done'}" data-step="1">
      <span class="auth-step__dot">1</span><div><strong>手机号验证</strong><span>4 位字母图形验证码</span></div></div>
    <div class="auth-step ${active === 2 ? 'is-active' : active > 2 ? 'is-done' : ''}" data-step="2" style="margin-top:14px">
      <span class="auth-step__dot">2</span><div><strong>短信验证</strong><span>6 位数字验证码</span></div></div>
    <div class="auth-step ${active === 3 ? 'is-active' : ''}" data-step="3" style="margin-top:14px">
      <span class="auth-step__dot">3</span><div><strong>设置密码</strong><span>8-16 位字母 + 数字</span></div></div>`;

  return {
    html: authShell({
      title: isReset ? '重新设置密码' : '开立您的私人金库',
      subtitle: isReset
        ? '通过注册流程验证手机号后，即可为账户设置新密码。'
        : '三步完成开户，所有资料实时写入数据库。',
      body: '<div id="wizard"></div>',
      links: stepsAside(1),
    }),
    mount(root) {
      const wizard = root.querySelector('#wizard');
      const stepsBox = root.querySelector('#authSteps');

      const paintSteps = () => {
        stepsBox.innerHTML = stepsAside(state.step);
      };

      /* ---------------------------------------------------------- 第一步 */
      const renderStep1 = () => {
        wizard.innerHTML = `
          <form class="auth-form" id="step1Form">
            <div class="field">
              <label class="field__label" for="regPhone">手机号</label>
              <input class="input mono" id="regPhone" inputmode="numeric" maxlength="11"
                     placeholder="请输入 11 位手机号" value="${escapeHtml(state.phone)}" autocomplete="tel" />
              <span class="field__hint">必须为 11 位、以 1 开头的中国大陆手机号</span>
            </div>
            <div class="field">
              <label class="field__label" for="regCaptcha">
                图形验证码
                <span class="field__hint">点击图片可刷新</span>
              </label>
              <div class="input-group">
                <input class="input" id="regCaptcha" maxlength="4" placeholder="输入图中 4 个字母"
                       autocapitalize="characters" autocomplete="off" />
                <div class="captcha" id="captchaBox" title="点击刷新">
                  <img id="captchaImg" alt="图形验证码" />
                  <span class="captcha__tip">点击刷新</span>
                </div>
              </div>
            </div>
            <div class="form-error" id="step1Error"></div>
            <button class="btn btn--primary btn--block btn--lg" type="submit">获取短信验证码</button>
            <div class="auth-form__row">
              <span>已有账户？<a href="#auth/login" data-nav>去登录</a></span>
              <span>${isReset ? '<a href="#auth/forgot" data-nav>短信找回密码</a>' : ''}</span>
            </div>
          </form>`;

        const img = wizard.querySelector('#captchaImg');
        const tokenRef = { value: '' };

        const refresh = async () => {
          try {
            const data = await api('/api/auth/captcha', { method: 'POST' });
            tokenRef.value = data.token;
            state.captchaToken = data.token;
            img.src = data.image;
          } catch (err) {
            toastErr(err.message);
          }
        };

        wizard.querySelector('#captchaBox').addEventListener('click', refresh);
        refresh();

        wizard.querySelector('#step1Form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const phone = wizard.querySelector('#regPhone').value.trim();
          const captcha = wizard.querySelector('#regCaptcha').value.trim();
          fieldError('step1Error', '');

          if (!PHONE_RE.test(phone)) {
            fieldError('step1Error', '请输入 11 位、以 1 开头的手机号');
            return;
          }
          if (!captcha) {
            fieldError('step1Error', '请输入图中的 4 个字母');
            return;
          }

          const btn = e.submitter || wizard.querySelector('button[type="submit"]');
          await withLoading(btn, async () => {
            try {
              const result = await sendSms({
                phone,
                purpose: state.mode,
                captchaToken: tokenRef.value,
                captchaCode: captcha,
              });
              state.phone = phone;
              showSmsSheet(result.code, result.message, isReset ? '重置密码' : '注册开户');
              state.step = 2;
              paintSteps();
              renderStep2(result.code);
            } catch (err) {
              // 关键需求：第一轮验证码错误必须提示“验证码错误”
              fieldError('step1Error', err.message || '验证码错误');
              refresh();
            }
          });
        });
      };

      /* ---------------------------------------------------------- 第二步 */
      const renderStep2 = (lastCode) => {
        wizard.innerHTML = `
          <form class="auth-form" id="step2Form">
            <div class="field">
              <label class="field__label" for="regSms">
                短信验证码 <span class="field__hint">已发送至 ${escapeHtml(maskPhone(state.phone))}</span>
              </label>
              <input class="input mono" id="regSms" inputmode="numeric" maxlength="6"
                     placeholder="请输入 6 位数字" value="${escapeHtml(state.smsCode || '')}" />
              <span class="field__hint">${lastCode ? `演示验证码：${lastCode}（弹窗中也已展示）` : ''}</span>
            </div>
            <div class="form-error" id="step2Error"></div>
            <div class="sheet__actions" style="margin:0;display:flex;gap:10px">
              <button class="btn btn--ghost" type="button" id="backTo1">上一步</button>
              <button class="btn btn--ghost" type="button" id="resend">重新发送</button>
              <button class="btn btn--primary" type="submit">下一步</button>
            </div>
          </form>`;

        wizard.querySelector('#backTo1').addEventListener('click', () => {
          state.step = 1;
          paintSteps();
          renderStep1();
        });

        wizard.querySelector('#resend').addEventListener('click', async (e) => {
          const btn = e.currentTarget;
          await withLoading(btn, async () => {
            try {
              // 重发仍需过图形验证码：这里复用最近一次已通过的 token 不成立，
              // 因此退回到第一步重新取证，符合“两轮验证”的安全语义。
              state.step = 1;
              paintSteps();
              renderStep1();
              toast('请重新完成图形验证码后获取短信验证码', 'info');
            } catch (err) {
              toastErr(err.message);
            }
          });
        });

        wizard.querySelector('#step2Form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const code = wizard.querySelector('#regSms').value.trim();
          fieldError('step2Error', '');
          if (!/^\d{6}$/.test(code)) {
            fieldError('step2Error', '请输入 6 位数字短信验证码');
            return;
          }
          const btn = wizard.querySelector('button[type="submit"]');
          await withLoading(btn, async () => {
            try {
              await api('/api/auth/sms/check', {
                method: 'POST',
                body: { phone: state.phone, purpose: state.mode, smsCode: code },
              });
              state.smsCode = code;
              state.step = 3;
              paintSteps();
              renderStep3();
            } catch (err) {
              fieldError('step2Error', err.message);
            }
          });
        });
      };

      /* ---------------------------------------------------------- 第三步 */
      const renderStep3 = () => {
        wizard.innerHTML = `
          <form class="auth-form" id="step3Form">
            <div class="field">
              <label class="field__label" for="regPwd">设置登录密码</label>
              <input class="input" id="regPwd" type="password" maxlength="16"
                     placeholder="8-16 位，必须同时包含字母与数字" autocomplete="new-password" />
              <span class="field__hint">仅支持字母与数字组合，区分大小写</span>
            </div>
            <div class="field">
              <label class="field__label" for="regPwd2">确认密码</label>
              <input class="input" id="regPwd2" type="password" maxlength="16"
                     placeholder="请再次输入" autocomplete="new-password" />
            </div>
            <div class="form-error" id="step3Error"></div>
            <label class="auth-form__row" style="justify-content:flex-start;gap:8px;color:var(--ink-faint)">
              <input type="checkbox" id="agree" checked />
              <span>我已阅读并同意《寰序核心服务协议》（演示）</span>
            </label>
            <button class="btn btn--primary btn--block btn--lg" type="submit">
              ${isReset ? '确认重置密码' : '完成开户'}
            </button>
            <div class="auth-form__row">
              <button class="btn btn--quiet btn--sm" type="button" id="backTo2">← 返回上一步</button>
            </div>
          </form>`;

        wizard.querySelector('#backTo2').addEventListener('click', () => {
          state.step = 2;
          paintSteps();
          renderStep2();
        });

        wizard.querySelector('#step3Form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const pwd = wizard.querySelector('#regPwd').value;
          const pwd2 = wizard.querySelector('#regPwd2').value;
          const agree = wizard.querySelector('#agree').checked;
          fieldError('step3Error', '');

          if (!PWD_RE.test(pwd)) {
            fieldError('step3Error', '密码需为 8-16 位，且同时包含字母和数字');
            return;
          }
          if (pwd !== pwd2) {
            fieldError('step3Error', '两次输入的密码不一致');
            return;
          }
          if (!agree) {
            fieldError('step3Error', '请先同意服务协议');
            return;
          }

          const btn = e.submitter || wizard.querySelector('button[type="submit"]');
          await withLoading(btn, async () => {
            try {
              const data = await api('/api/auth/register', {
                method: 'POST',
                body: {
                  phone: state.phone,
                  smsCode: state.smsCode,
                  password: pwd,
                  confirmPassword: pwd2,
                  mode: state.mode,
                },
              });
              session.save(data.token, data.user);
              if (isReset) {
                toastOk('密码已重置，正在进入金库');
                location.hash = '#app/home';
              } else {
                // 注册成功 → 强制引导设置 6 位交易密码
                state.step = 4;
                paintSteps();
                const ok = await askSetupPayPassword({ firstTime: true });
                location.hash = ok ? '#app/home' : '#app/profile';
              }
            } catch (err) {
              fieldError('step3Error', err.message);
            }
          });
        });
      };

      renderStep1();
    },
  };
}

/* ------------------------------------------------------------ 忘记密码 */

export function forgotView() {
  return {
    html: authShell({
      title: '找回密码',
      subtitle: '输入开户手机号，系统会从数据库读取密码并以短信形式反馈。',
      body: `
        <form class="auth-form" id="forgotForm">
          <div class="field">
            <label class="field__label" for="forgotPhone">注册手机号</label>
            <input class="input mono" id="forgotPhone" inputmode="numeric" maxlength="11"
                   placeholder="请输入 11 位手机号" />
          </div>
          <div class="form-error" id="forgotError"></div>
          <button class="btn btn--primary btn--block btn--lg" type="submit">发送密码短信</button>
          <div class="auth-form__row">
            <a href="#auth/register?mode=reset" data-nav>通过注册流程重新设置</a>
            <a href="#auth/login" data-nav>返回登录</a>
          </div>
        </form>`,
      links: `
        <div class="auth-step is-active"><span class="auth-step__dot">1</span><div><strong>输入手机号</strong><span>必须是注册时使用的号码</span></div></div>
        <div class="auth-step" style="margin-top:14px"><span class="auth-step__dot">2</span><div><strong>接收短信</strong><span>演示环境直接弹窗展示</span></div></div>
        <div class="auth-step" style="margin-top:14px"><span class="auth-step__dot">3</span><div><strong>重新登录</strong><span>或走注册流程重设密码</span></div></div>`,
    }),
    mount(root) {
      const form = root.querySelector('#forgotForm');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const phone = root.querySelector('#forgotPhone').value.trim();
        fieldError('forgotError', '');
        if (!PHONE_RE.test(phone)) {
          fieldError('forgotError', '请输入 11 位、以 1 开头的手机号');
          return;
        }

        const btn = form.querySelector('button[type="submit"]');
        await withLoading(btn, async () => {
          try {
            const data = await api('/api/auth/forgot', { method: 'POST', body: { phone } });
            openSheet({
              title: '密码已通过短信发送',
              desc: `已发送至 ${escapeHtml(data.maskedPhone)}（演示环境直接展示内容）`,
              center: true,
              content: `
                <div class="glass" style="padding:16px;border-radius:16px;font-size:13px;line-height:1.9">
                  ${escapeHtml(data.message)}
                </div>
                <p class="faint" style="font-size:11.5px;margin-top:14px">
                  若希望改为自己记得的密码，可走“重新设置”流程。
                </p>`,
              actions: [
                { label: '去登录', variant: 'btn--primary', onClick: ({ close }) => { close(); location.hash = '#auth/login'; } },
                { label: '重新设置', onClick: ({ close }) => { close(); location.hash = '#auth/register?mode=reset'; } },
              ],
            });
          } catch (err) {
            fieldError('forgotError', err.message);
          }
        });
      });
    },
  };
}

/* ------------------------------------------------------- 交易密码设置流程 */

/**
 * 设置 6 位交易密码（两遍一致）。
 * @returns {Promise<boolean>} 是否设置成功
 */
export async function askSetupPayPassword({ firstTime = false } = {}) {
  const first = await pinSheet({
    title: firstTime ? '设置交易密码' : '设置新的交易密码',
    desc: '6 位纯数字，用于存取款、理财、贷款等所有资金操作',
    onSubmit: async (pin) => pin,
  });
  if (!first) return false;

  const second = await pinSheet({
    title: '确认交易密码',
    desc: '请再次输入 6 位数字',
    onSubmit: async (pin) => {
      if (pin !== first) {
        throw new Error('两次输入的交易密码不一致');
      }
      return pin;
    },
  });
  if (!second) return false;

  try {
    await api('/api/account/pay-password', {
      method: 'POST',
      body: { payPassword: second, confirmPayPassword: second },
    });
    toastOk('交易密码设置成功');
    const user = session.user;
    if (user) session.setUser({ ...user, payPasswordSet: true });
    return true;
  } catch (err) {
    toastErr(err.message);
    return false;
  }
}

/* -------------------------------------------------------------------- 工具 */

function maskPhone(phone) {
  return phone ? `${phone.slice(0, 3)}****${phone.slice(7)}` : '';
}

function startCountdown(button, seconds) {
  const original = '获取验证码';
  let left = seconds;
  button.disabled = true;
  button.textContent = `${left}s 后重发`;
  const timer = setInterval(() => {
    left -= 1;
    if (left <= 0) {
      clearInterval(timer);
      button.disabled = false;
      button.textContent = original;
      return;
    }
    button.textContent = `${left}s 后重发`;
  }, 1000);
}
