import * as store from '../store.js';
import { rupiah } from '../calc.js';
import { el, head, dialog, empty, skeleton, countUp } from '../ui.js';

function openForm(s = {}) {
  dialog({
    title: s.id ? 'Ubah item' : 'Tambah seserahan / mahar',
    values: { qty: 1, ...s },
    fields: [
      { key: 'name', label: 'Nama item', required: true, placeholder: 'mis. Mukena' },
      { key: 'price', label: 'Harga satuan (Rp)', type: 'number', money: true },
      { key: 'qty', label: 'Jumlah', type: 'number' },
      { key: 'bought', label: 'Sudah dibeli', type: 'checkbox' },
    ],
    onSubmit: (out) => store.save('seserahan', { ...s, ...out, qty: out.qty || 1 }),
    onDelete: s.id ? () => store.remove('seserahan', s.id) : null,
  });
}

export function mount(root) {
  const total = el('div', { class: 'big', text: 'Rp0' });
  const sub = el('div', { class: 'sub' });
  const hero = el('div', { class: 'hero' }, el('div', { class: 'lbl', text: 'Total seserahan & mahar' }), total, sub);
  const list = el('div', { class: 'stack', style: 'margin-top:16px' });
  root.append(head('Mahar & Seserahan', 'Harga × jumlah dihitung otomatis', el('button', { class: 'btn', text: '+ Tambah', onclick: () => openForm(), disabled: !store.state.canWrite })), hero, list);
  return store.watch(['seserahan'], (d, ok) => {
    const items = d.seserahan;
    const sum = items.reduce((a, s) => a + (+s.price || 0) * (+s.qty || 1), 0);
    countUp(total, sum);
    const bought = items.filter((s) => s.bought).length;
    sub.textContent = items.length ? `${bought} dari ${items.length} item sudah dibeli` : 'Belum ada item';
    if (!ok) return list.replaceChildren(skeleton(2));
    if (!items.length) return list.replaceChildren(empty('🎁', 'Belum ada seserahan', 'Catat item dan harganya. Totalnya ikut masuk Budget.'));
    list.replaceChildren(...items.map((s) => el('div', { class: 'card tap row', onclick: () => openForm(s) },
      el('div', { class: 'row', style: 'justify-content:flex-start;gap:12px;min-width:0' },
        el('input', { type: 'checkbox', class: 'check', checked: !!s.bought, disabled: !store.state.canWrite, 'aria-label': 'Sudah dibeli', onclick: (e) => e.stopPropagation(), onchange: (e) => store.save('seserahan', { ...s, bought: e.target.checked }) }),
        el('div', {}, el('strong', { class: s.bought ? 'done' : '', text: s.name }), el('div', { class: 'muted', text: `${rupiah(s.price)} × ${s.qty || 1}` }))),
      el('span', { class: 'money', text: rupiah((+s.price || 0) * (+s.qty || 1)) }))));
  });
}
