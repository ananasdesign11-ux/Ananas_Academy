import { html, render, empty, toast, safeUrl, $ } from '../ui.js';
import { t, tr } from '../i18n.js';
import { session } from '../state.js';
import { listAssignments, submitAssignment, reviewSubmission } from '../api.js';
import { auth } from '../fb.js';
import { resolve } from '../router.js';

export default async function assignmentsTab({ courseId, panel }) {
  const items = await listAssignments(courseId); const me = auth.currentUser?.uid;
  const status = (a) => { const s = (a.submissions || []).find((x) => x.userId === me); return s ? (s.approved ? 'ok' : 'pending') : null; };
  render(panel, html`<div class="list">${items.length ? items.map((a) => { const st = status(a); return html`
    <article class="card stack" data-a="${a.id}">
      <div class="row"><h3 class="grow">${tr(a, 'title')}</h3><span class="badge">⭐ ${a.xpReward || 0}</span>
        ${st === 'ok' ? html`<span class="badge ok">✓ ${t('approved')}</span>` : st === 'pending' ? html`<span class="badge warn">${t('pending')}</span>` : ''}</div>
      <p class="muted">${tr(a, 'desc')}</p>
      ${!session.isAdmin && me ? html`<div class="row"><input type="file" accept="image/*" data-file aria-label="${t('upload')}"><button class="btn primary sm" data-up>${st ? t('upload') + ' ↻' : t('upload')}</button></div>` : ''}
      ${session.isAdmin ? html`<details><summary>${(a.submissions || []).length} ${t('submitted')}</summary><div class="list" style="margin-block-start:.75rem">
        ${(a.submissions || []).map((s, n) => html`<div class="item">${safeUrl(s.imageUrl) ? html`<a href="${safeUrl(s.imageUrl)}" target="_blank" rel="noopener noreferrer"><img src="${safeUrl(s.imageUrl)}" alt="" loading="lazy" width="72" height="72" style="border-radius:10px;object-fit:cover;inline-size:72px;block-size:72px"></a>` : ''}
          <span class="meta"><b>${s.userName}</b><small class="${s.approved ? '' : 'muted'}">${s.approved ? t('approved') : t('pending')}</small></span>
          <button class="btn sm ${s.approved ? 'ghost' : 'primary'}" data-rv="${n}">${s.approved ? '↺' : '✓'}</button></div>`)}</div></details>` : ''}
    </article>`; }) : empty('📭', t('noItems'))}</div>`);

  panel.onclick = async (e) => {
    const card = e.target.closest('[data-a]'); if (!card) return;
    const a = items.find((x) => x.id === card.dataset.a);
    if (e.target.closest('[data-up]')) {
      const f = $('[data-file]', card).files[0]; if (!f) return toast(t('upload') + ' *', 'bad');
      if (f.size > 10 * 1024 * 1024) return toast('الحد الأقصى 10MB', 'bad');
      const b = e.target.closest('[data-up]'); b.disabled = true;
      try { await submitAssignment(courseId, a, f); toast('✓', 'ok'); resolve(); } catch (err) { toast(err.message, 'bad'); b.disabled = false; }
    }
    const rv = e.target.closest('[data-rv]');
    if (rv) { const s = a.submissions[Number(rv.dataset.rv)]; try { await reviewSubmission(courseId, a, s, !s.approved); toast('✓', 'ok'); resolve(); } catch (err) { toast(err.message, 'bad'); } }
  };
}
