import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/calc.js';

test('rupiah formats', () => {
  assert.equal(c.rupiah(45000000), 'Rp45.000.000');
  assert.equal(c.rupiah(-1000), '-Rp1.000');
  assert.equal(c.rupiah(undefined), 'Rp0');
});
test('budgetUsed counts only deal vendors plus seserahan price*qty', () => {
  const v = [{status:'deal',price:45000000},{status:'nego',price:9000000},{status:'batal',price:5},{status:'deal'}];
  const s = [{price:650000,qty:2}];
  assert.equal(c.budgetUsed(v, s), 46300000);
});
test('remaining', () => {
  assert.equal(c.remaining(null, 5), null);
  assert.equal(c.remaining(0, 5), null);
  assert.equal(c.remaining(100, 30), 70);
  assert.equal(c.remaining(10, 30), -20);
});
test('monthlySaving', () => {
  const t = new Date(2026,11,17);
  assert.equal(c.monthlySaving(12000000, 0, '2027-06-17', t), 2000000);
  assert.equal(c.monthlySaving(12000000, 0, '2026-01-01', t), 12000000);
  assert.equal(c.monthlySaving(12000000, 13000000, '2027-06-17', t), 0);
  assert.equal(c.monthlySaving(0, 0, '', t), 0);
});
test('isOverdue', () => {
  const t = new Date(2026,11,17);
  assert.equal(c.isOverdue({}, t), false);
  assert.equal(c.isOverdue({dueDate:'2026-12-14', paidOff:true}, t), false);
  assert.equal(c.isOverdue({dueDate:'2026-12-14'}, t), true);
  assert.equal(c.isOverdue({dueDate:'2026-12-20'}, t), false);
});
test('daysUntil', () => {
  assert.equal(c.daysUntil('2026-12-20', new Date(2026,11,17)), 3);
  assert.equal(c.daysUntil('2026-12-14', new Date(2026,11,17)), -3);
});
test('rsvpSummary sums count', () => {
  const g = [{count:2,rsvp:'ya'},{count:3,rsvp:'tidak'},{count:1,rsvp:'belum'},{rsvp:'ya'}];
  assert.deepEqual(c.rsvpSummary(g), {total:7, yes:3, no:3, pending:1});
});

test('savingsBalance: setoran menambah, penarikan mengurangi, data lama dianggap setoran', () => {
  const items = [{ amount: 28000000 }, { amount: 5000000, type: 'in' }, { amount: 3000000, type: 'out', note: 'DP katering' }, { type: 'out' }];
  assert.equal(c.savingsBalance(items), 30000000);
  assert.equal(c.savingsBalance([]), 0);
  assert.equal(c.savingsBalance([{ amount: 100, type: 'out' }]), -100);
});

test('planTiming: selesai, tanpa tanggal, terlewat, minggu ini, nanti', () => {
  const t = new Date(2026, 11, 17);
  assert.equal(c.planTiming({ status: 'done', date: '2026-12-01' }, t), 'done');
  assert.equal(c.planTiming({ status: 'todo' }, t), 'none');
  assert.equal(c.planTiming({ status: 'todo', date: '2026-12-16' }, t), 'overdue');
  assert.equal(c.planTiming({ status: 'doing', date: '2026-12-17' }, t), 'week');
  assert.equal(c.planTiming({ status: 'todo', date: '2026-12-24' }, t), 'week');
  assert.equal(c.planTiming({ status: 'todo', date: '2026-12-25' }, t), 'later');
  assert.equal(c.planTiming({ date: '2026-12-18' }, t), 'week');
});
test('relDay', () => {
  assert.equal(c.relDay(-3), 'terlewat 3 hari');
  assert.equal(c.relDay(0), 'hari ini');
  assert.equal(c.relDay(1), 'besok');
  assert.equal(c.relDay(5), '5 hari lagi');
});
test('agendaSummary', () => {
  assert.deepEqual(c.agendaSummary([]), { total: 0, done: 0, pct: 0 });
  assert.deepEqual(c.agendaSummary([{ status: 'done' }, { status: 'todo' }, { status: 'doing' }, { status: 'done' }]), { total: 4, done: 2, pct: 50 });
});

import { togetherDay, buildTimeline } from '../js/calc.js';
test('togetherDay: hari pertama = 1, masa depan = null', () => {
  const t = new Date(2026, 4, 10);
  assert.equal(togetherDay('2026-05-10', t), 1);
  assert.equal(togetherDay('2026-05-09', t), 2);
  assert.equal(togetherDay('2025-05-10', t), 366);
  assert.equal(togetherDay('2026-05-11', t), null);
  assert.equal(togetherDay('', t), null);
});
test('buildTimeline: urut tanggal, penanda mulai, node Hari H di akhir', () => {
  const t = new Date(2026, 4, 10);
  const ms = [{ id: 'b', date: '2026-02-14', title: 'Lamaran' }, { id: 'a', date: '2024-03-12', title: 'Ketemu' }, { id: 'c', date: '2024-08-02', title: 'Jadian', start: true }, { id: 'd', title: 'Tanpa tanggal' }];
  const r = buildTimeline(ms, '2027-07-10', t);
  assert.deepEqual(r.nodes.map((n) => n.id || n.kind), ['a', 'c', 'b', 'd', 'wedding']);
  assert.equal(r.startDate, '2024-08-02');
  assert.equal(r.day, togetherDay('2024-08-02', t));
  assert.equal(r.nodes.at(-1).days, 426);
});
test('buildTimeline: tanpa penanda mulai pakai tanggal paling awal; tanpa tanggal nikah tidak ada node Hari H', () => {
  const r = buildTimeline([{ id: 'a', date: '2024-03-12', title: 'x' }], '', new Date(2026, 4, 10));
  assert.equal(r.startDate, '2024-03-12');
  assert.deepEqual(r.nodes.map((n) => n.id), ['a']);
  assert.equal(buildTimeline([], '', new Date()).day, null);
});
