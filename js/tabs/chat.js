import { html, render, toast, safeUrl, avatar, $ } from '../ui.js';
import { t } from '../i18n.js';
import { session } from '../state.js';
import { watchChat, watchChatLock, sendChat, hideChat, setChatLock, uploadFile } from '../api.js';

export default function chatTab({ courseId, panel }) {
  if (!session.user) { render(panel, html`<div class="empty">🔒 ${t('loginRequired')}</div>`); return; }
  let lock = {}; let msgs = []; let replyTo = null; let image = null;
  render(panel, html`<div id="lockBar"></div><div class="chat"><div class="chat-log" id="log" role="log" aria-live="polite"></div>
    <form class="chat-form" id="cf"><button type="button" class="btn icon ghost" id="pick" aria-label="image">🖼</button><input type="file" id="img" accept="image/*" hidden>
      <div class="grow stack"><div class="sm muted" id="rep" hidden></div><input type="text" id="mt" placeholder="${t('typeMsg')}" maxlength="1000" autocomplete="off"></div>
      <button class="btn primary" id="sd">${t('send')}</button></form></div>`);
  const log = $('#log', panel); const me = session.user.uid;
  const isLocked = () => { const now = Date.now(); const ms = (x) => x?.toMillis?.() ?? null;
    return !!lock.locked && (!ms(lock.startAt) || ms(lock.startAt) <= now) && (!ms(lock.endAt) || ms(lock.endAt) >= now); };

  const paint = () => {
    const near = log.scrollHeight - log.scrollTop - log.clientHeight < 120;
    render(log, html`${msgs.map((m) => m.deleted && !session.isAdmin ? html`<div class="msg gone">🚫</div>` : html`
      <div class="msg ${m.userId === me ? 'mine' : ''} ${m.deleted ? 'gone' : ''}" data-id="${m.id}">
        <div class="who">${m.userName || '—'}</div>
        ${m.replyToText ? html`<div class="reply">${m.replyToName}: ${String(m.replyToText).slice(0, 60)}</div>` : ''}
        <div>${m.message}</div>
        ${(m.imageUrls || (m.imageUrl ? [m.imageUrl] : [])).map((u) => safeUrl(u) ? html`<a href="${safeUrl(u)}" target="_blank" rel="noopener noreferrer"><img src="${safeUrl(u)}" alt="" loading="lazy"></a>` : '')}
        <div class="row sm" style="opacity:.7"><button class="btn sm ghost" data-r="${m.id}" style="min-block-size:28px;padding:0 .6rem">↩</button>
          ${session.isAdmin && !m.deleted ? html`<button class="btn sm ghost" data-x="${m.id}" style="min-block-size:28px;padding:0 .6rem">🗑</button>` : ''}</div></div>`)}`);
    if (near) log.scrollTop = log.scrollHeight;
  };
  const paintLock = () => {
    render($('#lockBar', panel), html`${isLocked() ? html`<div class="chat-lock">🔒 ${t('chatLocked')}${lock.reason ? ` — ${lock.reason}` : ''}</div>` : ''}
      ${session.isAdmin ? html`<div class="row" style="margin-block-end:.5rem"><button class="btn sm ${isLocked() ? 'primary' : 'ghost'}" id="lk">${isLocked() ? '🔓' : '🔒'}</button></div>` : ''}`);
    $('#lk', panel)?.addEventListener('click', () => setChatLock(courseId, !isLocked(), '').catch((e) => toast(e.message, 'bad')));
    const off = isLocked() && !session.isAdmin; $('#mt', panel).disabled = off; $('#sd', panel).disabled = off;
  };
  const u1 = watchChatLock(courseId, (l) => { lock = l; paintLock(); });
  const u2 = watchChat(courseId, (m) => { msgs = m; paint(); });

  $('#pick', panel).onclick = () => $('#img', panel).click();
  $('#img', panel).onchange = (e) => { image = e.target.files[0] || null; $('#pick', panel).textContent = image ? '✓' : '🖼'; };
  log.onclick = (e) => {
    const r = e.target.closest('[data-r]'); const x = e.target.closest('[data-x]');
    if (r) { const m = msgs.find((k) => k.id === r.dataset.r); replyTo = m; const el = $('#rep', panel); el.hidden = false; el.textContent = `↩ ${m.userName}: ${String(m.message).slice(0, 40)}`; $('#mt', panel).focus(); }
    if (x) hideChat(courseId, x.dataset.x).catch((er) => toast(er.message, 'bad'));
  };
  $('#cf', panel).onsubmit = async (e) => {
    e.preventDefault(); const input = $('#mt', panel); const text = input.value.trim();
    if (!text && !image) return; if (isLocked() && !session.isAdmin) return;
    $('#sd', panel).disabled = true;
    try {
      const data = { message: text };
      if (image) { const u = await uploadFile(image); data.imageUrls = [u]; data.imageUrl = u; }
      if (replyTo) Object.assign(data, { replyToId: replyTo.id, replyToName: replyTo.userName, replyToText: String(replyTo.message || '').slice(0, 120) });
      await sendChat(courseId, data);
      input.value = ''; image = null; replyTo = null; $('#rep', panel).hidden = true; $('#pick', panel).textContent = '🖼'; $('#img', panel).value = '';
    } catch (err) { toast(err.message, 'bad'); } finally { $('#sd', panel).disabled = false; input.focus(); }
  };
  return () => { u1(); u2(); };
}
