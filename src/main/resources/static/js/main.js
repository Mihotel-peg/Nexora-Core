/* =============================================================================
   main.js —— 应用引导：路由注册、导航状态、鼠标视差、滚动细节
   ============================================================================= */

import { session } from './api.js';
import { createRouter } from './router.js';
import { toast } from './ui.js';
import { landingView } from './views/landing.js';
import { loginView, registerView, forgotView } from './views/auth.js';
import { appView } from './views/app.js';
import { joinView } from './views/join.js';

/* ------------------------------------------------------------------ 路由 */

const routes = [
  { match: '', handler: () => landingView() },
  { match: 'auth/login', handler: () => loginView() },
  {
    match: 'auth/register',
    handler: () => {
      const query = new URLSearchParams(location.hash.split('?')[1] || '');
      return registerView({ params: { mode: query.get('mode') || '' } });
    },
  },
  { match: 'auth/forgot', handler: () => forgotView() },
  { match: /^app\/(?<tab>[a-zA-Z]+)$/, handler: ({ params }) => appView({ params }) },
  { match: 'app', handler: () => appView({ params: { tab: 'home' } }) },
  { match: /^join\/(?<module>[a-zA-Z]+)$/, handler: ({ params }) => joinView({ params }) },
  { match: 'join', handler: () => joinView() },
];

const router = createRouter(routes, {
  onRendered(result, path) {
    updateNav(path, result);
    bindParallax(document.getElementById('view'));
  },
});

/* ------------------------------------------------------------------ 导航 */

function updateNav(path, result) {
  const nav = document.getElementById('siteNav');
  nav.classList.toggle('is-hidden', result?.nav === false);

  const logged = session.isLoggedIn;
  document.querySelectorAll('[data-auth-only]').forEach((el) => {
    el.style.display = logged ? '' : 'none';
  });
  document.querySelectorAll('[data-guest-only]').forEach((el) => {
    el.style.display = logged ? 'none' : '';
  });

  // 应用内隐藏“登录/开户”按钮，避免和侧边栏重复
  if (path.startsWith('app/')) {
    document.querySelectorAll('.site-nav__actions [data-guest-only]').forEach((el) => (el.style.display = 'none'));
  }
}

document.getElementById('navLogout')?.addEventListener('click', () => {
  session.clear();
  toast('已退出登录', 'success');
  location.hash = '#/';
});

window.addEventListener('scroll', () => {
  const nav = document.getElementById('siteNav');
  nav.classList.toggle('is-scrolled', window.scrollY > 12);
}, { passive: true });

/* -------------------------------------------------------------- 鼠标视差 */

function bindParallax(root = document) {
  const hero = root.querySelector?.('[data-parallax-root]');
  if (!hero) return;

  const layers = [...hero.querySelectorAll('.parallax')];
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let raf = null;

  const tick = () => {
    // 线性插值让跟随更“黏”，产生阻尼感
    currentX += (targetX - currentX) * 0.12;
    currentY += (targetY - currentY) * 0.12;
    layers.forEach((layer) => {
      layer.style.setProperty('--px', currentX.toFixed(4));
      layer.style.setProperty('--py', currentY.toFixed(4));
    });
    if (Math.abs(targetX - currentX) > 0.001 || Math.abs(targetY - currentY) > 0.001) {
      raf = requestAnimationFrame(tick);
    } else {
      raf = null;
    }
  };

  const onMove = (e) => {
    const rect = hero.getBoundingClientRect();
    targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    if (!raf) raf = requestAnimationFrame(tick);
  };

  hero.addEventListener('pointermove', onMove);
  hero.addEventListener('pointerleave', () => {
    targetX = 0;
    targetY = 0;
    if (!raf) raf = requestAnimationFrame(tick);
  });
}

/* ------------------------------------------------------------------ 启动 */

if (!location.hash) {
  location.hash = '#/';
}

router.start();

// 首次进入时按登录态校正导航
updateNav(location.hash.replace(/^#\/?/, ''), { nav: true });
