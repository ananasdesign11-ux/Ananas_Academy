import { html, render, empty, toast, confirmDialog, safeUrl, $ } from '../ui.js';
import { t, fmtDate } from '../i18n.js';
import { session } from '../state.js';
import { listFiles, addFile, deleteFile } from '../api.js';
import { resolve } from '../router.js';

const kind = (f) => (/pdf/i.test(f.mime + f.name) ? ['📕', 'PDF'] : /image/i.test(f.mime) ? ['🖼', 'IMG'] : /word|docx?$/i.test(f.mime + f.name) ? ['📘', 'DOC'] : /zip|rar/i.test(f.mime + f.name) ? ['🗜', 'ZIP'] : ['📄', 'FILE']);
const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default async function filesTab({ courseId, panel }) {
  const files = await listFiles(courseId);
  render(panel, html`
    <div class="row" style="margin-block-end:1rem"><input type="search" id="fq" placeholder="🔍" aria-label="search" class="grow" style="max-inline-size:360px">
      ${session.isAdmin ? html`<input type="file" id="fu"><button class="btn primary sm" id="fup">${t('upload')}</button>` : ''}</div>
    <div class="list" id="fl"></div>`);
  const paint = (q = '') => {
    const rows = files.filter((f) => `${f.name} ${f.lessonTitle || ''}`.toLowerCase().includes(q.toLowerCase()));
    render($('#fl', panel), rows.length ? html`${rows.map((f) => { const [ic, k] = kind(f); return html`<div class="item"><span class="ico">${ic}</span>
      <span class="meta"><b>${f.name}</b><small class="muted">${k} · ${size(f.size || 0)} · ${fmtDate(f.uploadedAt)} ${f.lessonTitle ? `· ${f.lessonTitle}` : ''}</small></span>
      <a class="btn sm primary" href="${safeUrl(f.url)}" target="_blank" rel="noopener noreferrer" download>${t('download')}</a>
      ${session.isAdmin ? html`<button class="btn sm danger" data-d="${f.id}">✕</button>` : ''}</div>`; })}` : empty('📭', t('noItems')));
  };
  paint();
  $('#fq', panel).addEventListener('input', (e) => paint(e.target.value));
  $('#fup', panel)?.addEventListener('click', async (e) => {
    const f = $('#fu', panel).files[0]; if (!f) return; e.target.disabled = true;
    try { await addFile(courseId, f); toast('✓', 'ok'); resolve(); } catch (err) { toast(err.message, 'bad'); e.target.disabled = false; }
  });
  panel.addEventListener('click', async (e) => {
    const d = e.target.closest('[data-d]');
    if (d && await confirmDialog(`${t('delete')}؟`)) { await deleteFile(courseId, d.dataset.d); toast('✓', 'ok'); resolve(); }
  });
}
