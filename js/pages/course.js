import { html, render, $, toast, empty, safeUrl } from '../ui.js';
import { t, tr } from '../i18n.js';
import { session } from '../state.js';
import { getCourse, getEnrollment, redeemCode } from '../api.js';
import { openAuth } from '../auth.js';
import { resolve } from '../router.js';

const TABS = [['lessons', 'lessons', '📚'], ['quizzes', 'quizzes', '📝'], ['assignments', 'assignments', '🎨'], ['files', 'files', '📁'], ['chat', 'chat', '💬']];

export default async function course({ id, tab = 'lessons' }, main) {
  const c = await getCourse(id);
  const enrolled = session.isAdmin || !!(await getEnrollment(id));
  const tabs = [...TABS, ...(session.isAdmin ? [['codes', 'codes', '🔑']] : [])];
  if (!tabs.some(([k]) => k === tab)) tab = 'lessons';

  render(main, html`
    <section class="card stack">
      <div class="row"><h1 class="grow">${tr(c, 'title')}</h1>${enrolled ? html`<span class="badge ok">✓ ${session.isAdmin ? t('adminMode') : t('enrolled')}</span>` : ''}</div>
      <p class="muted">${tr(c, 'desc')}</p>
      <div class="row"><span class="badge">📚 ${c.lessons || 0} ${t('lessons')}</span><span class="badge">⏱ ${c.hours || 0} ${t('hours')}</span><span class="badge">📝 ${c.quizzes || 0}</span></div>
    </section>
    ${enrolled ? html`
      <nav class="tabs" aria-label="course">${tabs.map(([k, label, ic]) => html`<a href="#/course/${id}/${k}" ${k === tab ? html`aria-current="page"` : ''}>${ic} ${t(label)}</a>`)}</nav>
      <section id="panel" aria-live="polite"></section>`
    : html`<section class="card stack" style="margin-block-start:1rem" id="gate"></section>`}`);

  if (!enrolled) return gate(c, $('#gate', main));
  const panel = $('#panel', main);
  const mod = await import(`../tabs/${tab}.js`);
  return mod.default({ course: c, courseId: id, panel, main });
}

function gate(c, el) {
  render(el, html`<h2>🔒 ${t('enroll')}</h2><p class="muted">${t('notEnrolled')}</p>
    ${session.user ? html`<form id="codeForm" class="row" novalidate>
      <div class="field grow"><label for="code">${t('enterCode')}</label><input id="code" type="text" autocomplete="off" autocapitalize="characters" dir="ltr"></div>
      <button class="btn primary" style="align-self:end">${t('activate')}</button></form><div class="err" role="alert" id="codeErr"></div>`
      : html`<p>${t('loginRequired')}</p><div class="row"><button class="btn primary" id="gIn">${t('login')}</button><button class="btn ghost" id="gUp">${t('signup')}</button></div>`}`);
  $('#gIn', el)?.addEventListener('click', () => openAuth('login'));
  $('#gUp', el)?.addEventListener('click', () => openAuth('signup'));
  $('#codeForm', el)?.addEventListener('submit', async (e) => {
    e.preventDefault(); const btn = $('button', e.target); btn.disabled = true;
    try { await redeemCode(c.id, $('#code', el).value); toast('🎉 ✓', 'ok'); resolve(); }
    catch (err) { $('#codeErr', el).textContent = err.message; btn.disabled = false; }
  });
}
