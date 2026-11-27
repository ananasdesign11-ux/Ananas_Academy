import { html, render, empty } from '../ui.js';
import { t } from '../i18n.js';
import { session } from '../state.js';
import { listCourses, myEnrolledIds, profileOverview } from '../api.js';
import { courseCard } from './courses.js';
import { openAuth } from '../auth.js';

export default async function home(_, main) {
  const [list, mine, ov] = await Promise.all([listCourses(), myEnrolledIds(), session.user ? profileOverview() : null]);
  render(main, html`
    <section class="hero">
      <h1>${t('heroTitle')}</h1><p>${t('heroText')}</p>
      <div class="row"><a class="btn" href="#/courses">${t('browse')} →</a>
        ${session.user ? '' : html`<button class="btn ghost" id="heroIn" style="color:#fff;border-color:#fff8">${t('signup')}</button>`}</div>
    </section>
    ${ov ? html`<div class="stats" style="margin-block-start:1rem">
      <div class="stat"><b>${ov.stats.xp || 0}</b><span class="muted sm">${t('xp')}</span></div>
      <div class="stat"><b>${ov.lessons}</b><span class="muted sm">${t('lessons')}</span></div>
      <div class="stat"><b>${ov.quizzes}</b><span class="muted sm">${t('quizzes')}</span></div>
      <div class="stat"><b>${mine.size}</b><span class="muted sm">${t('courses')}</span></div></div>` : ''}
    <h2 class="section-title">${t('courses')} <a class="btn sm ghost" href="#/courses">${t('browse')}</a></h2>
    <div class="grid">${list.length ? list.slice(0, 6).map((c) => courseCard(c, mine.has(c.id))) : empty('📭', t('noCourses'))}</div>`);
  main.querySelector('#heroIn')?.addEventListener('click', () => openAuth('signup'));
}
