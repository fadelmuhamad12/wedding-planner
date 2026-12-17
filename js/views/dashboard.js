import * as store from '../store.js';
import { rupiah, budgetUsed, remaining, isOverdue, daysUntil, planTiming, relDay } from '../calc.js';
import { el, countUp, skeleton } from '../ui.js';
import { dueText } from './vendor.js';
import { emojiOf } from './agenda.js';
import * as theme from '../theme.js';
import * as kisah from './kisah.js';

export function mount(root) {
  const body = el('div', { class: 'stack' });
  const title = el('h1', { text: 'Halo!' });
  const sub = el('p', { class: 'muted', style: 'margin-top:4px' });
  const big = el('div', { class: 'big', text: 'Rp0' });
  const hsub = el('div', { class: 'sub' });
  const days = el('div', { class: 'lbl' });
  const hero = el('div', { class: 'hero' }, days, big, hsub);
  const focus = el('div', { class: 'stack' });
  const themeBtn = el('button', { class: 'themebtn', 'aria-label': 'Ganti tema terang atau gelap', onclick: () => { theme.setTheme(theme.isDark() ? 'light' : 'dark'); themeBtn.textContent = theme.isDark() ? '☀️' : '🌙'; } }, theme.isDark() ? '☀️' : '🌙');
  const av = el('img', { class: 'avatar', alt: 'Foto kita', style: 'display:none' });
  root.append(el('div', { class: 'head', style: 'flex-wrap:nowrap;align-items:center' }, el('a', { class: 'row', href: '#pengaturan', style: 'justify-content:flex-start;gap:14px;text-decoration:none;color:inherit' }, av, el('div', {}, title, sub)), themeBtn), body);
  body.append(hero, el('h2', { text: 'Fokus minggu ini' }), focus, el('div', { class: 'grid2' },
    el('a', { class: 'card tap', href: '#vendor', style: 'text-decoration:none;color:inherit' }, el('strong', { text: 'Vendor' }), el('div', { class: 'muted', text: 'Catat & nego' })),
    el('a', { class: 'card tap', href: '#tabungan', style: 'text-decoration:none;color:inherit' }, el('strong', { text: 'Tabungan' }), el('div', { class: 'muted', text: 'Setoran bulan ini' }))));
  const kisahBox = el('div', { style: 'margin-top:8px' });
  body.append(kisahBox);
  const tlView = kisah.mount(kisahBox);
  return store.watch(['vendors', 'seserahan', 'tasks', 'plans', 'media', 'moments'], (d, ok) => {
    tlView.update(d, ok);
    const s = d.settings, now = new Date();
    const photo = d.media.find((m) => m.id === 'couple')?.photo;
    av.style.display = photo ? '' : 'none';
    if (photo) { av.src = photo; try { localStorage.setItem('wp_photo', photo); } catch {} }
    title.textContent = s.coupleA && s.coupleB ? `${s.coupleA} & ${s.coupleB}` : 'Rencana nikah kita';
    sub.textContent = s.weddingDate ? '' : 'Isi tanggal nikah di Pengaturan';
    if (s.weddingDate) {
      const n = daysUntil(s.weddingDate, now);
      days.textContent = n > 0 ? `${n} hari menuju Hari H` : n === 0 ? 'Hari H adalah hari ini 🎉' : 'Hari H sudah lewat';
    } else days.textContent = 'Sisa dana';
    const used = budgetUsed(d.vendors, d.seserahan), rest = remaining(s.targetFund, used);
    if (rest == null) { countUp(big, used); hsub.textContent = 'Total terpakai · atur target dana di Pengaturan'; }
    else { countUp(big, rest); hsub.textContent = `Sisa dana · terpakai ${rupiah(used)}`; }
    hero.classList.toggle('neg', rest != null && rest < 0);
    if (!ok) return focus.replaceChildren(skeleton(2));
    const items = [];
    const plans = d.plans.filter((p) => ['overdue', 'week'].includes(planTiming(p, now))).sort((a, b) => a.date.localeCompare(b.date) || String(a.time || '').localeCompare(String(b.time || '')));
    for (const p of plans) {
      const n = daysUntil(p.date, now);
      items.push(el('a', { class: 'alert' + (n < 0 ? '' : ' warn'), href: '#agenda', style: 'display:block;text-decoration:none' }, `${emojiOf(p)} ${p.title} · ${relDay(n)}${p.time ? ' · ' + p.time : ''}`));
    }
    for (const v of d.vendors.filter((v) => isOverdue(v, now)).sort((a, b) => a.dueDate.localeCompare(b.dueDate)))
      items.push(el('div', { class: 'alert' }, `${v.name}: ${dueText(v, now)}`));
    for (const v of d.vendors.filter((v) => v.dueDate && !v.paidOff && !isOverdue(v, now) && daysUntil(v.dueDate, now) <= 7 && v.status !== 'batal'))
      items.push(el('div', { class: 'alert warn' }, `${v.name}: ${dueText(v, now)}`));
    for (const t of d.tasks.filter((t) => !t.done && t.due && daysUntil(t.due, now) <= 7).sort((a, b) => a.due.localeCompare(b.due))) {
      const n = daysUntil(t.due, now);
      items.push(el('div', { class: 'alert' + (n < 0 ? '' : ' warn') }, `Tugas: ${t.title} (${n < 0 ? 'terlewat' : n === 0 ? 'hari ini' : n + ' hari lagi'})`));
    }
    focus.replaceChildren(...(items.length ? items : [el('div', { class: 'alert ok', text: 'Aman, tidak ada yang mendesak minggu ini.' })]));
  }, { settings: true });
}
