import { route, resolve, current, go } from './router.js';
import { session, onSession } from './state.js';
import { initAuth, openAuth, logout } from './auth.js';
import { html, render, $, $$, avatar } from './ui.js';
import { t, getLang, setLang } from './i18n.js';

import home from './pages/home.js';
import courses from './pages/courses.js';
import course from './pages/course.js';
import lesson from './pages/lesson.js';
import quiz from './pages/quiz.js';
import profile from './pages/profile.js';

route('/', home);
route('/courses', courses);
route('/course/:id', (p, m) => course({ ...p, tab: 'lessons' }, m));
route('/course/:id/:tab', course);
route('/course/:id/lesson/:lid', lesson);
route('/course/:id/quiz/:qid', quiz);
route('/profile', profile);

const NAV = [['/', '🏠', 'home'], ['/courses', '🎓', 'courses'], ['/profile', '👤', 'profile']];

function chrome() {
  const here = current();
  const active = (p) => (p === '/' ? here === '/' : here.startsWith(p));
  const u = session.user;
  render($('#topbar'), html`<div class="inner">
    <a class="brand" href="#/"><img src="https://i.postimg.cc/q7Frnj7k/image.png" alt="" width="34" height="34"><span><b>Ananas</b> Academy</span></a>
    <nav class="navlinks" aria-label="main">${NAV.map(([p, , k]) => html`<a href="#${p}" ${active(p) ? html`aria-current="page"` : ''}>${t(k)}</a>`)}</nav>
    <span class="grow"></span>
    ${session.isAdmin ? html`<span class="badge warn hide-sm">${t('adminMode')}</span>` : ''}
    <button class="btn icon ghost" id="langBtn" aria-label="Language" title="Language">${getLang() === 'ar' ? 'EN' : 'ع'}</button>
    <button class="btn icon ghost" id="themeBtn" aria-label="${t('theme')}" title="${t('theme')}">◐</button>
    ${u ? html`<a href="#/profile" aria-label="${t('profile')}">${avatar(u.displayName || u.email, u.photoURL)}</a><button class="btn ghost sm hide-sm" id="outBtn">${t('logout')}</button>`
      : html`<button class="btn primary sm" id="inBtn">${t('login')}</button>`}
  </div>`);
  render($('#bottomnav'), html`${NAV.map(([p, ic, k]) => html`<a href="#${p}" ${active(p) ? html`aria-current="page"` : ''}><span>${ic}</span>${t(k)}</a>`)}`);
  $('#langBtn').onclick = () => { setLang(getLang() === 'ar' ? 'en' : 'ar'); chrome(); resolve(); };
  $('#themeBtn').onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next; localStorage.setItem('ananas.theme', next);
  };
  $('#outBtn')?.addEventListener('click', async () => { await logout(); go('/'); });
  $('#inBtn')?.addEventListener('click', () => openAuth('login'));
}

let firstPaint = true;
onSession(() => { chrome(); if (!firstPaint) resolve(); });
document.addEventListener('route', chrome);
initAuth();
chrome();
// Wait for the first auth state so pages never flash a logged-out view.
const wait = setInterval(() => { if (session.ready) { clearInterval(wait); firstPaint = false; resolve(); } }, 40);
setTimeout(() => { if (firstPaint) { firstPaint = false; clearInterval(wait); resolve(); } }, 4000);
