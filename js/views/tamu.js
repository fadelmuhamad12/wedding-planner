import * as store from '../store.js';
import { rsvpSummary } from '../calc.js';
import { el, head, dialog, empty, skeleton } from '../ui.js';

const RSVP = [['belum', 'Belum'], ['ya', 'Hadir'], ['tidak', 'Tidak hadir']];
function openForm(g = {}, names) {
  dialog({ title: g.id ? 'Ubah tamu' : 'Tambah tamu', values: { count: 1, side: 'A', rsvp: 'belum', ...g },
    fields: [{ key: 'name', label: 'Nama tamu', required: true }, { key: 'count', label: 'Jumlah orang', type: 'number' }, { key: 'side', label: 'Pihak', type: 'select', options: [['A', 'Pihak ' + names[0]], ['B', 'Pihak ' + names[1]]] }, { key: 'rsvp', label: 'RSVP', type: 'select', options: RSVP }],
    onSubmit: (o) => store.save('guests', { ...g, ...o, count: o.count || 1 }), onDelete: g.id ? () => store.remove('guests', g.id) : null });
}
export function mount(root) {
  let names = ['A', 'B'], filter = 'all', items = [], ok = false;
  const stats = el('div', { class: 'grid2' }), pills = el('div', { class: 'pills' }), list = el('div', { class: 'stack' });
  root.append(head('Tamu & RSVP', null, el('button', { class: 'btn', text: '+ Tambah', onclick: () => openForm({}, names), disabled: !store.state.canWrite })), stats, el('div', { style: 'height:14px' }), pills, list);
  function draw() {
    const r = rsvpSummary(items);
    stats.replaceChildren(...[['Total undangan', r.total], ['Hadir', r.yes], ['Belum jawab', r.pending], ['Tidak hadir', r.no]].map(([l, n]) => el('div', { class: 'card' }, el('div', { class: 'muted', text: l }), el('div', { class: 'money', style: 'font-size:1.6rem', text: String(n) }))));
    pills.replaceChildren(...[['all', 'Semua'], ...RSVP, ['A', names[0]], ['B', names[1]]].map(([k, l]) => el('button', { class: 'pill' + (filter === k ? ' on' : ''), text: l, onclick: () => { filter = k; draw(); } })));
    if (!ok) return list.replaceChildren(skeleton(3));
    if (!items.length) return list.replaceChildren(empty('💌', 'Belum ada tamu', 'Tambahkan tamu dan catat siapa yang sudah konfirmasi.'));
    const shown = items.filter((g) => filter === 'all' || g.rsvp === filter || g.side === filter).sort((a, b) => String(a.name).localeCompare(String(b.name)));
    list.replaceChildren(...shown.map((g) => el('div', { class: 'card tap row', onclick: () => openForm(g, names) }, el('div', {}, el('strong', { text: g.name }), el('div', { class: 'muted', text: `${g.count || 1} orang · ${names[g.side === 'B' ? 1 : 0]}` })), el('span', { class: 'badge ' + (g.rsvp === 'ya' ? 'b-deal' : g.rsvp === 'tidak' ? 'b-batal' : 'b-nego'), text: (RSVP.find(([k]) => k === g.rsvp) || RSVP[0])[1] }))));
  }
  return store.watch(['guests'], (d, r) => { items = d.guests; ok = r; names = [d.settings.coupleA || 'Pihak A', d.settings.coupleB || 'Pihak B']; draw(); }, { settings: true });
}
