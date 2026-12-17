import * as store from '../store.js';
import { buildTimeline } from '../calc.js';
import { el, dialog, fmtDate, icon, toast } from '../ui.js';
import { photoToDataUrl } from '../media.js';

const MAX_PHOTOS = 3;
const SUGGEST = ['Pertama ketemu', 'Jadian', 'Lamaran'];

// Pengelola foto di dalam form: pilih, lihat, hapus. Foto dikecilkan dulu agar ringan disimpan.
function photoField(initial) {
  const photos = [...(initial || [])];
  const row = el('div', { class: 'ph-row' });
  const file = el('input', { type: 'file', accept: 'image/*', multiple: true, style: 'display:none' });
  const add = el('button', { type: 'button', class: 'btn ghost sm', onclick: () => file.click() });
  const draw = () => {
    row.replaceChildren(...photos.map((src, i) => el('div', { class: 'ph-th' }, el('img', { src, alt: '' }),
      el('button', { type: 'button', class: 'ph-x', 'aria-label': 'Hapus foto', text: '×', onclick: () => { photos.splice(i, 1); draw(); } }))));
    add.textContent = `+ Foto (${photos.length}/${MAX_PHOTOS})`;
    add.style.display = photos.length >= MAX_PHOTOS ? 'none' : '';
  };
  file.addEventListener('change', async () => {
    add.disabled = true; add.textContent = 'Memproses…';
    try { for (const f of [...file.files].slice(0, MAX_PHOTOS - photos.length)) photos.push(await photoToDataUrl(f, 720)); } catch { toast('Foto gagal diproses'); }
    add.disabled = false; file.value = ''; draw();
  });
  const node = el('div', { class: 'ph-field' }, row, add, file);
  node.getValue = () => photos;
  draw();
  return node;
}

function lightbox(photos, start = 0) {
  let i = start;
  const img = el('img', { alt: '' });
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
  const show = (n) => { i = (n + photos.length) % photos.length; img.src = photos[i]; };
  const onKey = (e) => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight') show(i + 1); else if (e.key === 'ArrowLeft') show(i - 1); };
  const nav = photos.length > 1 ? [el('button', { class: 'lb-n l', 'aria-label': 'Sebelumnya', text: '‹', onclick: (e) => { e.stopPropagation(); show(i - 1); } }), el('button', { class: 'lb-n r', 'aria-label': 'Berikutnya', text: '›', onclick: (e) => { e.stopPropagation(); show(i + 1); } })] : [];
  const ov = el('div', { class: 'lb', onclick: close }, img, ...nav, el('button', { class: 'lb-x', 'aria-label': 'Tutup', text: '×', onclick: close }));
  show(i);
  document.body.append(ov);
  document.addEventListener('keydown', onKey);
}

const PREVIEW = 3;

export function mount(root, { full = false } = {}) {
  let moments = [], wedding = '', ready = false;
  const hero = el('div', { class: 'kisah-hero' });
  const tl = el('div', { class: 'tl' });
  const addBtn = el('button', { class: 'btn sm', text: '+ Momen', disabled: !store.state.canWrite, onclick: () => openForm() });
  root.append(full
    ? el('div', { class: 'head' }, el('div', {}, el('h1', { text: 'Our story' }), el('p', { text: 'Semua momen kita, dari awal sampai Hari H' })), addBtn)
    : el('div', { class: 'row', style: 'margin-bottom:10px' }, el('h2', { text: 'Our story', style: 'margin:0' }), addBtn), hero, tl);

  function openForm(m = {}) {
    dialog({
      title: m.id ? 'Ubah momen' : 'Tambah momen',
      values: { ...m },
      fields: [
        { key: 'title', label: 'Momen apa?', required: true, placeholder: 'mis. Pertama ketemu' },
        { key: 'date', label: 'Tanggal', type: 'date', required: true },
        { key: 'story', label: 'Cerita singkat', type: 'textarea', placeholder: 'mis. Di kafe dekat kampus, kamu pesan teh tawar' },
        { key: 'photos', label: 'Foto', type: 'custom', build: photoField },
        { key: 'start', label: 'Hitung "Hari ke-N bersama" dari momen ini', type: 'checkbox' },
      ],
      onSubmit: async (o) => {
        if (o.start) await Promise.all(moments.filter((x) => x.start && x.id !== m.id).map((x) => store.save('moments', { ...x, start: false })));
        await store.save('moments', { ...m, ...o });
      },
      onDelete: m.id ? () => store.remove('moments', m.id) : null,
    });
  }

  function node(n) {
    if (n.kind === 'wedding') {
      const t = n.days > 0 ? `tinggal ${n.days} hari` : n.days === 0 ? 'hari ini 🎉' : 'sudah terlewat';
      return el('div', { class: 'tl-item wedding' }, el('i', { class: 'tl-dot' }), el('div', { class: 'tl-date', text: fmtDate(n.date) }), el('div', { class: 'tl-title', text: `Hari H · ${t}` }));
    }
    const ph = n.photos || [];
    return el('div', { class: 'tl-item' }, el('i', { class: 'tl-dot' }),
      el('div', { class: 'tl-date', text: n.date ? fmtDate(n.date) : 'Tanpa tanggal' }),
      el('div', { class: 'card tl-card' },
        el('div', { class: 'row', style: 'align-items:flex-start' }, el('div', { class: 'tl-title', text: n.title }),
          el('button', { class: 'iconbtn', 'aria-label': 'Ubah momen', disabled: !store.state.canWrite, onclick: () => openForm(n) }, icon('edit'))),
        n.story ? el('p', { class: 'tl-story', text: n.story }) : null,
        ph.length ? el('div', { class: 'tl-ph n' + ph.length }, ph.map((src, i) => el('button', { class: 'tl-img', 'aria-label': 'Lihat foto', onclick: () => lightbox(ph, i) }, el('img', { src, alt: '', loading: 'lazy' })))) : null));
  }

  function draw() {
    const { nodes, day } = buildTimeline(moments, wedding);
    hero.replaceChildren(day
      ? el('div', {}, el('span', { class: 'kh-heart', text: '💗' }), el('b', { text: `Hari ke-${day}` }), el('span', { text: ' bersama' }))
      : el('div', { class: 'muted', text: moments.length ? 'Tandai satu momen sebagai awal kalian untuk menghitung hari bersama.' : 'Tulis momen pertama kalian, lalu foto-fotonya menyusul 💗' }));
    if (!ready) return;
    if (!moments.length) {
      return tl.replaceChildren(el('div', { class: 'chips', style: 'justify-content:center;margin-bottom:14px' }, SUGGEST.map((t) => el('button', { class: 'chipq', text: t, disabled: !store.state.canWrite, onclick: () => openForm({ title: t, start: t === 'Jadian' }) }))), ...nodes.map(node));
    }
    if (full) {
      let year = null;
      return tl.replaceChildren(...nodes.flatMap((n) => {
        const y = n.date ? n.date.slice(0, 4) : 'Tanpa tanggal';
        const out = y !== year ? [el('div', { class: 'tl-year', text: y })] : [];
        year = y; out.push(node(n)); return out;
      }));
    }
    const past = nodes.filter((n) => n.kind !== 'wedding'), wed = nodes.filter((n) => n.kind === 'wedding');
    tl.replaceChildren(...past.slice(-PREVIEW).map(node), ...wed.map(node),
      past.length > PREVIEW ? el('a', { class: 'btn ghost seeall', href: '#story', text: `Lihat semua ${past.length} momen ›` }) : null);
  }
  draw();
  return {
    update(d, ok) { moments = d.moments; wedding = d.settings.weddingDate || ''; ready = ok; draw(); },
  };
}
