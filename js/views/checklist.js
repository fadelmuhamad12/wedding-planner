import * as store from '../store.js';
import { el, head, dialog, empty, skeleton, fmtDate } from '../ui.js';

const PHASES = ['12 bulan sebelum', '6 bulan sebelum', '1 bulan sebelum', '1 minggu sebelum', 'Hari H'];
const STARTER = [
  [0, 'Tentukan tanggal dan anggaran'], [0, 'Survei venue'], [1, 'Pilih katering dan dekorasi'], [1, 'Booking foto & video'],
  [1, 'Urus berkas nikah di KUA'], [2, 'Sebar undangan'], [2, 'Fitting busana'], [3, 'Konfirmasi semua vendor'], [3, 'Siapkan seserahan'], [4, 'Cek rundown dan koordinasi keluarga'],
];

function openForm(t = {}) {
  dialog({ title: t.id ? 'Ubah tugas' : 'Tambah tugas', values: { phase: PHASES[0], ...t },
    fields: [{ key: 'title', label: 'Tugas', required: true }, { key: 'phase', label: 'Fase', type: 'select', options: PHASES.map((p) => [p, p]) }, { key: 'due', label: 'Batas tanggal', type: 'date' }, { key: 'done', label: 'Selesai', type: 'checkbox' }],
    onSubmit: (o) => store.save('tasks', { ...t, ...o }), onDelete: t.id ? () => store.remove('tasks', t.id) : null });
}

export function mount(root) {
  const list = el('div');
  const prog = el('i');
  const progLbl = el('p', { class: 'muted' });
  root.append(head('Checklist', null, el('button', { class: 'btn', text: '+ Tambah', onclick: () => openForm(), disabled: !store.state.canWrite })), el('div', { class: 'card' }, progLbl, el('div', { class: 'bar light' }, prog)), list);
  return store.watch(['tasks'], (d, ok) => {
    const items = d.tasks;
    if (!ok) return list.replaceChildren(skeleton(3));
    const done = items.filter((t) => t.done).length;
    progLbl.textContent = items.length ? `${done} dari ${items.length} selesai` : 'Belum ada tugas';
    prog.style.width = items.length ? (done / items.length) * 100 + '%' : '0%';
    if (!items.length) return list.replaceChildren(empty('✅', 'Belum ada tugas', 'Mulai dari daftar bawaan atau tambah sendiri.', el('button', { class: 'btn', text: 'Isi daftar tugas contoh', disabled: !store.state.canWrite, onclick: () => STARTER.forEach(([p, title]) => store.save('tasks', { title, phase: PHASES[p], done: false })) })));
    const out = [];
    for (const p of PHASES) {
      const g = items.filter((t) => t.phase === p);
      if (!g.length) continue;
      out.push(el('div', { class: 'cat', text: p }), el('div', { class: 'stack' }, g.map((t) => el('div', { class: 'card tap row', onclick: () => openForm(t) },
        el('div', { class: 'row', style: 'justify-content:flex-start;gap:12px' },
          el('input', { type: 'checkbox', class: 'check', checked: !!t.done, disabled: !store.state.canWrite, 'aria-label': 'Selesai', onclick: (e) => e.stopPropagation(), onchange: (e) => store.save('tasks', { ...t, done: e.target.checked }) }),
          el('span', { class: t.done ? 'done' : '', text: t.title })),
        t.due ? el('span', { class: 'muted', text: fmtDate(t.due) }) : null))));
    }
    list.replaceChildren(...out);
  });
}
