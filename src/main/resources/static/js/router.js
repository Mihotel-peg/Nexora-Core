/* =============================================================================
   router.js —— 极简哈希路由
   · 路由变化时用 View Transitions API 做页面级“丝滑”过渡
   · 每个视图返回 { html, mount, nav }，mount 在 DOM 就绪后执行
   ============================================================================= */

export function createRouter(routes, { onRendered } = {}) {
  const view = document.getElementById('view');
  let current = null;

  function match(path) {
    for (const route of routes) {
      if (typeof route.match === 'string') {
        if (route.match === path) return { route, params: {} };
      } else {
        const m = path.match(route.match);
        if (m) return { route, params: m.groups || {} };
      }
    }
    return null;
  }

  async function render() {
    const raw = location.hash.replace(/^#\/?/, '');
    const path = raw.split('?')[0] || '';
    const found = match(path);

    if (!found) {
      location.hash = '#/';
      return;
    }

    const result = await found.route.handler({ params: found.params, path });

    const paint = () => {
      view.innerHTML = result.html || '';
      view.classList.remove('view-enter');
      // 强制回流后重新加上入场动画（不支持 View Transitions 时兜底）
      void view.offsetWidth;
      view.classList.add('view-enter');
    };

    if (document.startViewTransition) {
      await document.startViewTransition(paint).finished;
    } else {
      paint();
    }

    current = path;
    result.mount?.(view);
    onRendered?.(result, path);
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  window.addEventListener('hashchange', render);

  return {
    start: render,
    get current() {
      return current;
    },
    go(hash) {
      location.hash = hash;
    },
  };
}
