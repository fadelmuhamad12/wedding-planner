import * as store from '../store.js';
import { rupiah, isOverdue, daysUntil } from '../calc.js';
import { el, head, dialog, empty, skeleton, fmtDate } from '../ui.js';

export const CATEGORIES = ['Venue', 'Katering', 'Dekorasi', 'Busana & Rias', 'Foto & Video', 'MC & Hiburan', 'Undangan', 'Lainnya'];
const STATUS = [['nego', 'Nego'], ['deal', 'Deal'], ['batal', 'Batal']];

export function dueText(v, today = new Date()) {
  if (!v.dueDate || v.paidOff) return v.paidOff ? 'Lunas' : '';
  const d = daysUntil(v.dueDate, today);
  if (d < 0) return `Pelunasan terlewat ${-d} hari`;
  if (d === 0) return 'Pelunasan hari ini';
  return `Pelunasan ${d} hari lagi · ${fmtDate(v.dueDate)}`;
}

function openForm(v = {}) {
  dialog({
    title: v.id ? 'Ubah vendor' : 'Tambah vendor',
    values: { status: 'nego', category: CATEGORIES[0], ...v },
    fields: [
      { key: 'name', label: 'Nama vendor', required: true, placeholder: 'mis. Katering Bu Sari' },
      { key: 'category', label: 'Kategori', type: 'select', options: CATEGORIES.map((c) => [c, c]) },
      { key: 'status', label: 'Status', type: 'select', options: STATUS },
      { key: 'price', label: 'Harga total (Rp)', type: 'number', money: true },
      { key: 'dp', label: 'DP yang sudah dibayar (Rp)', type: 'number', money: true },
      { key: 'dueDate', label: 'Tanggal pelunasan', type: 'date' },
      { key: 'paidOff', label: 'Sudah lunas', type: 'checkbox' },
      { key: 'note', label: 'Catatan', type: 'textarea' },
    ],
    onSubmit: (out) => store.save('vendors', { ...v, ...out }),
    onDelete: v.id ? () => store.remove('vendors', v.id) : null,
  });
}

export function mount(root) {
  let filter = 'all';
  const list = el('div');
  const pills = el('div', { class: 'pills' });
  const add = el('button', { class: 'btn', text: '+ Tambah', onclick: () => openForm(), disabled: !store.state.canWrite });
  root.append(head('Vendor', 'Yang berstatus Deal otomatis masuk Budget', add), pills, list);
  let items = [], ok = false;

  function draw() {
    pills.replaceChildren(...[['all', 'Semua'], ...STATUS].map(([k, l]) => el('button', { class: 'pill' + (filter === k ? ' on' : ''), text: l, onclick: () => { filter = k; draw(); } })));
    if (!ok) return list.replaceChildren(skeleton(3));
    const shown = items.filter((v) => filter === 'all' || v.status === filter);
    if (!items.length) return list.replaceChildren(empty('🤝', 'Belum ada vendor', 'Catat vendor yang kalian temui. Saat statusnya Deal, harganya langsung masuk Budget.', el('button', { class: 'btn', text: 'Tambah vendor pertama', onclick: () => openForm() })));
    if (!shown.length) return list.replaceChildren(empty('🔎', 'Tidak ada yang cocok', 'Coba pilih status lain.'));
    const out = [];
    for (const cat of CATEGORIES) {
      const g = shown.filter((v) => (v.category || 'Lainnya') === cat);
      if (!g.length) continue;
      out.push(el('div', { class: 'cat', text: cat }));
      out.push(el('div', { class: 'stack' }, g.map(card)));
    }
    list.replaceChildren(...out);
  }
  function card(v) {
    const late = isOverdue(v), due = dueText(v);
    return el('div', { class: 'card tap', onclick: () => openForm(v) },
      el('div', { class: 'row' }, el('strong', { text: v.name || '(tanpa nama)' }), el('span', { class: 'money', text: rupiah(v.price) })),
      el('div', { class: 'row', style: 'margin-top:8px' },
        el('div', { class: 'pills', style: 'margin:0', onclick: (e) => e.stopPropagation() }, STATUS.map(([k, l]) => el('button', { class: 'badge ' + (v.status === k ? 'b-' + k : ''), style: 'border:0;cursor:pointer;' + (v.status === k ? '' : 'background:var(--rose-soft);color:var(--muted)'), text: l, disabled: !store.state.canWrite, onclick: () => v.status !== k && store.save('vendors', { ...v, status: k }) }))),
        v.dp ? el('span', { class: 'muted', text: 'DP ' + rupiah(v.dp) }) : null),
      due && el('div', { style: 'margin-top:10px' }, el('span', { class: 'badge ' + (late ? 'b-red' : v.paidOff ? 'b-deal' : 'b-nego'), text: due })));
  }
  return store.watch(['vendors'], (d, r) => { items = d.vendors; ok = r; draw(); });
}
