// Database tiruan di memori. Hanya dipakai saat dibuka di luar Claude (uji lokal).
export function createMockDb() {
  const data = new Map();
  const subs = new Set();
  const notify = () => subs.forEach((f) => f());
  const colOf = (p) => p.split('/').slice(0, -1).join('/');
  const snapDoc = (path) => {
    const v = data.get(path);
    return { id: path.split('/').pop(), exists: v !== undefined, data: () => v, metadata: { fromCache: false } };
  };
  const doc = (path) => ({
    id: path.split('/').pop(), path,
    async get() { return snapDoc(path); },
    async set(d) { data.set(path, structuredClone(d)); notify(); },
    async update(d) { if (!data.has(path)) throw { code: 'invalid_argument' }; data.set(path, { ...data.get(path), ...d }); notify(); },
    async delete() { data.delete(path); notify(); },
    onSnapshot(next) { const f = () => next(snapDoc(path)); subs.add(f); setTimeout(f, 0); return () => subs.delete(f); },
  });
  const collection = (name) => ({
    path: name,
    doc: (id) => doc(name + '/' + (id || Math.random().toString(36).slice(2, 10))),
    onSnapshot(next) {
      const f = () => {
        const docs = [...data.keys()].filter((k) => colOf(k) === name).sort().map(snapDoc);
        next({ docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } });
      };
      subs.add(f); setTimeout(f, 0); return () => subs.delete(f);
    },
  });
  return { doc, collection };
}
