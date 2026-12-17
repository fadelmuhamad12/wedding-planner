import * as store from '../store.js';
import { el, head, dialog, empty, skeleton } from '../ui.js';

function openForm(r = {}) {
  dialog({ title: r.id ? 'Ubah acara' : 'Tambah acara', values: r,
    fields: [{ key: 'time', label: 'Jam', type: 'time', required: true }, { key: 'title', label: 'Acara', required: true, placeholder: 'mis. Akad nikah' }, { key: 'note', label: 'Catatan', type: 'textarea' }],
    onSubmit: (o) => store.save('rundown', { ...r, ...o }), onDelete: r.id ? () => store.remove('rundown', r.id) : null });
}
export function mount(root) {
  const list = el('div', { class: 'stack' });
  root.append(head('Rundown Hari H', 'Urutan acara berdasarkan jam', el('button', { class: 'btn', text: '+ Tambah', onclick: () => openForm(), disabled: !store.state.canWrite })), list);
  return store.watch(['rundown'], (d, ok) => {
    if (!ok) return list.replaceChildren(skeleton(3));
    if (!d.rundown.length) return list.replaceChildren(empty('⏰', 'Rundown masih kosong', 'Tambahkan acara beserta jamnya, dari akad sampai resepsi selesai.'));
    list.replaceChildren(...[...d.rundown].sort((a, b) => String(a.time).localeCompare(String(b.time))).map((r) => el('div', { class: 'card tap row', style: 'justify-content:flex-start;gap:16px', onclick: () => openForm(r) }, el('div', { class: 'money', style: 'font-family:var(--serif);font-size:1.5rem;min-width:62px', text: r.time }), el('div', {}, el('strong', { text: r.title }), r.note ? el('div', { class: 'muted', text: r.note }) : null))));
  });
}
