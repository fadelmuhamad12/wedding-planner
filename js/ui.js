import { rupiah } from './calc.js';

export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
  return n;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export function fmtDate(s) {
  if (!s) return '';
  const [y, m, d] = String(s).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

export function toast(msg) {
  const t = el('div', { class: 'toast', text: msg });
  document.getElementById('toasts').append(t);
  setTimeout(() => t.remove(), 2600);
}

export function countUp(node, to, fmt = rupiah) {
  const from = node._v ?? 0;
  node._v = to;
  if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { node.textContent = fmt(to); return; }
  const t0 = performance.now(), dur = 700;
  const step = (t) => {
    const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
    node.textContent = fmt(from + (to - from) * e);
    if (p < 1 && node._v === to) requestAnimationFrame(step); else node.textContent = fmt(to);
  };
  requestAnimationFrame(step);
}

export function skeleton(n = 3) {
  return el('div', { class: 'stack' }, Array.from({ length: n }, () => el('div', { class: 'skel' })));
}

export function empty(emoji, title, text, action) {
  return el('div', { class: 'empty card' }, el('div', { class: 'em', text: emoji }), el('h3', { text: title }), el('p', { text }), action && el('div', { style: 'margin-top:14px' }, action));
}

export function head(title, sub, action) {
  return el('div', { class: 'head' }, el('div', {}, el('h1', { text: title }), sub && el('p', { text: sub })), action);
}

// Angka rupiah: tampil 10.000 otomatis saat mengetik; ambil angkanya lagi dengan parseMoney.
export const parseMoney = (v) => Number(String(v ?? '').replace(/\D/g, '')) || 0;
export const fmtMoney = (n) => (n ? new Intl.NumberFormat('id-ID').format(n) : '');
export function moneyInput(input) {
  input.setAttribute('inputmode', 'numeric');
  input.addEventListener('input', () => {
    const pos = input.selectionStart ?? input.value.length;
    const digitsBefore = input.value.slice(0, pos).replace(/\D/g, '').length;
    input.value = fmtMoney(parseMoney(input.value));
    let seen = 0, np = 0;
    for (; np < input.value.length && seen < digitsBefore; np++) if (/\d/.test(input.value[np])) seen++;
    try { input.setSelectionRange(np, np); } catch {}
  });
  return input;
}
// fields: [{key,label,type,options,placeholder}] type: text|number|date|time|select|textarea|checkbox
export function dialog({ title, fields, values = {}, onSubmit, onDelete, submitLabel = 'Simpan' }) {
  const inputs = {};
  const form = el('form', { class: 'form' });
  for (const f of fields) {
    let input;
    if (f.type === 'custom') input = f.build(values[f.key]);
    else if (f.type === 'select') input = el('select', {}, f.options.map(([v, l]) => el('option', { value: v, text: l })));
    else if (f.type === 'textarea') input = el('textarea', { rows: 3, placeholder: f.placeholder });
    else if (f.type === 'checkbox') input = el('input', { type: 'checkbox', class: 'check' });
    else input = el('input', { type: f.type === 'number' ? 'text' : (f.type || 'text'), inputmode: f.type === 'number' ? 'numeric' : null, placeholder: f.placeholder, autocomplete: 'off' });
    const v = values[f.key];
    if (f.money) moneyInput(input);
    if (f.type === 'custom') { /* nilai dikelola komponennya */ } else if (f.type === 'checkbox') input.checked = !!v; else if (f.money) input.value = fmtMoney(Number(v) || 0); else if (v != null) input.value = v;
    inputs[f.key] = input;
    form.append(el('label', { class: 'fld' + (f.type === 'checkbox' ? ' chk' : '') }, f.type === 'checkbox' ? [input, f.label] : [f.label, input]));
  }
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  let armed = false;
  const del = onDelete && el('button', { type: 'button', class: 'btn danger', text: 'Hapus', onclick: async (e) => {
    if (!armed) { armed = true; e.target.textContent = 'Yakin hapus?'; return; }
    await onDelete(); close();
  } });
  const err = el('div', { class: 'alert', style: 'display:none' });
  form.append(err, el('div', { class: 'acts' }, del, el('button', { type: 'button', class: 'btn ghost', text: 'Batal', onclick: close }), el('button', { type: 'submit', class: 'btn', text: submitLabel })));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const out = {};
    for (const f of fields) {
      const i = inputs[f.key];
      if (f.type === 'custom') { out[f.key] = i.getValue(); continue; }
      if (f.type === 'checkbox') out[f.key] = i.checked;
      else if (f.type === 'number') out[f.key] = f.money ? parseMoney(i.value) : Number(String(i.value).replace(/[^\d.-]/g, '')) || 0;
      else out[f.key] = i.value.trim();
      if (f.required && !out[f.key]) { err.style.display = ''; err.textContent = `${f.label} wajib diisi`; i.focus(); return; }
    }
    try { await onSubmit(out); close(); } catch (e2) { err.style.display = ''; err.textContent = e2?.userMessage || 'Gagal menyimpan. Coba lagi.'; }
  });
  const ov = el('div', { class: 'ov', onclick: (e) => { if (e.target === ov) close(); } }, el('div', { class: 'dlg', role: 'dialog', 'aria-modal': 'true' }, el('h2', { text: title }), form));
  document.body.append(ov);
  document.addEventListener('keydown', onKey);
  (Object.values(inputs)[0])?.focus?.();
  return close;
}

export const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>',
  store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9l1-5h14l1 5"/><path d="M4 9a3 3 0 006 0 3 3 0 006 0 3 3 0 004 0"/><path d="M5 12v8h14v-8"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18"/><circle cx="16.5" cy="14.5" r="1"/></svg>',
  gift: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4"/><path d="M5 12v8h14v-8M12 8v12"/><path d="M12 8c-2-4-6-3-5 0M12 8c2-4 6-3 5 0"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-8-5-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 6-8 11-8 11z"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4.5a3.5 3.5 0 010 7M18 15c2.5.6 4 2.4 4 6"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
  cog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 00-2-1.2L14 3h-4l-.6 2.6a7 7 0 00-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 002 1.2L10 21h4l.6-2.6a7 7 0 002-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/></svg>',
};
export const icon = (name) => { const s = el('span', { style: 'display:contents' }); s.innerHTML = ICONS[name] || ''; return s.firstChild; };
