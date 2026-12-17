import test from 'node:test';
import assert from 'node:assert/strict';

// Klien Supabase tiruan: tabel records di memori + saluran realtime yang bisa dipicu manual.
function fakeSb() {
  const rows = new Map(); let handler = null; const calls = [];
  const key = (c, i) => `${c}/${i}`;
  const sb = {
    calls,
    from() {
      return {
        select() {
          const f = {};
          const q = {
            eq(k, v) { f[k] = v; return q; },
            maybeSingle() { const r = [...rows.values()].find((x) => x.col === f.col && x.id === f.id); return Promise.resolve({ data: r ? { data: r.data } : null, error: null }); },
            then(res) { return Promise.resolve({ data: [...rows.values()].filter((r) => r.col === f.col).map(({ id, data }) => ({ id, data })), error: null }).then(res); },
          };
          return q;
        },
        upsert(r) { calls.push(['upsert', r.col, r.id]); rows.set(key(r.col, r.id), r); return Promise.resolve({ error: null }); },
        delete() { return { eq(_, col) { return { eq(__, id) { calls.push(['delete', col, id]); rows.delete(key(col, id)); return Promise.resolve({ error: null }); } }; } }; },
      };
    },
    channel() { const ch = { on(_, __, cb) { handler = cb; return ch; }, subscribe(cb) { setTimeout(() => cb('SUBSCRIBED'), 0); return ch; } }; return ch; },
    push(p) { handler(p); },
  };
  return sb;
}
globalThis.document = { hidden: false, addEventListener() {} };
globalThis.addEventListener = () => {};
const { createSupabaseDb } = await import('../js/supabasedb.js');
const tick = () => new Promise((r) => setTimeout(r, 10));

test('set lalu snapshot koleksi menampilkan item, id ikut', async () => {
  const sb = fakeSb(); const db = createSupabaseDb(sb);
  const ref = db.collection('vendors').doc();
  await ref.set({ id: ref.id, name: 'Katering' });
  let last; db.collection('vendors').onSnapshot((s) => { last = s; }); await tick();
  assert.equal(last.size, 1); assert.equal(last.docs[0].data().name, 'Katering'); assert.equal(last.docs[0].id, ref.id);
});
test('perubahan realtime dari HP lain masuk dan hapus juga', async () => {
  const sb = fakeSb(); const db = createSupabaseDb(sb); let last;
  db.collection('guests').onSnapshot((s) => { last = s; }); await tick();
  sb.push({ eventType: 'INSERT', new: { col: 'guests', id: 'g1', data: { name: 'Budi' } } });
  assert.equal(last.size, 1);
  sb.push({ eventType: 'UPDATE', new: { col: 'guests', id: 'g1', data: { name: 'Budi 2' } } });
  assert.equal(last.docs[0].data().name, 'Budi 2');
  sb.push({ eventType: 'DELETE', old: { col: 'guests', id: 'g1' } });
  assert.equal(last.size, 0);
});
test('perubahan koleksi lain tidak mengganggu', async () => {
  const sb = fakeSb(); const db = createSupabaseDb(sb); let n = 0;
  db.collection('tasks').onSnapshot(() => n++); await tick(); const before = n;
  sb.push({ eventType: 'INSERT', new: { col: 'vendors', id: 'v', data: {} } });
  assert.equal(n, before);
});
test('settings/main: update menggabung, dan menolak bila belum ada', async () => {
  const sb = fakeSb(); const db = createSupabaseDb(sb);
  await assert.rejects(() => db.doc('settings/main').update({ a: 1 }), { code: 'invalid_argument' });
  await db.doc('settings/main').set({ coupleA: 'Fadel' });
  await db.doc('settings/main').update({ targetFund: 100 });
  const s = await db.doc('settings/main').get();
  assert.deepEqual(s.data(), { coupleA: 'Fadel', targetFund: 100 });
});
test('delete menghapus dan menyegarkan langganan', async () => {
  const sb = fakeSb(); const db = createSupabaseDb(sb); let last;
  await db.doc('seserahan/s1').set({ name: 'Mukena' });
  db.collection('seserahan').onSnapshot((s) => { last = s; }); await tick();
  assert.equal(last.size, 1);
  await db.doc('seserahan/s1').delete();
  assert.equal(last.size, 0);
});
