import { html, render, $, toast, safeUrl } from '../ui.js';
import { t, tr } from '../i18n.js';
import { session } from '../state.js';
import { getCourse, getEnrollment, listLessons, completedLessonIds, completeLesson, invalidate } from '../api.js';
import { go } from '../router.js';

/** Turns a pasted share link into a safe embeddable source. */
export function embed(raw) {
  const u = safeUrl(raw); if (!u) return null;
  const x = new URL(u); const h = x.hostname.replace(/^www\./, '');
  if (h === 'youtu.be') return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${x.pathname.slice(1)}?rel=0` };
  if (h.endsWith('youtube.com')) {
    const id = x.searchParams.get('v') || x.pathname.match(/\/(?:embed|shorts|live)\/([\w-]+)/)?.[1];
    if (id) return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${id}?rel=0` };
  }
  if (h.endsWith('vimeo.com')) { const id = x.pathname.match(/(\d{5,})/)?.[1]; if (id) return { kind: 'iframe', src: `https://player.vimeo.com/video/${id}` }; }
  if (h === 'drive.google.com') { const id = x.pathname.match(/\/d\/([\w-]+)/)?.[1] || x.searchParams.get('id'); if (id) return { kind: 'iframe', src: `https://drive.google.com/file/d/${id}/preview` }; }
  if (/\.(mp4|webm|ogg)(\?|$)/i.test(x.pathname)) return { kind: 'video', src: u };
  return { kind: 'link', src: u };
}

export default async function lesson({ id, lid }, main) {
  const [c, lessons, done] = await Promise.all([getCourse(id), listLessons(id), completedLessonIds()]);
  if (!session.isAdmin && !(await getEnrollment(id))) { go(`/course/${id}`); return; }
  const i = lessons.findIndex((l) => l.id === lid); if (i < 0) throw new Error(t('noItems'));
  const l = lessons[i]; const m = embed(l.url); const prev = lessons[i - 1]; const next = lessons[i + 1];
  const finished = done.has(l.id);

  render(main, html`
    <p class="sm"><a class="muted" href="#/course/${id}">← ${tr(c, 'title')}</a></p>
    <div class="player-wrap" style="margin-block-start:.75rem">
      <div class="stack">
        <div class="player">
          ${!m ? html`<div class="empty">⚠️</div>` : m.kind === 'iframe' ? html`<iframe src="${m.src}" title="${tr(l, 'title')}" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" loading="lazy"></iframe>`
            : m.kind === 'video' ? html`<video src="${m.src}" controls playsinline preload="metadata"></video>`
            : html`<div class="empty"><a class="btn primary" href="${m.src}" target="_blank" rel="noopener noreferrer">${t('open')} ↗</a></div>`}
        </div>
        <div class="card stack">
          <h1 style="font-size:1.3rem">${tr(l, 'title')}</h1>
          <div class="row"><span class="badge">⏱ ${l.duration || 0} min</span><span class="badge">⭐ ${l.xpReward || 0} ${t('xp')}</span>
            <span class="grow"></span>
            <button class="btn ${finished ? 'ghost' : 'primary'}" id="doneBtn" ${finished ? 'disabled' : ''}>${finished ? `✓ ${t('completed')}` : t('complete')}</button></div>
          <div class="row">${prev ? html`<a class="btn ghost sm" href="#/course/${id}/lesson/${prev.id}">→ ${t('prev')}</a>` : ''}<span class="grow"></span>${next ? html`<a class="btn ghost sm" href="#/course/${id}/lesson/${next.id}">${t('next')} ←</a>` : ''}</div>
        </div>
      </div>
      <aside class="card side-list stack" aria-label="${t('lessons')}"><b>${t('lessons')}</b>
        <div class="list">${lessons.map((x, n) => html`<a class="item ${done.has(x.id) ? 'done' : ''}" href="#/course/${id}/lesson/${x.id}" ${x.id === lid ? html`aria-current="page" style="border-color:var(--brand-1)"` : ''}>
          <span class="ico">${done.has(x.id) ? '✓' : n + 1}</span><span class="meta"><b class="sm">${tr(x, 'title')}</b></span></a>`)}</div></aside>
    </div>`);

  $('#doneBtn', main)?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      if (!session.user) throw new Error(t('loginRequired'));
      const first = await completeLesson(l.id, Number(l.xpReward) || 0);
      toast(first && l.xpReward ? `+${l.xpReward} ${t('xp')} 🎉` : '✓', 'ok');
      e.target.textContent = `✓ ${t('completed')}`; e.target.className = 'btn ghost';
      if (next) setTimeout(() => go(`/course/${id}/lesson/${next.id}`), 900);
    } catch (err) { toast(err.message, 'bad'); e.target.disabled = false; }
  });
}
