import { createMockDb } from './mockdb.js';
import { createSupabaseDb } from './supabasedb.js';
import { SUPABASE_URL, SUPABASE_KEY, LOGIN_EMAIL } from './config.js';

let db = null;
export const state = { canWrite: true, mock: false };
const cols = {};
const settingsBox = { value: {}, ready: false, listeners: new Set(), unsub: null };

// Menyambung ke database. Hasil: 'ok' | 'login' (perlu masuk) | 'gagal'
let sb = null;
export async function init() {
  const params = new URLSearchParams(location.search);
  if (params.has('mock') || !window.supabase) { db = createMockDb(); state.mock = true; return 'ok'; }
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
  try {
    const { data } = await sb.auth.getSession();
    if (!data.session) return 'login';
  } catch { return 'gagal'; }
  db = createSupabaseDb(sb);
  return 'ok';
}

export async function login(pin) {
  const { error } = await sb.auth.signInWithPassword({ email: LOGIN_EMAIL, password: pin });
  if (error) return error.message;
  db = createSupabaseDb(sb);
  return null;
}

export async function logout() {
  await sb?.auth.signOut();
  location.reload();
}

export function subscribe(name, cb) {
  let c = cols[name];
  if (!c) {
    c = cols[name] = { items: [], ready: false, listeners: new Set() };
    c.unsub = db.collection(name).onSnapshot((snap) => {
      c.items = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
      c.ready = !snap.metadata.fromCache || c.items.length > 0;
      c.listeners.forEach((f) => f(c.items, c.ready));
    }, () => { c.ready = true; c.listeners.forEach((f) => f(c.items, true)); });
  }
  c.listeners.add(cb);
  cb(c.items, c.ready);
  return () => c.listeners.delete(cb);
}

export function subscribeSettings(cb) {
  const b = settingsBox;
  if (!b.unsub) {
    b.unsub = db.doc('settings/main').onSnapshot((snap) => {
      b.value = snap.exists ? { ...snap.data() } : {};
      b.ready = !snap.metadata.fromCache || snap.exists;
      b.listeners.forEach((f) => f(b.value, b.ready));
    }, () => { b.ready = true; b.listeners.forEach((f) => f(b.value, true)); });
  }
  b.listeners.add(cb);
  cb(b.value, b.ready);
  return () => b.listeners.delete(cb);
}

// Pantau beberapa koleksi sekaligus. cb({vendors:[...], settings:{...}}, semuaSiap)
export function watch(names, cb, { settings = false } = {}) {
  const keys = [...names, ...(settings ? ['settings'] : [])];
  const data = Object.fromEntries(keys.map((k) => [k, k === 'settings' ? {} : []]));
  const ready = {};
  const fire = () => cb(data, keys.every((k) => ready[k]));
  const unsubs = keys.map((k) => (k === 'settings' ? subscribeSettings : (f) => subscribe(k, f))(k === 'settings'
    ? (v, r) => { data.settings = v; ready.settings = r; fire(); }
    : (v, r) => { data[k] = v; ready[k] = r; fire(); }));
  return () => unsubs.forEach((u) => u());
}

const newId = (col) => db.collection(col).doc().id;

export async function save(col, item) {
  const id = item.id || newId(col);
  await db.doc(`${col}/${id}`).set({ ...item, id });
  return id;
}
export async function remove(col, id) { await db.doc(`${col}/${id}`).delete(); }

export async function saveSettings(patch) {
  const ref = db.doc('settings/main');
  if (settingsBox.ready && Object.keys(settingsBox.value).length) await ref.update(patch);
  else await ref.set({ ...settingsBox.value, ...patch });
}

// Potongan lagu disimpan sebagai dokumen kecil audio/<idLagu>-<nomor> di tabel yang sama.
export const audioStore = {
  put: (id, i, b64) => db.doc(`audio/${id}-${i}`).set({ d: b64 }),
  async get(id, i) { const s = await db.doc(`audio/${id}-${i}`).get(); return s.exists ? s.data().d : null; },
  async remove(id, n) { for (let i = 0; i < n; i++) { try { await db.doc(`audio/${id}-${i}`).delete(); } catch { /* lanjut */ } } },
};
