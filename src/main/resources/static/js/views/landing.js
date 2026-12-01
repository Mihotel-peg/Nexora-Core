/* =============================================================================
   views/landing.js —— 品牌首页
   首屏：寰序核心 / Nexora Core Banking / 宣传语 + 玻璃卡片视差舞台
   ============================================================================= */

import { session } from '../api.js';
import { icon, bindSpotlight, bindTilt, openSheet } from '../ui.js';

const FEATURES = [
  {
    icon: 'shield',
    title: '私人金库级安全',
    desc: '两轮验证开户、6 位交易密码、服务端 BCrypt 散列与 AES-GCM 加密，敏感数据全部落库。',
    foot: 'Security first',
  },
  {
    icon: 'deposit',
    title: '随时存取，秒级到账',
    desc: '银行卡、微信、支付宝三通道自由进出，余额实时可查，流水逐笔可追溯。',
    foot: 'Instant liquidity',
  },
  {
    icon: 'wealth',
    title: '四档期限理财',
    desc: '3 / 6 / 12 / 36 个月月利率 0.86% - 1.30%，单利计息，到期本息自动可赎回。',
    foot: 'Yield engine',
  },
  {
    icon: 'loan',
    title: '阶梯定价信贷',
    desc: '10 万以内 6%、100 万以内 4%、更高额度 3%，额度试算与放款全程线上完成。',
    foot: 'Smart credit',
  },
];

const METRICS = [
  { value: '4', unit: '档', label: '理财期限' },
  { value: '3', unit: '级', label: '贷款利率' },
  { value: '3', unit: '通道', label: '存取渠道' },
  { value: '2', unit: '轮', label: '开户验证' },
];

/* ---------------------------------------------------------------- 服务清单 */
/* “我们为您提供服务”板块：覆盖系统全部对外能力，顺序按用户旅程排列 */
const SERVICES = [
  {
    icon: 'shield',
    title: '两轮验证开户',
    desc: '手机号 + 4 位图形验证码 + 6 位短信验证码，答错即提示「验证码错误」，通过后才允许设置密码。',
    tag: 'Onboarding',
  },
  {
    icon: 'user',
    title: '双模式登录',
    desc: '手机号 + 密码，或手机号 + 短信验证码，两种方式随时切换，令牌 12 小时有效。',
    tag: 'Access',
  },
  {
    icon: 'lock',
    title: '密码找回与重设',
    desc: '凭注册手机号短信找回原密码，或复用注册流程重新设置一个记得住的密码。',
    tag: 'Recovery',
  },
  {
    icon: 'key',
    title: '6 位交易密码',
    desc: '注册成功后强制设置，两遍一致才生效；存取、理财、贷款等资金操作均由服务端二次校验。',
    tag: 'Guard',
  },
  {
    icon: 'deposit',
    title: '多通道存款',
    desc: '银行卡、微信、支付宝三路入金，实时到账并逐笔写入交易流水。',
    tag: 'Deposit',
  },
  {
    icon: 'withdraw',
    title: '随时提现',
    desc: '提现至三大通道，余额不足即时拦截，到账明细与手续费口径清晰可查。',
    tag: 'Withdraw',
  },
  {
    icon: 'list',
    title: '余额与流水',
    desc: '一键查看可用余额，逐笔记录类型、渠道、金额与变动后余额，可追溯到每一分钱。',
    tag: 'Ledger',
  },
  {
    icon: 'wealth',
    title: '四档期限理财',
    desc: '3 / 6 / 12 / 36 个月，月利率 0.86%–1.30%，单利计息，到期本息自动可赎回。',
    tag: 'Wealth',
  },
  {
    icon: 'loan',
    title: '阶梯定价信贷',
    desc: '10 万以内 6%、100 万以内 4%、更高额度 3%，线上试算、放款与结清一步到位。',
    tag: 'Credit',
  },
];

/* ------------------------------------------------- 技术提供服务商（弹层数据） */
/* 记录本项目实际使用的平台、框架与基础设施，方便答辩与后续维护查看 */
const TECH_GROUPS = [
  {
    label: '开发平台 / 工具',
    items: [
      { name: 'Visual Studio Code', role: '主开发环境（Java、前端、调试）', ver: '1.148' },
      { name: 'HBuilder X', role: '前端页面与样式编辑', ver: '2.7' },
      { name: 'SQLyog Enterprise', role: 'MySQL 图形化客户端', ver: '12.x' },
      { name: 'MySQL Command Line', role: '建库、备份与运维', ver: '8.4' },
    ],
  },
  {
    label: '运行时 / 构建',
    items: [
      { name: 'Microsoft OpenJDK', role: 'Java 运行时', ver: '17.0.21' },
      { name: 'Apache Maven', role: '依赖管理与打包', ver: '3.9.9' },
      { name: 'Apache Tomcat', role: '内嵌 Servlet 容器', ver: '10.1' },
    ],
  },
  {
    label: '服务端框架',
    items: [
      { name: 'Spring Boot', role: '应用骨架 / 自动装配', ver: '3.2.5' },
      { name: 'Spring MVC', role: 'REST 接口层', ver: '6.1' },
      { name: 'Spring Data JPA', role: '仓储与事务', ver: '3.2' },
      { name: 'Hibernate ORM', role: '对象关系映射', ver: '6.4' },
    ],
  },
  {
    label: '数据 / 安全',
    items: [
      { name: 'MySQL Server', role: '业务数据持久化（nexora_core）', ver: '8.4.9' },
      { name: 'HikariCP', role: '数据库连接池', ver: '5.0' },
      { name: 'BCrypt', role: '登录 / 交易密码散列', ver: 'Security Crypto' },
      { name: 'AES-256-GCM', role: '密码可逆密文（找回用）', ver: 'JCE' },
    ],
  },
  {
    label: '前端技术',
    items: [
      { name: 'HTML5 + CSS3', role: '液态玻璃 / 响应式布局', ver: '—' },
      { name: '原生 ES Modules', role: '无构建的模块化前端', ver: 'ES2020+' },
      { name: 'Fetch API', role: '与后端 JSON 通信', ver: '—' },
      { name: 'View Transitions API', role: '页面级转场动画', ver: 'Chrome 111+' },
    ],
  },
];

const TECH_COUNT = TECH_GROUPS.reduce((sum, group) => sum + group.items.length, 0);

/** 技术提供服务商弹层：按类目列出全部技术栈 */
function openTechProviders() {
  const groups = TECH_GROUPS.map(
    (group) => `
      <div class="tech-group">
        <div class="tech-group__label">${group.label}</div>
        <div class="tech-list">
          ${group.items
            .map(
              (item) => `
            <div class="tech-item">
              <strong>${item.name}</strong>
              <span>${item.role}</span>
              <em>${item.ver}</em>
            </div>`,
            )
            .join('')}
        </div>
      </div>`,
  ).join('');

  openSheet({
    title: '技术提供服务商',
    desc: `本项目实际使用的 ${TECH_COUNT} 项开发平台、框架与基础设施，均部署或运行在本机。`,
    content: `<div class="tech-groups">${groups}</div>`,
    actions: [{ label: '关闭', variant: 'btn--primary' }],
  });
}

/** 合作服务对象：未上线，统一提示权限不足 */
function openClientDenied() {
  openSheet({
    title: '合作服务对象',
    center: true,
    content: `
      <div class="denied">
        <div class="denied__icon">${icon('lock', 26)}</div>
        <h3>您权限不足，无法查看</h3>
        <p>合作服务对象名录仅向已授权的机构客户开放。系统尚未正式上线，如需接入请联系客户经理。</p>
      </div>`,
    actions: [{ label: '我知道了', variant: 'btn--primary' }],
  });
}

export function landingView() {
  const logged = session.isLoggedIn;

  return {
    html: `
      <section class="hero" data-parallax-root>
        <div class="hero__copy">
          <div class="hero__badge"><i></i> PRIVATE VAULT · 2026</div>
          <h1 class="hero__title"><span>寰序核心</span></h1>
          <div class="hero__latin">Nexora Core Banking</div>
          <p class="hero__slogan">寰序核心，<em>只做属于您的私人金库</em>。</p>
          <p class="hero__desc">
            把账户、理财、信贷与付款收进同一块液态玻璃里。所有数字都由你自己的数据库托管，
            存取之间，秩序自成。
          </p>
          <div class="hero__actions">
            ${
              logged
                ? `<a class="btn btn--primary btn--lg" href="#app/home" data-nav>进入我的金库</a>
                   <a class="btn btn--ghost btn--lg" href="#app/wealth" data-nav>看看理财产品</a>`
                : `<a class="btn btn--primary btn--lg" href="#auth/register" data-nav>立即开户</a>
                   <a class="btn btn--ghost btn--lg" href="#auth/login" data-nav>已有账户，登录</a>`
            }
          </div>
          <div class="hero__meta">
            <div><strong>6 位</strong><span>交易密码</span></div>
            <div><strong>0.86%</strong><span>起月利率</span></div>
            <div><strong>7×24</strong><span>随时存取</span></div>
          </div>
        </div>

        <div class="hero__stage">
          <article class="glass glass--spot vault-card vault-card--main parallax" data-tilt data-depth="1">
            <div class="vault-card__label"><span>Total Balance</span><span>CNY</span></div>
            <div class="vault-card__amount"><span data-count="1286420.00">0.00</span><small>元</small></div>
            <div class="vault-card__no">NX 6021 •••• •••• 0042</div>
            <div class="vault-card__spark"></div>
          </article>

          <article class="glass glass--spot vault-card vault-card--rate parallax" data-depth="0.6">
            <div class="vault-card__label"><span>Monthly Rate</span><span>R2</span></div>
            <div class="rate-ring"><span>1.30<small>%</small></span></div>
            <div class="secure-pill">${icon('clock', 14)} 36 个月 · 月月计息</div>
          </article>

          <article class="glass vault-card vault-card--secure parallax" data-depth="1.4">
            <div class="vault-card__label"><span>Vault</span><span>ON</span></div>
            <div class="secure-pill">${icon('shield', 16)} 两轮验证已开启</div>
            <div class="secure-pill">${icon('lock', 16)} 交易密码保护</div>
          </article>
        </div>
      </section>

      <section class="section">
        <div class="section-head">
          <div>
            <span class="eyebrow">Capabilities</span>
            <h2 class="section__title" style="margin-top:14px">一套为“私人”而生的银行内核</h2>
            <p class="section__desc">从开户到放款，每个动作都由真实数据库记录；每个界面都值得多看一眼。</p>
          </div>
        </div>
        <div class="feature-grid">
          ${FEATURES.map(
            (f) => `
            <article class="glass glass--spot feature" data-spot>
              <div class="feature__icon">${icon(f.icon, 22)}</div>
              <h3>${f.title}</h3>
              <p>${f.desc}</p>
              <div class="feature__foot">${f.foot}</div>
            </article>`,
          ).join('')}
        </div>
      </section>

      <section class="section">
        <div class="metrics">
          ${METRICS.map(
            (m) => `<div class="metric"><strong>${m.value}<span style="font-size:14px;color:var(--ink-dim)"> ${m.unit}</span></strong><span>${m.label}</span></div>`,
          ).join('')}
        </div>
      </section>

      <section class="section" id="services">
        <div class="section-head">
          <div>
            <span class="eyebrow">Services</span>
            <h2 class="section__title" style="margin-top:14px">我们为您提供服务</h2>
            <p class="section__desc">
              从开户到放款，寰序核心把一整套私人银行能力收进同一块玻璃里——每一项都真实落库、可追溯。
            </p>
          </div>
          <span class="tag tag--mint">${SERVICES.length} 项服务</span>
        </div>

        <div class="service-grid">
          ${SERVICES.map(
            (service, index) => `
            <article class="glass glass--spot service-card" data-spot>
              <div class="service-card__top">
                <span class="service-card__index">${String(index + 1).padStart(2, '0')}</span>
                <span class="service-card__icon">${icon(service.icon, 18)}</span>
              </div>
              <h3>${service.title}</h3>
              <p>${service.desc}</p>
              <div class="service-card__foot"><span class="tag">${service.tag}</span></div>
            </article>`,
          ).join('')}
        </div>

        <div class="provider-grid">
          <article class="provider glass glass--spot" data-provider="tech" data-spot
                   tabindex="0" role="button" aria-label="技术提供服务商">
            <div class="provider__icon">${icon('code', 24)}</div>
            <div class="provider__body">
              <div class="provider__title">技术提供服务商 <span class="tag tag--mint">TECH</span></div>
              <p class="provider__desc">支撑寰序核心的全部开发平台、服务端框架、数据库与安全组件。</p>
              <div class="provider__meta">${icon('server', 12)} ${TECH_COUNT} 项技术栈 · 点击查看</div>
            </div>
            <span class="provider__arrow">${icon('arrow', 16)}</span>
          </article>

          <article class="provider glass glass--spot" data-provider="clients" data-spot
                   tabindex="0" role="button" aria-label="合作服务对象">
            <div class="provider__icon provider__icon--rose">${icon('users', 24)}</div>
            <div class="provider__body">
              <div class="provider__title">合作服务对象 <span class="tag">CLIENTS</span></div>
              <p class="provider__desc">已接入本系统的银行、机构与企业客户名录。</p>
              <div class="provider__meta">${icon('lock', 12)} 权限受限 · 点击查看</div>
            </div>
            <span class="provider__arrow">${icon('arrow', 16)}</span>
          </article>
        </div>
      </section>

      <section class="section">
        <div class="cta glass glass--spot">
          <span class="eyebrow" style="justify-content:center">Open your vault</span>
          <h2 style="margin-top:16px">今天，把金库的钥匙握在自己手里</h2>
          <p>两轮验证开户，三分钟完成；所有数据落地 MySQL，随时可查。</p>
          <div class="cta__actions">
            <a class="btn btn--primary btn--lg" href="${logged ? '#app/home' : '#auth/register'}" data-nav>
              ${logged ? '回到金库' : '立即开户'}
            </a>
            <a class="btn btn--ghost btn--lg" href="#join" data-nav>加入我们</a>
          </div>
        </div>
      </section>

      <footer class="footer">
        <div class="footer__inner">
          <div>
            <div class="brand" style="margin-bottom:10px">
              <span class="brand__mark">${icon('sparkle', 20)}</span>
              <span class="brand__text"><strong>寰序核心</strong><small>Nexora Core Banking</small></span>
            </div>
            <div>寰序核心，只做属于您的私人金库。</div>
            <div style="margin-top:8px">© 2026 Nexora Core Banking · 演示系统，非真实金融机构</div>
          </div>
          <div class="footer__cols">
            <div class="footer__col">
              <strong>产品</strong>
              <a href="#app/wealth" data-nav>理财产品</a>
              <a href="#app/loan" data-nav>消费信贷</a>
              <a href="#app/deposit" data-nav>存取服务</a>
            </div>
            <div class="footer__col">
              <strong>公司</strong>
              <a href="#join" data-nav>加入我们</a>
              <a href="#join/campus" data-nav>校园招聘</a>
              <a href="#join/social" data-nav>社会招聘</a>
            </div>
            <div class="footer__col">
              <strong>账户</strong>
              <a href="#auth/register" data-nav>注册开户</a>
              <a href="#auth/login" data-nav>登录</a>
              <a href="#auth/forgot" data-nav>找回密码</a>
            </div>
          </div>
        </div>
      </footer>
    `,
    nav: true,
    mount(root) {
      root.querySelectorAll('[data-spot]').forEach((el) => bindSpotlight(el));
      root.querySelectorAll('[data-tilt]').forEach((el) => bindTilt(el, 5));

      // “我们为您提供服务”下的两个模块：支持鼠标点击与键盘回车/空格
      root.querySelectorAll('[data-provider]').forEach((card) => {
        const open = () =>
          card.dataset.provider === 'tech' ? openTechProviders() : openClientDenied();
        card.addEventListener('click', open);
        card.addEventListener('keydown', (event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            open();
          }
        });
      });

      // 数字滚动：从 0 缓动到目标值，强化“账户已激活”的仪式感
      const counter = root.querySelector('[data-count]');
      if (counter) {
        const target = Number(counter.dataset.count);
        const start = performance.now();
        const duration = 1400;
        const step = (now) => {
          const p = Math.min(1, (now - start) / duration);
          const eased = 1 - Math.pow(1 - p, 3);
          counter.textContent = (target * eased).toLocaleString('zh-CN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          });
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    },
  };
}
