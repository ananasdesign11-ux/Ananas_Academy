import { t } from './i18n.js';

/* ---- Safe templating: every interpolated value is HTML-escaped unless it is a Safe fragment. ---- */
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
export const esc = (v) => String(v ?? '').replace(/[&<>"'`]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c]));
const part = (v) => (v instanceof Safe ? v.s : Array.isArray(v) ? v.map(part).join('') : v === false || v == null ? '' : esc(v));
export const html = (strings, ...vals) => new Safe(strings.reduce((a, s, i) => a + s + (i < vals.length ? part(vals[i]) : ''), ''));
export const raw = (s) => new Safe(String(s));
export const render = (el, safe) => { el.innerHTML = safe instanceof Safe ? safe.s : esc(safe); return el; };
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/* Only http(s) URLs may reach href/src attributes. */
export const safeUrl = (u) => { try { const x = new URL(u, location.href); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };

export function toast(msg, kind = '') {
  const box = $('#toasts'); const el = document.createElement('div');
  el.className = `toast ${kind}`; el.textContent = msg; box.append(el);
  setTimeout(() => el.remove(), 3800);
}
export const skeleton = (n = 3) => html`<div class="grid">${Array.from({ length: n }, () => html`<div class="skel"></div>`)}</div>`;
export const empty = (icon, text) => html`<div class="empty"><i>${icon}</i><p>${text}</p></div>`;

/* ---- Accessible dialogs on top of <dialog> ---- */
export function modal({ title, body, actions = [], onMount }) {
  const dlg = document.createElement('dialog');
  render(dlg, html`<div class="dlg-head"><h2 style="font-size:1.1rem">${title}</h2><button class="btn icon ghost" data-x aria-label="${t('close')}">✕</button></div>
    <form method="dialog" class="stack" novalidate><div class="dlg-body">${body}</div><div class="dlg-foot"></div></form>`);
  const foot = $('.dlg-foot', dlg);
  actions.forEach((a) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `btn ${a.cls || ''}`; b.textContent = a.label;
    b.onclick = async () => {
      b.disabled = true;
      try { const r = await a.run?.(dlg); if (r !== false) dlg.close(); } catch (e) { toast(e.message || t('error'), 'bad'); } finally { b.disabled = false; }
    };
    foot.append(b);
  });
  $('[data-x]', dlg).onclick = () => dlg.close();
  // Enter inside a field must run the primary action, never silently close the dialog.
  $('form', dlg).addEventListener('submit', (e) => { e.preventDefault(); $('.dlg-foot .primary, .dlg-foot .danger', dlg)?.click(); });
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg); dlg.showModal(); onMount?.(dlg);
  return dlg;
}
export const confirmDialog = (message) => new Promise((res) => {
  let done = false; const fin = (v) => { if (!done) { done = true; res(v); } };
  const d = modal({ title: t('confirm'), body: html`<p>${message}</p>`, actions: [
    { label: t('cancel'), cls: 'ghost', run: () => fin(false) },
    { label: t('confirm'), cls: 'danger', run: () => fin(true) }] });
  d.addEventListener('close', () => fin(false));
});

/* Declarative form dialog: fields → values object. */
export function formDialog({ title, fields, submitLabel, onSubmit, extra }) {
  const f = (x) => {
    const id = `f_${x.name}`; const v = x.value ?? '';
    const input = x.type === 'textarea' ? html`<textarea id="${id}" name="${x.name}">${v}</textarea>`
      : x.type === 'select' ? html`<select id="${id}" name="${x.name}">${x.options.map(([val, lab]) => html`<option value="${val}" ${String(val) === String(v) ? raw('selected') : ''}>${lab}</option>`)}</select>`
      : x.type === 'checkbox' ? html`<input id="${id}" name="${x.name}" type="checkbox" ${v ? raw('checked') : ''}>`
      : html`<input id="${id}" name="${x.name}" type="${x.type || 'text'}" value="${v}" ${x.placeholder ? raw(`placeholder="${esc(x.placeholder)}"`) : ''} ${x.min != null ? raw(`min="${x.min}"`) : ''} ${x.type === 'file' ? raw(`accept="${esc(x.accept || '')}"`) : ''}>`;
    return html`<div class="field"><label for="${id}">${x.label}</label>${input}</div>`;
  };
  return modal({
    title, body: html`${fields.map(f)}${extra || ''}<div class="err" role="alert" data-err></div>`,
    actions: [{ label: t('cancel'), cls: 'ghost' }, {
      label: submitLabel || t('save'), cls: 'primary',
      run: async (dlg) => {
        const vals = {};
        fields.forEach((x) => { const el = $(`[name="${x.name}"]`, dlg); vals[x.name] = x.type === 'checkbox' ? el.checked : x.type === 'file' ? el.files[0] : el.value.trim(); });
        const bad = fields.find((x) => x.required && !vals[x.name]);
        if (bad) { $('[data-err]', dlg).textContent = `${bad.label} *`; return false; }
        return onSubmit(vals, dlg);
      } }],
  });
}

export const initials = (n) => (n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
export const avatar = (name, url) => html`<span class="avatar">${safeUrl(url) ? html`<img src="${safeUrl(url)}" alt="" loading="lazy">` : initials(name)}</span>`;
