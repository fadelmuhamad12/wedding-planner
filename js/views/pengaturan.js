import * as store from '../store.js';
import { el, head, toast, moneyInput, fmtMoney } from '../ui.js';
import { photoToDataUrl } from '../media.js';
import * as music from '../music.js';
import * as theme from '../theme.js';

const FIELDS = [
  ['coupleA', 'Nama kamu', 'text'], ['coupleB', 'Nama pasangan', 'text'],
  ['weddingDate', 'Tanggal nikah', 'date'], ['targetFund', 'Total target dana nikah (Rp)', 'number'],
];

function photoCard() {
  const img = el('img', { class: 'avatar big-av', alt: 'Foto kita berdua', style: 'display:none' });
  const ph = el('div', { class: 'avatar big-av ph', text: '💑' });
  const file = el('input', { type: 'file', accept: 'image/*', style: 'display:none' });
  const pick = el('button', { class: 'btn ghost sm', text: 'Pilih foto', disabled: !store.state.canWrite, onclick: () => file.click() });
  const del = el('button', { class: 'btn ghost sm', text: 'Hapus', style: 'display:none', disabled: !store.state.canWrite, onclick: async () => { await store.remove('media', 'couple'); try { localStorage.removeItem('wp_photo'); } catch {} } });
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    pick.disabled = true; pick.textContent = 'Memproses…';
    try { await store.save('media', { id: 'couple', photo: await photoToDataUrl(f) }); toast('Foto tersimpan'); } catch { toast('Foto gagal disimpan'); }
    pick.disabled = false; pick.textContent = 'Ganti foto'; file.value = '';
  });
  const card = el('div', { class: 'card', style: 'text-align:center;margin-top:14px' }, el('h3', { text: 'Foto kita berdua' }), el('div', { style: 'margin:12px 0' }, img, ph), el('div', { class: 'acts', style: 'justify-content:center' }, pick, del), file);
  const unsub = store.subscribe('media', (items) => {
    const m = items.find((x) => x.id === 'couple');
    img.style.display = m ? '' : 'none'; ph.style.display = m ? 'none' : '';
    if (m) img.src = m.photo;
    del.style.display = m ? '' : 'none'; pick.textContent = m ? 'Ganti foto' : 'Pilih foto';
  });
  return { card, unsub };
}

function themeCard() {
  const row = el('div', { class: 'seg' });
  const draw = () => row.replaceChildren(...[['auto', '🌓 Otomatis'], ['light', '☀️ Terang'], ['dark', '🌙 Gelap']].map(([k, l]) => el('button', { class: 'pill' + (theme.getTheme() === k ? ' on' : ''), text: l, onclick: () => { theme.setTheme(k); draw(); } })));
  draw();
  return el('div', { class: 'card stack', style: 'margin-top:14px' }, el('h3', { text: 'Tampilan' }), row, el('p', { class: 'muted', text: 'Otomatis mengikuti pengaturan HP. Pilihan ini berlaku di perangkat ini.' }));
}

function musicCard() {
  const name = el('div', { class: 'muted' });
  const file = el('input', { type: 'file', accept: 'audio/*', style: 'display:none' });
  const pick = el('button', { class: 'btn ghost sm', onclick: () => file.click() });
  const play = el('button', { class: 'btn sm', onclick: () => music.toggle() });
  const del = el('button', { class: 'btn ghost sm', text: 'Hapus lagu', onclick: () => music.clearSong() });
  const vol = el('input', { type: 'range', min: '0', max: '1', step: '0.05', 'aria-label': 'Volume', style: 'width:100%' });
  vol.value = String(music.getVolume());
  vol.addEventListener('input', () => music.setVolume(parseFloat(vol.value)));
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    pick.disabled = true;
    try { await music.setSong(f, (i, n) => { pick.textContent = `Mengunggah ${i}/${n}…`; }); toast('Lagu tersimpan untuk semua perangkat'); } catch (e) { toast(e?.userMessage || 'Lagu gagal diunggah'); }
    pick.disabled = false; sync(); file.value = '';
  });
  const volWrap = el('label', { class: 'fld' }, 'Volume', vol);
  const card = el('div', { class: 'card stack', style: 'margin-top:14px' }, el('h3', { text: 'Musik latar' }), name, el('div', { class: 'acts', style: 'justify-content:flex-start' }, pick, play, del), volWrap,
    el('p', { class: 'muted', text: 'Lagu tersimpan di akun, jadi otomatis ada di HP dan PC. Musik menyala sendiri begitu layar pertama kali disentuh (aturan browser). Matikan lewat tombol 🎵 di kiri bawah. Maksimal 6 MB.' }), file);
  const sync = () => {
    const n = music.songName();
    name.textContent = n ? `🎵 ${n}` : 'Belum ada lagu. Pilih file lagu dari perangkat ini.';
    pick.textContent = n ? 'Ganti lagu' : 'Pilih lagu';
    play.textContent = music.isPlaying() ? 'Jeda' : 'Putar';
    play.style.display = n ? '' : 'none'; del.style.display = n ? '' : 'none'; volWrap.style.display = n ? '' : 'none';
  };
  sync();
  return { card, unsub: music.onChange(sync) };
}

export function mount(root) {
  const inputs = {};
  const card = el('div', { class: 'card stack' });
  for (const [key, label, type] of FIELDS) {
    const i = el('input', { type: type === 'number' ? 'text' : type, inputmode: type === 'number' ? 'numeric' : null, autocomplete: 'off', disabled: !store.state.canWrite });
    if (type === 'number') moneyInput(i);
    i.addEventListener('change', async () => {
      const v = type === 'number' ? Number(i.value.replace(/[^\d]/g, '')) || 0 : i.value.trim();
      try { await store.saveSettings({ [key]: v }); toast('Tersimpan'); } catch { toast('Gagal menyimpan'); }
    });
    inputs[key] = i;
    card.append(el('label', { class: 'fld' }, label, i));
  }
  const photo = photoCard(), mus = musicCard();
  root.append(head('Pengaturan', 'Data dasar pernikahan kalian'), card, photo.card, themeCard(), mus.card,
    el('p', { class: 'muted', style: 'margin-top:14px', text: 'Tanggal nikah bisa diubah kapan saja. Target dana dipakai untuk menghitung sisa dana di Budget.' }),
    store.state.mock ? null : el('div', { style: 'margin-top:18px' }, el('button', { class: 'btn ghost', text: 'Keluar dari akun', onclick: () => store.logout() })));
  const unsubSettings = store.subscribeSettings((s) => {
    for (const [key, , type] of FIELDS) {
      const i = inputs[key];
      if (document.activeElement === i) continue;
      i.value = s[key] == null ? '' : (type === 'number' ? fmtMoney(s[key]) : s[key]);
    }
  });
  return () => { unsubSettings(); photo.unsub(); mus.unsub(); };
}
