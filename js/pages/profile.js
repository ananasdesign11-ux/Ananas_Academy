import { html, render, empty, formDialog, toast, avatar, $ } from '../ui.js';
import { t, tr, fmtDate } from '../i18n.js';
import { session } from '../state.js';
import { profileOverview, listCourses, myEnrolledIds, saveProfile, getProfile, uploadFile } from '../api.js';
import { A, auth } from '../fb.js';
import { setSession } from '../state.js';
import { openAuth } from '../auth.js';
import { resolve } from '../router.js';

export default async function profile(_, main) {
  if (!session.user) {
    render(main, html`<div class="empty">🔒<p>${t('loginRequired')}</p><button class="btn primary" id="pin">${t('login')}</button></div>`);
    $('#pin', main).onclick = () => openAuth('login'); return;
  }
  const u = session.user; const p = session.profile || {};
  const [ov, all, mine] = await Promise.all([profileOverview(), listCourses(), myEnrolledIds()]);
  const my = all.filter((c) => mine.has(c.id)); const level = Math.floor((ov.stats.xp || 0) / 100) + 1;
  render(main, html`
    <section class="card row" style="gap:1.25rem">${avatar(p.displayName || u.displayName, p.photoURL || u.photoURL)}
      <div class="grow"><h1 style="font-size:1.4rem">${p.displayName || u.displayName || u.email}</h1><p class="muted sm" dir="ltr">${u.email}</p>
        ${session.isAdmin ? html`<span class="badge warn">${t('adminMode')}</span>` : ''}</div><button class="btn ghost" id="ed">${t('edit')}</button></section>
    <div class="stats" style="margin-block-start:1rem">
      <div class="stat"><b>${ov.stats.xp || 0}</b><span class="muted sm">${t('xp')}</span></div><div class="stat"><b>${level}</b><span class="muted sm">Level</span></div>
      <div class="stat"><b>${ov.lessons}</b><span class="muted sm">${t('lessons')}</span></div><div class="stat"><b>${ov.quizzes}</b><span class="muted sm">${t('quizzes')}</span></div></div>
    <h2 class="section-title">${t('courses')}</h2>
    <div class="list">${my.length ? my.map((c) => html`<a class="item" href="#/course/${c.id}"><span class="ico">🎓</span><span class="meta"><b>${tr(c, 'title')}</b><small class="muted">${c.lessons || 0} ${t('lessons')}</small></span><span class="badge ok">✓</span></a>`) : empty('🎓', t('noCourses'))}</div>`);
  $('#ed', main).onclick = () => formDialog({
    title: t('edit'),
    fields: [{ name: 'displayName', label: t('name'), required: true, value: p.displayName || u.displayName }, { name: 'phone', label: t('phone'), type: 'tel', value: p.phone }, { name: 'photo', label: 'الصورة', type: 'file', accept: 'image/*' }],
    onSubmit: async (v) => {
      const data = { displayName: v.displayName, phone: v.phone }; if (v.photo) data.photoURL = await uploadFile(v.photo);
      await A.updateProfile(auth.currentUser, { displayName: data.displayName, ...(data.photoURL ? { photoURL: data.photoURL } : {}) });
      await saveProfile(u.uid, data); setSession({ profile: await getProfile(u.uid) }); toast('✓', 'ok');
    },
  });
}
