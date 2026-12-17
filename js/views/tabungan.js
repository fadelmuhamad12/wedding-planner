import * as store from '../store.js';
import { rupiah, monthlySaving, savingsBalance } from '../calc.js';
import { el, head, dialog, empty, countUp, fmtDate, toast, moneyInput, fmtMoney } from '../ui.js';

export function mount(root) {
  const saved = el('div', { class: 'big', text: 'Rp0' });
  const sub = el('div', { class: 'sub' });
  const fill = el('i');
  const hero = el('div', { class: 'hero' }, el('div', { class: 'lbl', text: 'Tabungan terkumpul' }), saved, sub, el('div', { class: 'bar' }, fill));
  const advice = el('div', { class: 'card', style: 'margin-top:14px' });
  const tIn = moneyInput(el('input', { type: 'text', inputmode: 'numeric', disabled: !store.state.canWrite }));
  const dIn = el('input', { type: 'date', disabled: !store.state.canWrite });
  const sv = (key, conv) => async (e) => { try { await store.saveSettings({ [key]: conv(e.target.value) }); toast('Tersimpan'); } catch { toast('Gagal menyimpan'); } };
  tIn.addEventListener('change', sv('saveTarget', (v) => Number(v.replace(/[^\d]/g, '')) || 0));
  dIn.addEventListener('change', sv('saveDate', (v) => v));
  const form = el('div', { class: 'card grid2', style: 'margin-top:14px' }, el('label', { class: 'fld' }, 'Target tabungan (Rp)', tIn), el('label', { class: 'fld' }, 'Tercapai pada', dIn));
  const list = el('div', { class: 'stack', style: 'margin-top:16px' });
  const add = el('div', { class: 'row', style: 'gap:8px' },
    el('button', { class: 'btn', text: '+ Setoran', disabled: !store.state.canWrite, onclick: () => openForm({ type: 'in' }) }),
    el('button', { class: 'btn ghost', text: '− Tarik', disabled: !store.state.canWrite, onclick: () => openForm({ type: 'out' }) }));
  let names = ['Aku', 'Pasangan'];
  function openForm(s = {}) {
    dialog({ title: s.id ? 'Ubah catatan tabungan' : s.type === 'out' ? 'Catat penarikan' : 'Catat setoran', values: { type: 'in', by: 'A', date: new Date().toISOString().slice(0, 10), ...s },
      fields: [
        { key: 'type', label: 'Jenis', type: 'select', options: [['in', 'Setoran (menambah)'], ['out', 'Penarikan (mengurangi)']] },
        { key: 'amount', label: 'Jumlah (Rp)', type: 'number', money: true, required: true },
        { key: 'note', label: 'Catatan / alasan', type: 'textarea', placeholder: 'mis. Gajian bulan ini, atau DP katering' },
        { key: 'by', label: 'Oleh', type: 'select', options: [['A', names[0]], ['B', names[1]]] },
        { key: 'date', label: 'Tanggal', type: 'date' }],
      onSubmit: (o) => {
        if (o.type === 'out' && !o.note) throw { userMessage: 'Tulis alasan penarikan dulu.' };
        return store.save('savings', { ...s, ...o });
      }, onDelete: s.id ? () => store.remove('savings', s.id) : null });
  }
  root.append(head('Tabungan', 'Setoran dan penarikan tercatat dengan alasannya', add), hero, advice, form, list);
  return store.watch(['savings'], (d) => {
    const s = d.settings, items = [...d.savings].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    names = [s.coupleA || 'Aku', s.coupleB || 'Pasangan'];
    const total = savingsBalance(items);
    countUp(saved, total);
    const target = +s.saveTarget || 0;
    sub.textContent = target ? `Target ${rupiah(target)}${s.saveDate ? ' · ' + fmtDate(s.saveDate) : ''}` : 'Isi target tabungan di bawah';
    fill.style.width = target ? Math.min(100, (total / target) * 100) + '%' : '0%';
    if (!target) advice.replaceChildren(el('p', { class: 'muted', text: 'Pasang target dan tanggal, nanti kami hitungkan harus nabung berapa per bulan.' }));
    else if (total >= target) advice.replaceChildren(el('div', { class: 'alert ok', text: 'Target tabungan tercapai 🎉' }));
    else advice.replaceChildren(el('div', { class: 'muted', text: 'Saran nabung per bulan' }), el('div', { class: 'money', style: 'font-size:1.6rem', text: rupiah(monthlySaving(target, total, s.saveDate)) }), el('div', { class: 'muted', text: `Kurang ${rupiah(target - total)}` }));
    if (document.activeElement !== tIn) tIn.value = fmtMoney(target);
    if (document.activeElement !== dIn) dIn.value = s.saveDate || '';
    list.replaceChildren(...(items.length ? items.map((x) => {
      const out = x.type === 'out';
      return el('div', { class: 'card tap row', onclick: () => openForm(x) },
        el('div', { style: 'min-width:0' }, el('strong', { text: names[x.by === 'B' ? 1 : 0] }), el('div', { class: 'muted', text: fmtDate(x.date) }), x.note ? el('div', { class: 'muted', style: 'margin-top:4px;overflow-wrap:anywhere', text: x.note }) : null),
        el('span', { class: 'money', style: out ? 'color:var(--danger)' : '', text: (out ? '− ' : '+ ') + rupiah(x.amount) }));
    }) : [empty('💰', 'Belum ada catatan', 'Catat setoran, atau penarikan beserta alasannya.')]));
  }, { settings: true });
}
