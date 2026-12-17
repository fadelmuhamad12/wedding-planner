import { el, head } from '../ui.js';
const ITEMS = [['seserahan', '🎁', 'Mahar & Seserahan', 'Daftar dan total harga'], ['tabungan', '💰', 'Tabungan', 'Target dan setoran'], ['checklist', '✅', 'Checklist', 'Tugas per fase'], ['tamu', '💌', 'Tamu & RSVP', 'Daftar undangan'], ['rundown', '⏰', 'Rundown Hari H', 'Urutan acara'], ['story', '💗', 'Our story', 'Semua momen kita'], ['pengaturan', '⚙️', 'Pengaturan', 'Nama, tanggal, target dana']];
export function mount(root) {
  root.append(head('Lainnya'), el('div', { class: 'menu' }, ITEMS.map(([id, em, t, s]) => el('a', { class: 'card tap', href: '#' + id }, el('div', { class: 'ic', text: em }), el('div', {}, el('strong', { text: t }), el('div', { class: 'muted', text: s }))))));
  return () => {};
}
