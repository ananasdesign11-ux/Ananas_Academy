import { html, render, toast, confirmDialog, empty, $ } from '../ui.js';
import { t, fmtDate } from '../i18n.js';
import { listCodes, createCode, setCodeDisabled, deleteCode } from '../api.js';
import { resolve } from '../router.js';

const gen = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('').replace(/(.{4})/, '$1-');

export default async function codesTab({ courseId, panel }) {
  const codes = await listCodes(courseId);
  render(panel, html`
    <form class="row" id="cf" style="margin-block-end:1rem"><div class="field grow"><label for="nc">${t('codes')}</label><input id="nc" type="text" dir="ltr" value="${gen()}"></div>
      <div class="field"><label for="ne">⏳</label><input id="ne" type="datetime-local"></div><button class="btn primary" style="align-self:end">＋ ${t('add')}</button></form>
    <div class="list">${codes.length ? codes.map((c) => { const used = (c.usedCount || 0) > 0; return html`<div class="item">
      <span class="ico">🔑</span><span class="meta"><b dir="ltr" style="font-family:monospace">${c.code}</b>
      <small class="muted">${used ? `✓ ${(c.usedByInfo?.[0]?.name || c.usedByInfo?.[0]?.email || '')}` : '—'} ${c.endTime ? `· ⏳ ${fmtDate(c.endTime)}` : ''}</small></span>
      <span class="badge ${c.disabled ? 'bad' : used ? '' : 'ok'}">${c.disabled ? '⛔' : used ? '✓' : '●'}</span>
      <button class="btn sm ghost" data-t="${c.id}" data-v="${c.disabled ? 0 : 1}">${c.disabled ? '▶' : '⏸'}</button><button class="btn sm danger" data-d="${c.id}">✕</button></div>`; }) : empty('📭', t('noItems'))}</div>`);
  $('#cf', panel).onsubmit = async (e) => {
    e.preventDefault(); const code = $('#nc', panel).value.trim(); const end = $('#ne', panel).value;
    if (!code) return;
    try { await createCode(courseId, code, new Date(), end ? new Date(end) : null); toast('✓', 'ok'); resolve(); } catch (err) { toast(err.message, 'bad'); }
  };
  panel.onclick = async (e) => {
    const tg = e.target.closest('[data-t]'); const d = e.target.closest('[data-d]');
    if (tg) { await setCodeDisabled(courseId, tg.dataset.t, tg.dataset.v === '1'); resolve(); }
    if (d && await confirmDialog(`${t('delete')}؟`)) { await deleteCode(courseId, d.dataset.d); resolve(); }
  };
}
