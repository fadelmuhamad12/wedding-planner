// Penghubung ke Supabase dengan bentuk yang sama seperti db sebelumnya:
// db.collection(nama).onSnapshot(cb), db.doc("koleksi/id").set/update/delete/onSnapshot.
// Semua data ada di satu tabel: records(col, id, data jsonb).
export function createSupabaseDb(sb) {
  const subs = {}; // col -> {rows: Map(id -> data), listeners:Set, loaded:bool}
  let channel = null;

  const snapOf = (id, data) => ({ id, exists: data !== undefined, data: () => data, metadata: { fromCache: false } });
  const emit = (c) => {
    if (!c.loaded) return;
    const docs = [...c.rows.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, d]) => snapOf(id, d));
    const snap = { docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } };
    c.listeners.forEach((l) => l.next(snap));
  };

  async function load(name) {
    const c = subs[name];
    const { data, error } = await sb.from('records').select('id,data').eq('col', name);
    if (error) { c.listeners.forEach((l) => l.error?.({ code: 'unavailable', message: error.message })); return; }
    c.rows = new Map(data.map((r) => [r.id, r.data]));
    c.loaded = true;
    emit(c);
  }

  function ensureChannel() {
    if (channel) return;
    channel = sb.channel('records-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, (p) => {
        const row = p.eventType === 'DELETE' ? p.old : p.new;
        const c = subs[row?.col];
        if (!c || !c.loaded) return;
        if (p.eventType === 'DELETE') c.rows.delete(row.id); else c.rows.set(row.id, row.data);
        emit(c);
      })
      .subscribe((status) => { if (status === 'SUBSCRIBED') Object.keys(subs).forEach(load); });
    // HP yang kembali dibuka: ambil ulang supaya tidak ketinggalan perubahan.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) Object.keys(subs).forEach(load); });
    addEventListener('online', () => Object.keys(subs).forEach(load));
  }

  function listen(name, next, error) {
    let c = subs[name];
    if (!c) { c = subs[name] = { rows: new Map(), listeners: new Set(), loaded: false }; ensureChannel(); load(name); }
    const l = { next, error };
    c.listeners.add(l);
    if (c.loaded) emit(c);
    return () => c.listeners.delete(l);
  }

  const split = (path) => { const i = path.indexOf('/'); return [path.slice(0, i), path.slice(i + 1)]; };
  const fail = (error) => { throw { code: 'unavailable', message: error.message }; };

  function doc(path) {
    const [col, id] = split(path);
    return {
      id, path,
      async get() { const { data } = await sb.from('records').select('data').eq('col', col).eq('id', id).maybeSingle(); return snapOf(id, data?.data); },
      async set(d) {
        const { error } = await sb.from('records').upsert({ col, id, data: d, updated_at: new Date().toISOString() });
        if (error) fail(error);
        const c = subs[col]; if (c?.loaded) { c.rows.set(id, d); emit(c); }
      },
      async update(patch) {
        const cur = (await this.get()).data();
        if (cur === undefined) throw { code: 'invalid_argument', message: 'dokumen belum ada' };
        await this.set({ ...cur, ...patch });
      },
      async delete() {
        const { error } = await sb.from('records').delete().eq('col', col).eq('id', id);
        if (error) fail(error);
        const c = subs[col]; if (c?.loaded) { c.rows.delete(id); emit(c); }
      },
      onSnapshot(next, error) {
        return listen(col, (snap) => { const d = snap.docs.find((x) => x.id === id); next(snapOf(id, d?.data())); }, error);
      },
    };
  }

  const collection = (name) => ({
    path: name,
    doc: (id) => doc(`${name}/${id || (crypto.randomUUID ? crypto.randomUUID().slice(0, 12) : Math.random().toString(36).slice(2, 14))}`),
    onSnapshot: (next, error) => listen(name, next, error),
  });

  return { doc, collection };
}
