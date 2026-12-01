/* =============================================================================
   ui.js —— 交互层：轻提示、抽屉/对话框、PIN 键盘、光斑跟随、3D 倾斜、图标
   所有组件均为纯 DOM 实现，无第三方依赖。
   ============================================================================= */

const sheetRoot = () => document.getElementById('sheetRoot');
const toastRoot = () => document.getElementById('toastRoot');

/* ------------------------------------------------------------------ 轻提示 */

export function toast(message, type = 'info', duration = 2800) {
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.innerHTML = `<span class="toast__dot"></span><span>${escapeHtml(message)}</span>`;
  toastRoot().appendChild(el);

  setTimeout(() => {
    el.classList.add('is-leaving');
    setTimeout(() => el.remove(), 280);
  }, duration);
}

export const toastOk = (m) => toast(m, 'success');
export const toastErr = (m) => toast(m, 'error', 3600);

/* -------------------------------------------------------------------- 抽屉 */

/**
 * 打开一个底部抽屉（移动端）或居中对话框（center=true）。
 * @returns {{close: () => void, el: HTMLElement}}
 */
export function openSheet({ title, desc, content, actions, center = false, onMount, onClose }) {
  const root = sheetRoot();
  root.classList.add('is-open');
  root.setAttribute('aria-hidden', 'false');

  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = `sheet${center ? ' sheet--center' : ''}`;
  sheet.innerHTML = `
    ${center ? '' : '<div class="sheet__handle"></div>'}
    ${title ? `<div class="sheet__title">${escapeHtml(title)}</div>` : ''}
    ${desc ? `<div class="sheet__desc">${desc}</div>` : ''}
    <div class="sheet__content"></div>
    <div class="sheet__actions"></div>
  `;

  const contentEl = sheet.querySelector('.sheet__content');
  if (typeof content === 'string') contentEl.innerHTML = content;
  else if (content instanceof Node) contentEl.appendChild(content);

  const actionsEl = sheet.querySelector('.sheet__actions');
  (actions || []).forEach((action) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn ${action.variant || 'btn--ghost'}`;
    btn.textContent = action.label;
    btn.addEventListener('click', () => {
      // 有自定义行为时交给调用方；否则点击即关闭（例如“知道了”）
      if (action.onClick) action.onClick({ close });
      else close();
    });
    actionsEl.appendChild(btn);
  });
  if (!actions || actions.length === 0) actionsEl.remove();

  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    sheet.classList.add('is-closing');
    backdrop.style.opacity = '0';
    backdrop.style.transition = 'opacity .26s ease';
    setTimeout(() => {
      sheet.remove();
      backdrop.remove();
      if (!root.children.length) {
        root.classList.remove('is-open');
        root.setAttribute('aria-hidden', 'true');
      }
      onClose?.();
    }, 300);
  }

  backdrop.addEventListener('click', close);
  root.appendChild(backdrop);
  root.appendChild(sheet);

  const onKey = (e) => {
    if (e.key === 'Escape') {
      close();
      document.removeEventListener('keydown', onKey);
    }
  };
  document.addEventListener('keydown', onKey);

  onMount?.({ close, sheet, contentEl });
  return { close, el: sheet };
}

/** 确认对话框，返回 Promise<boolean> */
export function confirmSheet({ title, desc, confirmText = '确认', cancelText = '取消', danger = false }) {
  return new Promise((resolve) => {
    let decided = false;
    const { close } = openSheet({
      title,
      desc,
      center: true,
      actions: [
        { label: cancelText, onClick: ({ close: c }) => { decided = true; resolve(false); c(); } },
        {
          label: confirmText,
          variant: danger ? 'btn--danger' : 'btn--primary',
          onClick: ({ close: c }) => { decided = true; resolve(true); c(); },
        },
      ],
      onClose: () => { if (!decided) resolve(false); },
    });
    return close;
  });
}

/* ---------------------------------------------------------------- PIN 键盘 */

/**
 * 6 位交易密码键盘。
 * @param {{title?: string, desc?: string, onSubmit: (pin: string) => Promise<any>}} options
 * @returns {Promise<any|undefined>} 提交成功时返回 onSubmit 的结果
 */
export function pinSheet({ title = '请输入交易密码', desc = '资金变动需验证 6 位数字密码', onSubmit }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'pin';
    wrap.innerHTML = `
      <div class="pin__dots">${'<i></i>'.repeat(6)}</div>
      <div class="pin__error"></div>
      <div class="pin__pad"></div>
    `;

    let value = '';
    let busy = false;
    const dots = [...wrap.querySelectorAll('.pin__dots i')];
    const errorEl = wrap.querySelector('.pin__error');
    const pad = wrap.querySelector('.pin__pad');

    const render = () => dots.forEach((d, i) => d.classList.toggle('is-filled', i < value.length));

    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'cancel', '0', 'del'];
    keys.forEach((key) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pin__key' + (key === 'cancel' || key === 'del' ? ' pin__key--ghost' : '');
      btn.textContent = key === 'del' ? '⌫' : key === 'cancel' ? '取消' : key;
      btn.addEventListener('click', () => handleKey(key));
      pad.appendChild(btn);
    });

    let sheetApi;
    async function handleKey(key) {
      if (busy) return;
      if (key === 'cancel') {
        sheetApi.close();
        resolve(undefined);
        return;
      }
      if (key === 'del') {
        value = value.slice(0, -1);
        errorEl.textContent = '';
        render();
        return;
      }
      if (value.length >= 6) return;
      value += key;
      render();

      if (value.length === 6) {
        busy = true;
        errorEl.textContent = '';
        try {
          const result = await onSubmit(value);
          sheetApi.close();
          resolve(result);
        } catch (e) {
          busy = false;
          errorEl.textContent = e.message || '密码错误';
          wrap.classList.add('is-shaking');
          setTimeout(() => wrap.classList.remove('is-shaking'), 460);
          value = '';
          render();
        }
      }
    }

    sheetApi = openSheet({
      title,
      desc,
      center: true,
      content: wrap,
      onClose: () => resolve(undefined),
    });
  });
}

/* -------------------------------------------------------- 光斑跟随 / 倾斜 */

/** 让玻璃卡片的高光跟随鼠标 */
export function bindSpotlight(el) {
  el.classList.add('glass', 'glass--spot');
  el.addEventListener('pointermove', (e) => {
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${((e.clientX - rect.left) / rect.width) * 100}%`);
    el.style.setProperty('--my', `${((e.clientY - rect.top) / rect.height) * 100}%`);
  });
}

/** 卡片 3D 轻微倾斜（鼠标离开回正，带阻尼） */
export function bindTilt(el, max = 6) {
  el.style.transformStyle = 'preserve-3d';
  el.addEventListener('pointermove', (e) => {
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(900px) rotateX(${(-py * max).toFixed(2)}deg) rotateY(${(px * max).toFixed(2)}deg) translateY(-3px)`;
  });
  el.addEventListener('pointerleave', () => {
    el.style.transform = '';
  });
}

/* -------------------------------------------------------------------- 工具 */

export function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(value) {
  if (!value) return '';
  const d = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function debounce(fn, wait = 120) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

/** 按钮加载态包装：点击后自动禁用并显示转圈 */
export async function withLoading(button, task) {
  const original = button.innerHTML;
  button.disabled = true;
  button.classList.add('is-loading');
  button.innerHTML = '';
  try {
    return await task();
  } finally {
    button.disabled = false;
    button.classList.remove('is-loading');
    button.innerHTML = original;
  }
}

/* -------------------------------------------------------------------- 图标 */

const ICONS = {
  home: '<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  deposit: '<path d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  withdraw: '<path d="M12 21V9m0 0 4.5 4.5M12 9l-4.5 4.5"/><path d="M4 7V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2"/>',
  wealth: '<path d="M3 17l5-5 4 3 5-7 4 4"/><path d="M3 21h18"/>',
  loan: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18"/><path d="M7 15h4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19"/>',
  wechat: '<path d="M9.5 4C5.9 4 3 6.4 3 9.4c0 1.7 1 3.2 2.5 4.2L5 16l2.5-1.3c.6.2 1.3.3 2 .3"/><path d="M15.5 8C19 8 21 10.2 21 13c0 1.5-.9 2.9-2.2 3.8l.5 2.2-2.2-1.1c-.5.2-1.1.3-1.6.3-3.5 0-6-2.2-6-5s2.5-5 6-5z"/>',
  alipay: '<path d="M4 4h16v16H4z" opacity=".18"/><path d="M7 7h10M12 7v10M8 13c1.6 2 4 3 8 3"/>',
  shield: '<path d="M12 3 5 6v6c0 4.4 3 8 7 9 4-1 7-4.6 7-9V6z"/><path d="m9 12 2 2 4-4"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  arrow: '<path d="M5 12h14m0 0-6-6m6 6-6 6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
  code: '<path d="m8 6-5 6 5 6M16 6l5 6-5 6"/><path d="m13.5 4-3 16"/>',
  server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5"/><path d="M16 5.5a3.5 3.5 0 0 1 0 7"/><path d="M18 20c0-2.2-.9-4-2.5-5"/>',
  database: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6"/><path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  key: '<circle cx="8" cy="8" r="4"/><path d="m11 11 9 9"/><path d="m17 17 2-2"/><path d="m14 14 2-2"/>',
};

export function icon(name, size = 18) {
  const path = ICONS[name] || '';
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor"
    stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}
