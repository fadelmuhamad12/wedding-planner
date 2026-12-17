import * as store from '../store.js';
import * as kisah from './kisah.js';

// Halaman penuh Our story: semua momen, dikelompokkan per tahun.
export function mount(root) {
  const view = kisah.mount(root, { full: true });
  return store.watch(['moments'], (d, ok) => view.update(d, ok), { settings: true });
}
