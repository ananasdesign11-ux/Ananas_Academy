import { html, render, empty, formDialog, confirmDialog, toast, $ } from '../ui.js';
import { t, tr } from '../i18n.js';
import { session } from '../state.js';
import { listLessons, completedLessonIds, saveLesson, deleteLesson } from '../api.js';
import { resolve } from '../router.js';

export default async function lessonsTab({ courseId, panel }) {
  const [lessons, done] = await Promise.all([listLessons(courseId), completedLessonIds()]);
  const pct = lessons.length ? Math.round((lessons.filter((l) => done.has(l.id)).length / lessons.length) * 100) : 0;
  render(panel, html`
    <div class="row"><div class="grow"><div class="row sm muted"><span>${t('progress')}</span><b>${pct}%</b></div><div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="inline-size:${pct}%"></i></div></div>
      ${session.isAdmin ? html`<button class="btn primary sm" id="addL">＋ ${t('add')}</button>` : ''}</div>
    <div class="list" style="margin-block-start:1rem">${lessons.length ? lessons.map((l, i) => html`
      <div class="item ${done.has(l.id) ? 'done' : ''}">
        <a class="row grow" style="flex-wrap:nowrap" href="#/course/${courseId}/lesson/${l.id}">
          <span class="ico">${done.has(l.id) ? '✓' : l.type === 'url' ? '🔗' : '▶'}</span>
          <span class="meta"><b>${i + 1}. ${tr(l, 'title')}</b><small class="muted">${l.duration || 0} min · ${l.xpReward || 0} ${t('xp')}</small></span></a>
        ${session.isAdmin ? html`<button class="btn sm ghost" data-e="${l.id}">${t('edit')}</button><button class="btn sm danger" data-d="${l.id}">${t('delete')}</button>` : ''}
      </div>`) : empty('📭', t('noItems'))}</div>`);

  const form = (l) => formDialog({
    title: l ? t('edit') : t('add'),
    fields: [
      { name: 'titleAr', label: 'عنوان الحصة', required: true, value: l?.titleAr },
      { name: 'type', label: 'النوع', type: 'select', value: l?.type || 'video', options: [['video', 'فيديو'], ['url', 'رابط خارجي']] },
      { name: 'url', label: 'رابط الفيديو أو الحصة (YouTube / Vimeo / Drive / mp4)', type: 'url', required: true, value: l?.url },
      { name: 'duration', label: 'المدة (دقائق)', type: 'number', min: 0, value: l?.duration ?? 0 },
      { name: 'xpReward', label: 'نقاط الخبرة عند الإكمال', type: 'number', min: 0, value: l?.xpReward ?? 0 },
      ...(l ? [] : [{ name: 'hasAssignment', label: 'إضافة واجب لهذه الحصة', type: 'checkbox' }, { name: 'assignmentTitle', label: 'عنوان الواجب' }]),
    ],
    onSubmit: async (v) => {
      const data = { titleAr: v.titleAr, titleEn: v.titleAr, type: v.type, url: v.url, duration: Number(v.duration) || 0, xpReward: Number(v.xpReward) || 0, hasAssignment: !!v.hasAssignment || !!l?.hasAssignment };
      await saveLesson(courseId, l?.id, data, v.assignmentTitle); toast('✓', 'ok'); resolve();
    },
  });
  $('#addL', panel)?.addEventListener('click', () => form(null));
  panel.onclick = async (e) => {
    const ed = e.target.closest('[data-e]'); const de = e.target.closest('[data-d]');
    if (ed) form(lessons.find((l) => l.id === ed.dataset.e));
    if (de && await confirmDialog(`${t('delete')}؟`)) { await deleteLesson(courseId, de.dataset.d); toast('✓', 'ok'); resolve(); }
  };
}
