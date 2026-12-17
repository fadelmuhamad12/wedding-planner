import { el, toast } from './ui.js';

// Lagu disimpan di HP ini saja (IndexedDB), tidak diunggah ke mana pun.
export const MAX_AUDIO = 25 * 1024 * 1024;
const audio = new Audio();
audio.loop = true; audio.preload = 'auto';
let song = null, btn = null, started = false, url = null;
const listeners = new Set();
const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

const idb = () => new Promise((ok, no) => {
  const r = indexedDB.open('wp-media', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const tx = async (mode, fn) => { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('files', mode); const q = fn(t.objectStore('files')); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); }); };

export const getVolume = () => { const v = parseFloat(LS('wp_vol')); return Number.isFinite(v) ? v : 0.6; };
export function setVolume(v) { LS('wp_vol', String(v)); audio.volume = v; }
export const isPlaying = () => !audio.paused;
export const songName = () => song?.name || null;
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
const notify = () => { render(); listeners.forEach((f) => f()); };

function render() {
  if (!btn) return;
  btn.classList.toggle('hidden', !song);
  btn.classList.toggle('playing', !audio.paused);
  btn.textContent = audio.paused ? '🎵' : '🎶';
  btn.setAttribute('aria-label', audio.paused ? 'Putar musik' : 'Hentikan musik');
  btn.title = song?.name || '';
}

function use(rec) {
  if (url) URL.revokeObjectURL(url);
  song = rec ? { name: rec.name } : null;
  if (!rec) { audio.pause(); audio.removeAttribute('src'); url = null; return; }
  url = URL.createObjectURL(rec.blob); audio.src = url; audio.volume = getVolume();
}

export async function setSong(file) {
  if (file.size > MAX_AUDIO) throw { userMessage: 'Maksimal 25 MB' };
  const rec = { name: file.name.replace(/\.[^.]+$/, ''), blob: file };
  await tx('readwrite', (s) => s.put(rec, 'song'));
  use(rec); notify();
}
export async function clearSong() { await tx('readwrite', (s) => s.delete('song')); LS('wp_music', '0'); use(null); notify(); }

export async function toggle() {
  if (!song) return;
  if (audio.paused) {
    LS('wp_music', '1');
    try { await audio.play(); } catch { toast('Ketuk sekali lagi untuk memutar'); }
  } else { LS('wp_music', '0'); audio.pause(); }
  notify();
}

export async function init() {
  if (started) return; started = true;
  btn = el('button', { class: 'music-btn hidden', onclick: toggle }, '🎵');
  document.body.append(btn);
  audio.addEventListener('play', notify); audio.addEventListener('pause', notify);
  // Peramban iPhone hanya boleh memutar setelah disentuh: lanjutkan di sentuhan pertama bila tadi dinyalakan.
  addEventListener('pointerdown', () => { if (song && LS('wp_music') === '1' && audio.paused) audio.play().catch(() => {}); }, { once: true, capture: true });
  try { const rec = await tx('readonly', (s) => s.get('song')); if (rec) use(rec); } catch { /* penyimpanan tidak tersedia: tanpa musik */ }
  notify();
}
