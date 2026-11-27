import { render, html, skeleton, empty } from './ui.js';
import { t } from './i18n.js';

const routes = [];
let cleanup = null;
export const route = (pattern, handler) => {
  const keys = []; const rx = new RegExp('^' + pattern.replace(/:([a-z]+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '/?$');
  routes.push({ rx, keys, handler });
};
export const go = (path) => { if (location.hash === '#' + path) resolve(); else location.hash = path; };
export const current = () => (location.hash.slice(1) || '/');

export async function resolve() {
  const path = current(); const main = document.getElementById('main');
  for (const r of routes) {
    const m = path.match(r.rx); if (!m) continue;
    const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
    if (typeof cleanup === 'function') { try { cleanup(); } catch {} cleanup = null; }
    render(main, skeleton(3));
    try {
      const out = await r.handler(params, main);
      if (typeof out === 'function') cleanup = out;
    } catch (e) {
      console.error(e);
      render(main, empty('⚠️', e.message || t('error')));
    }
    window.scrollTo({ top: 0 }); main.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent('route', { detail: path }));
    return;
  }
  render(main, empty('🧭', '404'));
}
addEventListener('hashchange', resolve);
