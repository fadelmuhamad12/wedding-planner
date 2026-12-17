import * as store from '../store.js';
import { rupiah, budgetUsed, remaining } from '../calc.js';
import { el, head, countUp, skeleton } from '../ui.js';
import { CATEGORIES } from './vendor.js';

export function mount(root) {
  const lbl = el('div', { class: 'lbl', text: 'Sisa dana' });
  const big = el('div', { class: 'big', text: 'Rp0' });
  const sub = el('div', { class: 'sub' });
  const fill = el('i');
  const hero = el('div', { class: 'hero' }, lbl, big, sub, el('div', { class: 'bar' }, fill));
  const detail = el('div', { class: 'stack', style: 'margin-top:16px' });
  root.append(head('Budget', 'Dihitung otomatis dari Vendor (Deal) dan Seserahan'), hero, detail);
  return store.watch(['vendors', 'seserahan'], (d, ok) => {
    if (!ok) { detail.replaceChildren(skeleton(2)); return; }
    const used = budgetUsed(d.vendors, d.seserahan);
    const target = d.settings.targetFund;
    const rest = remaining(target, used);
    hero.classList.toggle('neg', rest != null && rest < 0);
    if (rest == null) {
      lbl.textContent = 'Total terpakai'; countUp(big, used);
      sub.textContent = 'Atur target dana dulu di Pengaturan untuk melihat sisa dana';
      fill.style.width = '0%';
    } else {
      lbl.textContent = rest < 0 ? 'Budget melebihi target' : 'Sisa dana'; countUp(big, rest);
      sub.textContent = `Terpakai ${rupiah(used)} dari ${rupiah(target)}`;
      fill.style.width = Math.min(100, (used / target) * 100) + '%';
    }
    const deals = d.vendors.filter((v) => v.status === 'deal');
    const rows = CATEGORIES.map((c) => [c, deals.filter((v) => (v.category || 'Lainnya') === c).reduce((a, v) => a + (+v.price || 0), 0)]).filter(([, s]) => s > 0);
    const ses = d.seserahan.reduce((a, s) => a + (+s.price || 0) * (+s.qty || 1), 0);
    if (ses > 0) rows.push(['Mahar & Seserahan', ses]);
    const max = Math.max(1, ...rows.map(([, s]) => s));
    const nego = d.vendors.filter((v) => v.status === 'nego').length;
    detail.replaceChildren(...[
      rows.length ? el('div', { class: 'card stack' }, el('h3', { text: 'Rincian terpakai' }), ...rows.map(([c, s]) => el('div', {}, el('div', { class: 'row' }, el('span', { text: c }), el('span', { class: 'money', text: rupiah(s) })), el('div', { class: 'bar light' }, el('i', { style: `width:${(s / max) * 100}%` }))))) : el('div', { class: 'card muted', text: 'Belum ada pengeluaran. Ubah status vendor ke Deal atau tambah seserahan.' }),
      nego ? el('div', { class: 'alert warn', text: `${nego} vendor masih Nego dan belum ikut dihitung.` }) : null].filter(Boolean));
  }, { settings: true });
}
