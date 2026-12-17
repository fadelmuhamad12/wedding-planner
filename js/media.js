// Mengecilkan foto di HP sebelum disimpan (maks 900px, JPEG) supaya ringan dan cepat tampil.
export async function photoToDataUrl(file, max = 900) {
  let src, w, h, release = () => {};
  try {
    src = await createImageBitmap(file); w = src.width; h = src.height; release = () => src.close?.();
  } catch {
    const url = URL.createObjectURL(file);
    src = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
    w = src.naturalWidth; h = src.naturalHeight; release = () => URL.revokeObjectURL(url);
  }
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  release();
  return c.toDataURL('image/jpeg', 0.82);
}

// ---- Lagu dipecah jadi potongan kecil (base64) supaya muat di tabel data yang sama ----
export const CHUNK = 150000; // kelipatan 3: tiap potongan base64 tanpa pad
export const MAX_AUDIO = 6 * 1024 * 1024;
export const chunkCount = (size) => Math.ceil(size / CHUNK);

export async function blobToB64(blob) {
  const u = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(s);
}
export const chunkB64 = (blob, i) => blobToB64(blob.slice(i * CHUNK, (i + 1) * CHUNK));
export function b64ToBytes(b64) {
  const s = atob(b64), u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}
export const assemble = (parts, type) => new Blob(parts.map(b64ToBytes), { type: type || 'audio/mpeg' });
