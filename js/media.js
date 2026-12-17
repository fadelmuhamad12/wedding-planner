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
