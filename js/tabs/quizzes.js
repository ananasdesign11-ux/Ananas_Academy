import { html, render, empty, modal, confirmDialog, toast, $, $$, esc } from '../ui.js';
import { t, tr } from '../i18n.js';
import { session } from '../state.js';
import { listQuizzes, completedQuizzes, listLessons, saveQuiz, deleteQuiz } from '../api.js';
import { resolve } from '../router.js';

export default async function quizzesTab({ courseId, panel }) {
  const [quizzes, done, lessons] = await Promise.all([listQuizzes(courseId), completedQuizzes(), listLessons(courseId)]);
  render(panel, html`
    ${session.isAdmin ? html`<div class="row" style="margin-block-end:1rem"><button class="btn primary sm" id="addQ">＋ ${t('add')}</button></div>` : ''}
    <div class="list">${quizzes.length ? quizzes.map((q) => html`<div class="item ${done.has(q.id) ? 'done' : ''}">
      <a class="row grow" style="flex-wrap:nowrap" href="#/course/${courseId}/quiz/${q.id}"><span class="ico">${done.has(q.id) ? '✓' : '📝'}</span>
        <span class="meta"><b>${tr(q, 'title')}</b><small class="muted">${(q.questions || []).length} ؟ ${done.has(q.id) ? `· ${done.get(q.id).score ?? ''}%` : ''}</small></span></a>
      ${session.isAdmin ? html`<button class="btn sm ghost" data-e="${q.id}">${t('edit')}</button><button class="btn sm danger" data-d="${q.id}">${t('delete')}</button>` : ''}
    </div>`) : empty('📭', t('noItems'))}</div>`);

  const builder = (q) => {
    const qBlock = (x = {}) => html`<div class="q-block" data-q>
      <div class="field"><label>السؤال</label><input type="text" class="q-text" value="${x.questionAr || ''}"></div>
      <div class="row"><select class="q-type" aria-label="type"><option value="mcq" ${x.type !== 'truefalse' ? 'selected' : ''}>اختيار من متعدد</option><option value="truefalse" ${x.type === 'truefalse' ? 'selected' : ''}>صح / خطأ</option></select>
        <input type="number" class="q-xp" min="0" value="${x.xpReward ?? 0}" aria-label="XP" style="max-inline-size:90px"><button type="button" class="btn sm danger" data-rm>✕</button></div>
      <div class="field"><label>الخيارات (سطر لكل خيار — لاختيار من متعدد)</label><textarea class="q-opts">${(x.options || []).join('\n')}</textarea></div>
      <div class="field"><label>الإجابة الصحيحة (نص الخيار نفسه، أو true / false)</label><input type="text" class="q-ans" value="${x.correctAnswer || ''}"></div></div>`;
    modal({
      title: q ? t('edit') : t('add'),
      body: html`<div class="field"><label>عنوان الاختبار</label><input type="text" id="qz_title" value="${q ? tr(q, 'title') : ''}"></div>
        <div class="field"><label>الحصة المرتبطة</label><select id="qz_lesson"><option value="">—</option>${lessons.map((l) => html`<option value="${l.id}" ${q?.lessonId === l.id ? 'selected' : ''}>${tr(l, 'title')}</option>`)}</select></div>
        <div id="qz_list" class="stack">${(q?.questions?.length ? q.questions : [{}]).map(qBlock)}</div>
        <button type="button" class="btn ghost sm" id="qz_more">＋ سؤال</button><div class="err" data-err></div>`,
      actions: [{ label: t('cancel'), cls: 'ghost' }, { label: t('save'), cls: 'primary', run: async (d) => {
        const questions = $$('[data-q]', d).map((b) => {
          const type = $('.q-type', b).value; const options = $('.q-opts', b).value.split('\n').map((s) => s.trim()).filter(Boolean);
          return { questionAr: $('.q-text', b).value.trim(), questionEn: $('.q-text', b).value.trim(), type, options: type === 'truefalse' ? [] : options, correctAnswer: $('.q-ans', b).value.trim(), xpReward: Number($('.q-xp', b).value) || 0, image: '' };
        });
        const title = $('#qz_title', d).value.trim(); const err = $('[data-err]', d);
        if (!title || !questions.length) { err.textContent = 'العنوان والأسئلة مطلوبة'; return false; }
        const bad = questions.find((x) => !x.questionAr || !x.correctAnswer || (x.type === 'mcq' && (x.options.length < 2 || !x.options.includes(x.correctAnswer))));
        if (bad) { err.textContent = 'تحقق من الأسئلة: نص، خيارين على الأقل، وإجابة تطابق أحد الخيارات'; return false; }
        await saveQuiz(courseId, q?.id, { titleAr: title, titleEn: title, lessonId: $('#qz_lesson', d).value, questions }); toast('✓', 'ok'); resolve();
      } }],
      onMount: (d) => {
        $('#qz_more', d).onclick = () => { const w = document.createElement('div'); w.innerHTML = qBlock().s; $('#qz_list', d).append(w.firstElementChild); };
        d.addEventListener('click', (e) => { if (e.target.matches('[data-rm]')) { const bs = $$('[data-q]', d); if (bs.length > 1) e.target.closest('[data-q]').remove(); } });
      },
    });
  };
  $('#addQ', panel)?.addEventListener('click', () => builder(null));
  panel.onclick = async (e) => {
    const ed = e.target.closest('[data-e]'); const de = e.target.closest('[data-d]');
    if (ed) builder(quizzes.find((q) => q.id === ed.dataset.e));
    if (de && await confirmDialog(`${t('delete')}؟`)) { await deleteQuiz(courseId, de.dataset.d); toast('✓', 'ok'); resolve(); }
  };
}
