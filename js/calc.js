// Fungsi murni: hitungan budget, tabungan, tanggal, RSVP.
const num = (x) => (Number.isFinite(+x) ? +x : 0);

export function rupiah(n) {
  const v = Math.round(num(n));
  const s = Math.abs(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (v < 0 ? '-Rp' : 'Rp') + s;
}

export function budgetUsed(vendors = [], seserahan = []) {
  const v = vendors.filter((x) => x.status === 'deal').reduce((a, x) => a + num(x.price), 0);
  const s = seserahan.reduce((a, x) => a + num(x.price) * num(x.qty ?? 1), 0);
  return v + s;
}

export function remaining(target, used) {
  const t = num(target);
  return t > 0 ? t - num(used) : null;
}

const dayNum = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const parse = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };

export function daysUntil(date, today = new Date()) {
  return dayNum(parse(date)) - dayNum(today);
}

export function monthsLeft(date, today = new Date()) {
  if (!date) return 1;
  const t = parse(date);
  const m = (t.getFullYear() - today.getFullYear()) * 12 + (t.getMonth() - today.getMonth()) + (t.getDate() > today.getDate() ? 1 : 0);
  return Math.max(1, m);
}

export function monthlySaving(target, saved, targetDate, today = new Date()) {
  const need = Math.max(0, num(target) - num(saved));
  if (!need) return 0;
  return Math.ceil(need / monthsLeft(targetDate, today) / 1000) * 1000;
}

export function isOverdue(v, today = new Date()) {
  return !!v.dueDate && !v.paidOff && daysUntil(v.dueDate, today) < 0;
}

export function rsvpSummary(guests = []) {
  const r = { total: 0, yes: 0, no: 0, pending: 0 };
  for (const g of guests) {
    const n = num(g.count ?? 1);
    r.total += n;
    if (g.rsvp === 'ya') r.yes += n; else if (g.rsvp === 'tidak') r.no += n; else r.pending += n;
  }
  return r;
}

// Saldo tabungan: type "out" (penarikan) mengurangi; selain itu (termasuk data lama tanpa type) menambah.
export function savingsBalance(items = []) {
  return items.reduce((a, x) => a + (x.type === 'out' ? -num(x.amount) : num(x.amount)), 0);
}

// Agenda: status "todo" | "doing" | "done"; tanggal opsional (YYYY-MM-DD).
export function planTiming(p, today = new Date()) {
  if (p.status === 'done') return 'done';
  if (!p.date) return 'none';
  const d = daysUntil(p.date, today);
  return d < 0 ? 'overdue' : d <= 7 ? 'week' : 'later';
}

export function relDay(n) {
  if (n < 0) return `terlewat ${-n} hari`;
  if (n === 0) return 'hari ini';
  if (n === 1) return 'besok';
  return `${n} hari lagi`;
}

export function agendaSummary(plans = []) {
  const total = plans.length, done = plans.filter((p) => p.status === 'done').length;
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 };
}

// Hari ke-N bersama: hari pertama dihitung 1. Tanggal kosong atau di masa depan: null.
export function togetherDay(start, today = new Date()) {
  if (!start) return null;
  const n = -daysUntil(start, today) + 1;
  return n >= 1 ? n : null;
}

// Susunan timeline Kisah Kita: momen berurutan tanggal (tanpa tanggal di belakang), lalu node Hari H bila tanggal nikah ada.
export function buildTimeline(moments, weddingDate, today = new Date()) {
  const dated = moments.filter((m) => m.date).sort((a, b) => a.date.localeCompare(b.date));
  const undated = moments.filter((m) => !m.date);
  const start = dated.find((m) => m.start) || dated[0] || null;
  const nodes = [...dated, ...undated];
  if (weddingDate) nodes.push({ kind: 'wedding', date: weddingDate, title: 'Hari H', days: daysUntil(weddingDate, today) });
  return { nodes, startDate: start ? start.date : null, day: start ? togetherDay(start.date, today) : null };
}
