import * as store from './store.js';
import * as music from './music.js';
import './theme.js';
import { el, icon, skeleton } from './ui.js';
import * as dashboard from './views/dashboard.js';
import * as agenda from './views/agenda.js';
import * as vendor from './views/vendor.js';
import * as budget from './views/budget.js';
import * as seserahan from './views/seserahan.js';
import * as lainnya from './views/lainnya.js';
import * as tabungan from './views/tabungan.js';
import * as checklist from './views/checklist.js';
import * as tamu from './views/tamu.js';
import * as rundown from './views/rundown.js';
import * as story from './views/story.js';
import * as pengaturan from './views/pengaturan.js';

export const NAV = [
  { id: 'dashboard', label: 'Beranda', icon: 'home', mod: dashboard, tab: true },
  { id: 'agenda', label: 'Agenda', icon: 'calendar', mod: agenda, tab: true },
  { id: 'vendor', label: 'Vendor', icon: 'store', mod: vendor, tab: true },
  { id: 'budget', label: 'Budget', icon: 'wallet', mod: budget, tab: true },
  { id: 'seserahan', label: 'Seserahan', icon: 'gift', mod: seserahan },
  { id: 'tabungan', label: 'Tabungan', icon: 'save', mod: tabungan },
  { id: 'checklist', label: 'Checklist', icon: 'list', mod: checklist },
  { id: 'tamu', label: 'Tamu & RSVP', icon: 'users', mod: tamu },
  { id: 'rundown', label: 'Rundown', icon: 'clock', mod: rundown },
  { id: 'story', label: 'Our story', icon: 'save', mod: story },
  { id: 'pengaturan', label: 'Pengaturan', icon: 'cog', mod: pengaturan },
];
const ALL = [...NAV, { id: 'lainnya', label: 'Lainnya', icon: 'more', mod: lainnya, tab: true }];

const view = document.getElementById('view');
let cleanup = null, ready = false, curIdx = -1;

// Kelopak dan hati melayang pelan di latar (hanya transform, ringan).
(function petals() {
  const box = document.getElementById('petals'); if (!box) return;
  const bits = ['💗', '🌸', '🤍', '💕', '🌷', '✨'];
  for (let i = 0; i < 12; i++) {
    const s = el('span', { text: bits[i % bits.length] });
    s.style.setProperty('--x', Math.round(Math.random() * 96) + '%');
    s.style.setProperty('--s', 14 + Math.round(Math.random() * 14) + 'px');
    s.style.setProperty('--d', 16 + Math.round(Math.random() * 16) + 's');
    s.style.setProperty('--delay', '-' + Math.round(Math.random() * 28) + 's');
    s.style.setProperty('--sx', (Math.round(Math.random() * 90) - 45) + 'px');
    box.append(s);
  }
})();

function renderNav(cur) {
  const side = document.getElementById('side');
  side.replaceChildren(el('p', { class: 'brand', text: 'Wedding Planner' }), el('p', { class: 'brand-sub', text: 'Rencana nikah kita berdua' }),
    ...NAV.map((n) => el('a', { href: '#' + n.id, class: n.id === cur ? 'on' : '' }, icon(n.icon), n.label)));
  const tabs = ALL.filter((n) => n.tab);
  const activeTab = tabs.find((t) => t.id === cur)?.id || 'lainnya';
  document.getElementById('tabbar').replaceChildren(...tabs.map((n) => el('a', { href: '#' + n.id, class: 'tab' + (n.id === activeTab ? ' on' : '') }, icon(n.icon), n.label)));
}

function route() {
  if (!ready) return;
  const id = location.hash.slice(1) || 'dashboard';
  const cur = ALL.find((n) => n.id === id) || ALL[0];
  cleanup?.();
  const idx = ALL.indexOf(cur);
  const page = el('div', { class: 'page enter', 'data-dir': curIdx > idx && curIdx !== -1 ? 'back' : 'fwd' });
  curIdx = idx;
  setTimeout(() => page.classList.remove('enter'), 1100);
  view.replaceChildren(page);
  if (!store.state.canWrite) page.append(el('div', { class: 'alert warn', style: 'margin-bottom:14px', text: 'Kamu hanya bisa melihat. Minta pemilik membagikan dengan izin Editor atau Contributor agar bisa mencatat.' }));
  const body = el('div');
  page.append(body);
  cleanup = cur.mod.mount(body);
  renderNav(cur.id);
  window.scrollTo(0, 0);
}

function showLogin() {
  const pin = el('input', { type: 'password', inputmode: 'numeric', pattern: '[0-9]*', maxlength: '6', autocomplete: 'current-password', 'aria-label': 'PIN', class: 'pin', placeholder: '••••••' });
  const err = el('div', { class: 'alert', style: 'display:none' });
  let busy = false;
  async function submit() {
    if (busy || pin.value.length < 6) return;
    busy = true; pin.disabled = true;
    const m = await store.login(pin.value);
    if (m) {
      busy = false; pin.disabled = false; pin.value = ''; pin.focus();
      err.style.display = '';
      err.textContent = /invalid login/i.test(m) ? 'PIN salah.' : 'Gagal masuk. Cek koneksi lalu coba lagi.';
      return;
    }
    ready = true; route(); music.sync();
  }
  pin.addEventListener('input', () => { pin.value = pin.value.replace(/\D/g, ''); err.style.display = 'none'; if (pin.value.length === 6) submit(); });
  let cached = null; try { cached = localStorage.getItem('wp_photo'); } catch {}
  view.replaceChildren(el('div', { class: 'page login' },
    cached ? el('img', { class: 'avatar big-av', src: cached, alt: '' }) : el('span', { class: 'pinheart', text: '💗' }),
    el('div', { class: 'hero', style: 'margin-bottom:18px' }, el('div', { class: 'lbl', text: 'Wedding Planner' }), el('div', { class: 'big', text: 'Rencana nikah kita' }), el('div', { class: 'sub', text: 'Masukkan PIN untuk membuka' })),
    el('div', { class: 'card stack' }, pin, err)));
  document.getElementById('tabbar').replaceChildren();
  document.getElementById('side').replaceChildren();
  pin.focus();
}

async function boot() {
  music.init();
  view.replaceChildren(el('div', { class: 'page' }, el('h1', { text: 'Menyiapkan…' }), el('div', { style: 'margin-top:18px' }, skeleton(3))));
  const timer = setTimeout(() => view.append(el('p', { class: 'muted', style: 'margin-top:16px', text: 'Masih menyambungkan. Cek koneksi internet Anda.' })), 10000);
  const status = await store.init();
  clearTimeout(timer);
  if (status === 'login') return showLogin();
  if (status !== 'ok') { view.replaceChildren(el('div', { class: 'page' }, el('h1', { text: 'Belum tersambung' }), el('p', { class: 'muted', style: 'margin-top:10px', text: 'Data tidak bisa dibuka. Cek koneksi lalu muat ulang halaman.' }))); return; }
  ready = true;
  route();
  music.sync();
}
addEventListener('hashchange', route);
boot();
