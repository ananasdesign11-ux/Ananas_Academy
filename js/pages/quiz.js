import { html, render, $, $$, toast } from '../ui.js';
import { t, tr } from '../i18n.js';
import { session } from '../state.js';
import { getQuiz, getEnrollment, recordQuizPass } from '../api.js';
import { go } from '../router.js';

export default async function quiz({ id, qid }, main) {
  if (!session.isAdmin && !(await getEnrollment(id))) { go(`/course/${id}`); return; }
  const q = await getQuiz(id, qid); const qs = q.questions || [];
  if (!qs.length) throw new Error(t('noItems'));
  const answers = new Array(qs.length).fill(''); let i = 0;

  const draw = () => {
    const x = qs[i]; const opts = x.type === 'truefalse' ? [['true', '✓ صح'], ['false', '✗ خطأ']] : (x.options || []).map((o) => [o, o]);
    render(main, html`
      <p class="sm"><a class="muted" href="#/course/${id}/quizzes">← ${t('quizzes')}</a></p>
      <section class="card stack" style="margin-block-start:.75rem">
        <div class="row sm muted"><b>${tr(q, 'title')}</b><span class="grow"></span><span>${i + 1} / ${qs.length}</span></div>
        <div class="progress"><i style="inline-size:${((i + 1) / qs.length) * 100}%"></i></div>
        <h2 style="font-size:1.2rem">${tr(x, 'question')}</h2>
        <fieldset class="stack" style="border:0">${opts.map(([v, label]) => html`<label class="q-opt"><input type="radio" name="a" value="${v}" ${answers[i] === v ? html`checked` : ''}><span>${label}</span></label>`)}</fieldset>
        <div class="row"><button class="btn ghost" id="pv" ${i === 0 ? 'disabled' : ''}>→ ${t('prev')}</button><span class="grow"></span>
          ${i < qs.length - 1 ? html`<button class="btn primary" id="nx">${t('next')} ←</button>` : html`<button class="btn primary" id="fn">${t('finish')}</button>`}</div>
      </section>`);
    $$('input[name=a]', main).forEach((r) => r.addEventListener('change', () => { answers[i] = r.value; }));
    $('#pv', main).onclick = () => { i--; draw(); };
    $('#nx', main)?.addEventListener('click', () => { if (!answers[i]) return toast('اختر إجابة', 'bad'); i++; draw(); });
    $('#fn', main)?.addEventListener('click', finish);
  };

  async function finish() {
    if (!answers[i]) return toast('اختر إجابة', 'bad');
    const right = qs.map((x, n) => answers[n] === String(x.correctAnswer));
    const correct = right.filter(Boolean).length; const pct = Math.round((correct / qs.length) * 100); const passed = pct >= 50;
    const xp = qs.reduce((s, x, n) => s + (right[n] ? Number(x.xpReward) || 0 : 0), 0);
    let first = false;
    if (passed && session.user) { try { first = (await recordQuizPass(qid, pct, xp)).first; } catch (e) { toast(t('error'), 'bad'); } }
    render(main, html`<section class="card stack" style="text-align:center">
      <div class="result-ring" style="--pct:${pct};--ring:${passed ? 'var(--ok)' : 'var(--bad)'}"><span>${pct}%</span></div>
      <h2>${passed ? `🎉 ${t('passed')}` : t('failed')}</h2>
      <p class="muted">${correct} / ${qs.length}${first && xp ? ` · +${xp} ${t('xp')}` : ''}</p>
      <div class="stack" style="text-align:start">${qs.map((x, n) => html`<div class="q-opt ${right[n] ? 'right' : 'wrong'}" style="display:block"><b>${n + 1}. ${tr(x, 'question')}</b>
        <div class="sm muted">${right[n] ? '✓' : `✗ ${answers[n]} → ${x.correctAnswer}`}</div></div>`)}</div>
      <div class="row" style="justify-content:center"><button class="btn primary" id="rt">${t('retry')}</button><a class="btn ghost" href="#/course/${id}/quizzes">${t('quizzes')}</a></div></section>`);
    $('#rt', main).onclick = () => { answers.fill(''); i = 0; draw(); };
  }
  draw();
}
