import * as store from '../store.js';
import { planTiming, relDay, daysUntil, agendaSummary } from '../calc.js';
import { el, head, dialog, empty, skeleton, fmtDate, icon } from '../ui.js';

export const TYPES = {
  keluarga: { emoji: '👨‍👩‍👧', label: 'Pertemuan keluarga' },
  venue: { emoji: '🏛️', label: 'Cek venue' },
  tiket: { emoji: '✈️', label: 'Tiket & transport' },
  vendor: { emoji: '🤝', label: 'Ketemu vendor' },
  belanja: { emoji: '🛍️', label: 'Belanja' },
  dokumen: { emoji: '📄', label: 'Urus dokumen' },
  lain: { emoji: '✨', label: 'Lainnya' },
};
const STATUS = { todo: ['Belum', 'b-nego'], doing: ['Lagi diurus', 'b-gold'], done: ['Selesai', 'b-deal'] };
const NEXT = { todo: 'doing', doing: 'done', done: 'todo' };
const VENUE_Q = ['Kapasitas cukup', 'Harga cocok', 'Parkir luas', 'Ada ruang rias', 'Listrik & AC aman', 'Boleh vendor luar', 'Toilet bersih', 'Mudah dijangkau keluarga'];
const SUGGEST = [['keluarga', 'Pertemuan keluarga'], ['venue', 'Cek venue'], ['tiket', 'Beli tiket pesawat keluarga']];

export function emojiOf(p) { return (TYPES[p.type] || TYPES.lain).emoji; }

function openForm(p = {}) {
  dialog({
    title: p.id ? 'Ubah agenda' : 'Tambah agenda',
    values: { type: 'keluarga', status: 'todo', ...p },
    fields: [
      { key: 'title', label: 'Mau ngapain?', required: true, placeholder: 'mis. Pertemuan keluarga besar' },
      { key: 'type', label: 'Jenis', type: 'select', options: Object.entries(TYPES).map(([k, v]) => [k, `${v.emoji} ${v.label}`]) },
      { key: 'date', label: 'Tanggal', type: 'date' },
      { key: 'time', label: 'Jam', type: 'time' },
      { key: 'place', label: 'Tempat', placeholder: 'mis. Rumah Ibu / Gedung Serbaguna' },
      { key: 'status', label: 'Status', type: 'select', options: [['todo', 'Belum'], ['doing', 'Lagi diurus'], ['done', 'Selesai']] },
      { key: 'note', label: 'Catatan', type: 'textarea', placeholder: 'mis. tiket belum dibeli untuk keluarga Bandung' },
    ],
    onSubmit: (o) => store.save('plans', { ...p, ...o }),
    onDelete: p.id ? () => store.remove('plans', p.id) : null,
  });
}

function burst(node) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = node.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const bits = ['🎉', '✨', '🌸', '💖', '⭐'];
  for (let i = 0; i < 12; i++) {
    const s = el('span', { class: 'confetti', text: bits[i % bits.length] });
    s.style.left = cx + 'px'; s.style.top = cy + 'px';
    document.body.append(s);
    const a = (Math.PI * 2 * i) / 12 + Math.random() * 0.5, d = 50 + Math.random() * 50;
    requestAnimationFrame(() => { s.style.transform = `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d - 20}px) rotate(${Math.random() * 360}deg)`; s.style.opacity = '0'; });
    setTimeout(() => s.remove(), 1000);
  }
}

function message(pct, total) {
  if (!total) return 'Belum ada rencana. Yuk tulis satu 🌱';
  if (pct === 0) return 'Mulai dari satu hal kecil dulu ya 🌱';
  if (pct < 50) return 'Pelan-pelan tapi pasti 🌸';
  if (pct < 100) return 'Hampir sampai, semangat! ✨';
  return 'Semua beres! Waktunya istirahat 🎉';
}

export function mount(root) {
  const expanded = new Set();
  const heroTxt = el('div', { class: 'big', text: '0/0' });
  const heroMsg = el('div', { class: 'sub' });
  const fill = el('i');
  const hero = el('div', { class: 'hero' }, el('div', { class: 'lbl', text: 'Agenda kita' }), heroTxt, heroMsg, el('div', { class: 'bar' }, fill));
  const list = el('div', { style: 'margin-top:8px' });
  root.append(head('Agenda', 'Apa yang mau kita lakukan, kapan, dan sudah sampai mana', el('button', { class: 'btn', text: '+ Tambah', onclick: () => openForm(), disabled: !store.state.canWrite })), hero, list);
  let items = [], ok = false;

  const setStatus = (p, status, btn) => { if (status === 'done' && p.status !== 'done' && btn) burst(btn); return store.save('plans', { ...p, status }); };

  function card(p) {
    const open = expanded.has(p.id), timing = planTiming(p), [sLabel, sCls] = STATUS[p.status] || STATUS.todo;
    const emo = el('button', { class: 'emo' + (p.status === 'done' ? ' on' : ''), 'aria-label': p.status === 'done' ? 'Batalkan selesai' : 'Tandai selesai', disabled: !store.state.canWrite,
      onclick: (e) => { e.stopPropagation(); setStatus(p, p.status === 'done' ? 'todo' : 'done', emo); } }, p.status === 'done' ? '✓' : emojiOf(p));
    const d = p.date ? new Date(p.date + 'T00:00:00') : null;
    const dateTile = d ? el('div', { class: 'dtile' }, el('b', { text: String(d.getDate()) }), el('span', { text: d.toLocaleDateString('id-ID', { month: 'short' }) })) : null;
    const dayChip = p.date && p.status !== 'done' ? el('span', { class: 'badge ' + (timing === 'overdue' ? 'b-red' : timing === 'week' ? 'b-gold' : 'b-nego'), text: relDay(daysUntil(p.date)) }) : null;
    const chip = el('button', { class: 'badge chipbtn ' + sCls, text: sLabel, disabled: !store.state.canWrite, 'aria-label': 'Ganti status',
      onclick: (e) => { e.stopPropagation(); setStatus(p, NEXT[p.status] || 'doing', emo); } });
    const edit = el('button', { class: 'iconbtn', 'aria-label': 'Ubah agenda', title: 'Ubah / hapus', disabled: !store.state.canWrite,
      onclick: (e) => { e.stopPropagation(); openForm(p); } }, icon('edit'));
    const body = el('div', { class: 'plan-main' },
      el('div', { class: 'plan-title' + (p.status === 'done' ? ' done' : ''), text: p.title }),
      el('div', { class: 'plan-meta' }, p.time ? el('span', { class: 'muted', text: '🕒 ' + p.time }) : null, p.place ? el('span', { class: 'muted', text: '📍 ' + p.place }) : null),
      el('div', { class: 'plan-meta' }, chip, dayChip));
    const wrap = el('div', { class: `card plan tap acc-${p.status === 'done' ? 'done' : timing}` + (open ? ' open' : ''), onclick: () => { open ? expanded.delete(p.id) : expanded.add(p.id); draw(); } },
      el('div', { class: 'plan-row' }, emo, body, el('div', { class: 'plan-side' }, edit, dateTile)));
    if (open) wrap.append(details(p));
    return wrap;
  }

  function details(p) {
    const d = el('div', { class: 'plan-detail', onclick: (e) => e.stopPropagation() });
    if (p.note) d.append(el('p', { class: 'plan-note', text: p.note }));
    else if (p.type !== 'venue') d.append(el('p', { class: 'muted', text: 'Belum ada catatan. Ketuk ikon pensil untuk menambah.' }));
    if (p.type === 'venue') {
      const checks = new Set(p.checks || []);
      d.append(el('div', { class: 'cat', style: 'margin:6px 0', text: 'Cek venue: ketuk yang sudah aman' }),
        el('div', { class: 'chips' }, VENUE_Q.map((q) => el('button', { class: 'chipq' + (checks.has(q) ? ' on' : ''), text: (checks.has(q) ? '✓ ' : '') + q, disabled: !store.state.canWrite,
          onclick: () => { checks.has(q) ? checks.delete(q) : checks.add(q); store.save('plans', { ...p, checks: [...checks] }); } }))),
        el('div', { class: 'cat', style: 'margin:12px 0 4px', text: `Nilai venue ini · ${checks.size}/${VENUE_Q.length} aman` }),
        el('div', { class: 'hearts', role: 'group', 'aria-label': 'Nilai' }, [1, 2, 3, 4, 5].map((n) => el('button', { class: 'heart' + ((p.rating || 0) >= n ? ' on' : ''), text: (p.rating || 0) >= n ? '💖' : '🤍', 'aria-label': `${n} dari 5`, disabled: !store.state.canWrite,
          onclick: () => store.save('plans', { ...p, rating: p.rating === n ? 0 : n }) }))));
    }
    return d;
  }

  function draw() {
    const { total, done, pct } = agendaSummary(items);
    heroTxt.textContent = `${done} dari ${total} beres`;
    heroMsg.textContent = message(pct, total);
    fill.style.width = pct + '%';
    if (!ok) return list.replaceChildren(skeleton(3));
    if (!items.length) return list.replaceChildren(empty('📅', 'Belum ada agenda', 'Tulis hal-hal yang mau dilakukan. Yang tanggalnya dekat akan muncul di Beranda.',
      el('div', { class: 'chips', style: 'justify-content:center' }, SUGGEST.map(([type, t]) => el('button', { class: 'chipq', text: `${TYPES[type].emoji} ${t}`, disabled: !store.state.canWrite, onclick: () => openForm({ type, title: t }) })))));
    const byDate = (a, b) => String(a.date || '9999').localeCompare(String(b.date || '9999')) || String(a.time || '').localeCompare(String(b.time || ''));
    const g = (f) => items.filter((p) => f(planTiming(p))).sort(byDate);
    const sections = [['Minggu ini', g((t) => t === 'overdue' || t === 'week')], ['Nanti', g((t) => t === 'later')], ['Belum ada tanggal', g((t) => t === 'none')], ['Selesai', g((t) => t === 'done')]];
    list.replaceChildren(...sections.filter(([, a]) => a.length).flatMap(([title, a]) => [el('div', { class: 'cat', text: title }), el('div', { class: 'stack' }, a.map(card))]));
  }
  return store.watch(['plans'], (d, r) => { items = d.plans; ok = r; draw(); });
}
