import * as store from './store.js';
import { el, toast } from './ui.js';
import { CHUNK, MAX_AUDIO, chunkCount, chunkB64, assemble } from './media.js';

export { MAX_AUDIO };
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YQAAAAA=';
const audio = new Audio();
audio.loop = true; audio.preload = 'auto';
let song = null, meta = null, btn = null, started = false, url = null, unlocked = false;
const listeners = new Set();
const LS = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };

// Bawaan: musik menyala. Hanya mati bila Anda mematikannya sendiri lewat tombol.
const wantOn = () => LS('wp_music') !== '0';

const idb = () => new Promise((ok, no) => {
  const r = indexedDB.open('wp-media', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('files');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const tx = async (mode, fn) => { const d = await idb(); return new Promise((ok, no) => { const t = d.transaction('files', mode); const q = fn(t.objectStore('files')); t.oncomplete = () => ok(q?.result); t.onerror = () => no(t.error); }); };

export const getVolume = () => { const v = parseFloat(LS('wp_vol')); return Number.isFinite(v) ? v : 0.6; };
export function setVolume(v) { LS('wp_vol', String(v)); audio.volume = v; }
export const isPlaying = () => !audio.paused && !!song;
export const songName = () => song?.name || null;
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
const notify = () => { render(); listeners.forEach((f) => f()); };

function render() {
  if (!btn) return;
  const on = isPlaying();
  btn.classList.toggle('hidden', !song);
  btn.classList.toggle('playing', on);
  btn.textContent = on ? '🎶' : '🎵';
  btn.setAttribute('aria-label', on ? 'Matikan musik' : 'Nyalakan musik');
  btn.title = song?.name || '';
}

function hearts(from) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !from) return;
  const r = from.getBoundingClientRect();
  for (let i = 0; i < 5; i++) {
    const h = el('span', { class: 'confetti', text: ['💗', '💕', '🤍', '💖'][i % 4] });
    h.style.left = r.left + r.width / 2 + 'px'; h.style.top = r.top + 'px'; document.body.append(h);
    requestAnimationFrame(() => { h.style.transform = `translate(${(i - 2) * 18}px, -${60 + i * 14}px)`; h.style.opacity = '0'; });
    setTimeout(() => h.remove(), 1000);
  }
}

function tryPlay() {
  if (!song || !wantOn() || !audio.paused) return;
  audio.play().catch(() => { /* belum disentuh: coba lagi di sentuhan berikutnya */ });
}

function use(rec) {
  if (url) { URL.revokeObjectURL(url); url = null; }
  if (!rec) { song = null; audio.pause(); audio.removeAttribute('src'); audio.load(); return; }
  song = { id: rec.id, name: rec.name };
  url = URL.createObjectURL(rec.blob);
  audio.loop = true; audio.src = url; audio.volume = getVolume();
  const pos = parseFloat(LS('wp_pos_' + rec.id)); // lanjutkan dari posisi terakhir
  if (Number.isFinite(pos) && pos > 1) audio.addEventListener('loadedmetadata', () => { try { audio.currentTime = Math.min(pos, (audio.duration || pos) - 1); } catch {} }, { once: true });
  tryPlay();
}

async function cached() { try { return await tx('readonly', (s) => s.get('song')); } catch { return null; } }
const cache = (rec) => tx('readwrite', (s) => s.put(rec, 'song')).catch(() => {});

async function download(m) {
  toast('Memuat lagu…');
  const parts = new Array(m.chunks);
  let next = 0;
  const worker = async () => { while (next < m.chunks) { const i = next++; const d = await store.audioStore.get(m.id, i); if (d == null) throw new Error('potongan hilang'); parts[i] = d; } };
  await Promise.all([worker(), worker(), worker(), worker()]);
  const rec = { id: m.id, name: m.name, blob: assemble(parts, m.type) };
  await cache(rec);
  use(rec); notify();
}

async function onMeta(m) {
  meta = m?.id ? m : null;
  if (!meta) { if (song) { use(null); await tx('readwrite', (s) => s.delete('song')).catch(() => {}); } notify(); return; }
  if (song?.id === meta.id) { song.name = meta.name; notify(); return; }
  const c = await cached();
  if (c?.id === meta.id) { use(c); notify(); return; }
  try { await download(meta); } catch { toast('Lagu gagal dimuat. Cek koneksi.'); }
}

export async function setSong(file, onProgress = () => {}) {
  if (file.size > MAX_AUDIO) throw { userMessage: `Maksimal ${Math.round(MAX_AUDIO / 1048576)} MB. Kecilkan dulu (mis. mp3 128 kbps).` };
  const id = Date.now().toString(36), n = chunkCount(file.size), old = meta;
  for (let i = 0; i < n; i++) { await store.audioStore.put(id, i, await chunkB64(file, i)); onProgress(i + 1, n); }
  const m = { id, name: file.name.replace(/\.[^.]+$/, ''), chunks: n, type: file.type || 'audio/mpeg' };
  await store.saveSettings({ music: m });
  const rec = { id, name: m.name, blob: file }; await cache(rec); meta = m; use(rec); notify();
  if (old?.id) store.audioStore.remove(old.id, old.chunks);
}

export async function clearSong() {
  const old = meta;
  await store.saveSettings({ music: null });
  meta = null; use(null); await tx('readwrite', (s) => s.delete('song')).catch(() => {}); notify();
  if (old?.id) store.audioStore.remove(old.id, old.chunks);
}

export async function toggle() {
  if (!song) return;
  if (audio.paused) {
    LS('wp_music', '1');
    if (!audio.getAttribute('src') && url) audio.src = url; // jangan tulis ulang src: itu memuat ulang dari awal
    try { await audio.play(); hearts(btn); } catch { toast('Ketuk sekali lagi untuk memutar'); }
  } else { LS('wp_music', '0'); audio.pause(); }
  notify();
}

// Pertama dipanggil saat halaman dibuka: tombol, lagu tersimpan di HP ini, dan menunggu sentuhan pertama.
export async function init() {
  if (started) return; started = true;
  btn = el('button', { class: 'music-btn hidden', onclick: toggle }, '🎵');
  document.body.append(btn);
  audio.addEventListener('play', notify); audio.addEventListener('pause', notify);
  const savePos = () => { if (song && audio.currentTime > 0) LS('wp_pos_' + song.id, String(Math.floor(audio.currentTime))); };
  setInterval(() => { if (!audio.paused) savePos(); }, 3000);
  audio.addEventListener('pause', savePos); addEventListener('pagehide', savePos);
  const gesture = () => {
    // Safari hanya mengizinkan suara setelah disentuh. Buka kuncinya dengan suara kosong bila lagu belum siap.
    if (!song && !unlocked) { unlocked = true; audio.loop = false; audio.src = SILENT; audio.play().catch(() => { unlocked = false; }); return; }
    tryPlay();
    if (!audio.paused && song) ['pointerdown', 'touchend', 'click', 'keydown'].forEach((e) => removeEventListener(e, gesture, true));
  };
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach((e) => addEventListener(e, gesture, true));
  const c = await cached();
  if (c) { use(c); }
  notify();
}

// Dipanggil setelah masuk: ikuti perubahan lagu yang dipilih di perangkat mana pun.
export function sync() { return store.subscribeSettings((s) => { onMeta(s.music); }); }
