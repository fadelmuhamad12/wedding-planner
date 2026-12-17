import * as store from '../store.js';
import { el, head, toast } from '../ui.js';

const FIELDS = [
  ['coupleA', 'Nama kamu', 'text'], ['coupleB', 'Nama pasangan', 'text'],
  ['weddingDate', 'Tanggal nikah', 'date'], ['targetFund', 'Total target dana nikah (Rp)', 'number'],
];

export function mount(root) {
  const inputs = {};
  const card = el('div', { class: 'card stack' });
  for (const [key, label, type] of FIELDS) {
    const i = el('input', { type: type === 'number' ? 'text' : type, inputmode: type === 'number' ? 'numeric' : null, autocomplete: 'off', disabled: !store.state.canWrite });
    i.addEventListener('change', async () => {
      const v = type === 'number' ? Number(i.value.replace(/[^\d]/g, '')) || 0 : i.value.trim();
      try { await store.saveSettings({ [key]: v }); toast('Tersimpan'); } catch { toast('Gagal menyimpan'); }
    });
    inputs[key] = i;
    card.append(el('label', { class: 'fld' }, label, i));
  }
  root.append(head('Pengaturan', 'Data dasar pernikahan kalian'), card,
    el('p', { class: 'muted', style: 'margin-top:14px', text: 'Tanggal nikah bisa diubah kapan saja. Target dana dipakai untuk menghitung sisa dana di Budget.' }),
    store.state.mock ? null : el('div', { style: 'margin-top:18px' }, el('button', { class: 'btn ghost', text: 'Keluar dari akun', onclick: () => store.logout() })));
  return store.subscribeSettings((s) => {
    for (const [key, , type] of FIELDS) {
      const i = inputs[key];
      if (document.activeElement === i) continue;
      i.value = s[key] == null ? '' : (type === 'number' && s[key] ? String(s[key]) : s[key]);
    }
  });
}
