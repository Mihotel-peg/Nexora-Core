/* =============================================================================
   views/join.js —— 「加入我们」招聘页
   两个模块：校园招聘 / 社会招聘；点进去统一提示“暂未开启，敬请期待”。
   ============================================================================= */

import { api } from '../api.js';
import { icon, openSheet, toastErr, escapeHtml } from '../ui.js';

export function joinView({ params } = {}) {
  const moduleId = params?.module || '';

  return {
    html: `
      <section class="page">
        <div class="join-hero">
          <span class="eyebrow" style="justify-content:center">Join Nexora</span>
          <h1 class="gradient-text">加入我们</h1>
          <p>与我们一起，把私人金库做到极致。两个入口已就位，席位正在准备中。</p>
        </div>
        <div class="join-grid" id="joinGrid">
          <div class="skeleton" style="height:300px"></div>
          <div class="skeleton" style="height:300px"></div>
        </div>
        <footer class="footer" style="margin-top:60px">
          <div class="footer__inner">
            <div>寰序核心 · Nexora Core Banking</div>
            <div>招聘咨询：2242488867@qq.com</div>
          </div>
        </footer>
      </section>`,
    nav: true,
    async mount(root) {
      const grid = root.querySelector('#joinGrid');
      let data;
      try {
        data = await api('/api/public/recruitment');
      } catch (err) {
        toastErr(err.message);
        return;
      }

      const modules = Object.entries(data.modules || {});
      grid.innerHTML = modules
        .map(
          ([key, m], index) => `
        <article class="join-card glass glass--spot" data-module="${key}" data-spot>
          <div class="join-card__index">0${index + 1} · ${key === 'campus' ? 'CAMPUS' : 'EXPERIENCED'}</div>
          <h2>${escapeHtml(m.name)}</h2>
          <p>${escapeHtml(m.description)}</p>
          <div class="join-card__tracks">
            ${(m.tracks || []).map((t) => `<span class="tag">${escapeHtml(t)}</span>`).join('')}
          </div>
          <div class="join-card__foot">
            <span>${m.open ? '开放投递' : m.notice}</span>
            <span class="join-card__arrow">${icon('arrow', 16)}</span>
          </div>
        </article>`,
        )
        .join('');

      const open = (module) => {
        openSheet({
          title: module.name,
          desc: module.description,
          center: true,
          content: `
            <div class="empty" style="padding:30px 10px">
              <div class="empty__icon" style="width:56px;height:56px;border-radius:18px">
                ${icon('clock', 24)}
              </div>
              <div style="font-size:17px;color:var(--ink)">暂未开启，敬请期待</div>
              <div class="faint" style="font-size:12.5px;max-width:300px;line-height:1.8">
                ${escapeHtml(module.name)}正在筹备中。开放后我们会在这里公布岗位与投递方式。
              </div>
            </div>`,
          actions: [{ label: '好的', variant: 'btn--primary' }],
        });
      };

      grid.querySelectorAll('[data-module]').forEach((card) => {
        card.addEventListener('click', () => {
          const module = data.modules[card.dataset.module];
          if (module) open(module);
        });
      });

      // 直接访问 #join/campus 或 #join/social 时，进入即弹出提示
      if (moduleId && data.modules[moduleId]) {
        open(data.modules[moduleId]);
        history.replaceState(null, '', '#join');
      }
    },
  };
}
