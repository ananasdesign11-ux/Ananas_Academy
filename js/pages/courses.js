import { html, render, empty, formDialog, confirmDialog, toast, safeUrl, $ } from '../ui.js';
import { t, tr } from '../i18n.js';
import { session } from '../state.js';
import { listCourses, myEnrolledIds, saveCourse, deleteCourse, uploadFile, invalidate } from '../api.js';
import { go } from '../router.js';

export const courseCard = (c, enrolled) => html`
  <article class="card course-card">
    <a class="cover" href="#/course/${c.id}" aria-label="${tr(c, 'title')}">${safeUrl(c.image) ? html`<img src="${safeUrl(c.image)}" alt="" loading="lazy" width="640" height="360">` : '🎓'}</a>
    <div class="body">
      <h3><a href="#/course/${c.id}">${tr(c, 'title')}</a></h3>
      <p class="muted sm">${tr(c, 'desc').slice(0, 110)}</p>
      <div class="row sm">
        <span class="badge">📚 ${c.lessons || 0}</span><span class="badge">⏱ ${c.hours || 0} ${t('hours')}</span><span class="badge">📝 ${c.quizzes || 0}</span>
      </div>
      <div class="row" style="margin-block-start:auto">
        ${enrolled ? html`<span class="badge ok">✓ ${t('enrolled')}</span>` : html`<b>${Number(c.price) > 0 ? `${c.price} EGP` : t('free')}</b>`}
        <span class="grow"></span>
        ${session.isAdmin ? html`<button class="btn sm ghost" data-edit="${c.id}">${t('edit')}</button><button class="btn sm danger" data-del="${c.id}">${t('delete')}</button>` : ''}
        <a class="btn sm primary" href="#/course/${c.id}">${t('open')}</a>
      </div>
    </div>
  </article>`;

export function courseForm(existing, done) {
  formDialog({
    title: existing ? t('edit') : t('newCourse'),
    fields: [
      { name: 'titleAr', label: 'العنوان (عربي)', required: true, value: existing?.titleAr },
      { name: 'titleEn', label: 'Title (English)', value: existing?.titleEn },
      { name: 'descAr', label: 'الوصف (عربي)', type: 'textarea', value: existing?.descAr },
      { name: 'descEn', label: 'Description (English)', type: 'textarea', value: existing?.descEn },
      { name: 'price', label: t('price'), type: 'number', min: 0, value: existing?.price ?? 0 },
      { name: 'image', label: 'صورة الغلاف', type: 'file', accept: 'image/*' },
    ],
    onSubmit: async (v) => {
      const data = { titleAr: v.titleAr, titleEn: v.titleEn || v.titleAr, descAr: v.descAr, descEn: v.descEn || v.descAr, price: Number(v.price) || 0 };
      if (v.image) data.image = await uploadFile(v.image);
      await saveCourse(existing?.id, data); toast('✓', 'ok'); done();
    },
  });
}

export default async function courses(_, main) {
  const draw = async () => {
    invalidate('courses');
    const [list, mine] = await Promise.all([listCourses(), myEnrolledIds()]);
    render(main, html`
      <div class="row"><h1 class="grow">${t('courses')}</h1>${session.isAdmin ? html`<button class="btn primary" id="newC">＋ ${t('newCourse')}</button>` : ''}</div>
      <div class="grid" style="margin-block-start:1rem">${list.length ? list.map((c) => courseCard(c, mine.has(c.id))) : html`${empty('📭', t('noCourses'))}`}</div>`);
    $('#newC', main)?.addEventListener('click', () => courseForm(null, draw));
    main.onclick = async (e) => {
      const ed = e.target.closest('[data-edit]'); const de = e.target.closest('[data-del]');
      if (ed) courseForm(list.find((c) => c.id === ed.dataset.edit), draw);
      if (de && await confirmDialog(`${t('delete')}؟`)) { await deleteCourse(de.dataset.del); toast('✓', 'ok'); draw(); }
    };
  };
  await draw();
}
