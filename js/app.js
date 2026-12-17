import * as store from './store.js';
import { el, icon, skeleton } from './ui.js';
import * as dashboard from './views/dashboard.js';
import * as vendor from './views/vendor.js';
import * as budget from './views/budget.js';
import * as seserahan from './views/seserahan.js';
import * as lainnya from './views/lainnya.js';
import * as tabungan from './views/tabungan.js';
import * as checklist from './views/checklist.js';
import * as tamu from './views/tamu.js';
import * as rundown from './views/rundown.js';
import * as pengaturan from './views/pengaturan.js';

export const NAV = [
  { id: 'dashboard', label: 'Beranda', icon: 'home', mod: dashboard, tab: true },
  { id: 'vendor', label: 'Vendor', icon: 'store', mod: vendor, tab: true },
  { id: 'budget', label: 'Budget', icon: 'wallet', mod: budget, tab: true },
  { id: 'seserahan', label: 'Seserahan', icon: 'gift', mod: seserahan, tab: true },
  { id: 'tabungan', label: 'Tabungan', icon: 'save', mod: tabungan },
  { id: 'checklist', label: 'Checklist', icon: 'list', mod: checklist },
  { id: 'tamu', label: 'Tamu & RSVP', icon: 'users', mod: tamu },
  { id: 'rundown', label: 'Rundown', icon: 'clock', mod: rundown },
  { id: 'pengaturan', label: 'Pengaturan', icon: 'cog', mod: pengaturan },
];
const ALL = [...NAV, { id: 'lainnya', label: 'Lainnya', icon: 'more', mod: lainnya, tab: true }];

const view = document.getElementById('view');
let cleanup = null, ready = false;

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
  const page = el('div', { class: 'page' });
  view.replaceChildren(page);
  if (!store.state.canWrite) page.append(el('div', { class: 'alert warn', style: 'margin-bottom:14px', text: 'Kamu hanya bisa melihat. Minta pemilik membagikan dengan izin Editor atau Contributor agar bisa mencatat.' }));
  const body = el('div');
  page.append(body);
  cleanup = cur.mod.mount(body);
  renderNav(cur.id);
  window.scrollTo(0, 0);
}

function showLogin(msg) {
  const email = el('input', { type: 'email', autocomplete: 'username', required: true, inputmode: 'email', autocapitalize: 'none' });
  const pw = el('input', { type: 'password', autocomplete: 'current-password', required: true });
  const err = el('div', { class: 'alert', style: msg ? '' : 'display:none', text: msg || '' });
  const btn = el('button', { type: 'submit', class: 'btn', style: 'justify-content:center;width:100%', text: 'Masuk' });
  const form = el('form', { class: 'form' }, el('label', { class: 'fld' }, 'Email', email), el('label', { class: 'fld' }, 'Kata sandi', pw), err, btn);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    btn.disabled = true; btn.textContent = 'Masuk…';
    const m = await store.login(email.value.trim(), pw.value);
    if (m) {
      err.style.display = ''; btn.disabled = false; btn.textContent = 'Masuk';
      err.textContent = /invalid login/i.test(m) ? 'Email atau kata sandi salah.' : 'Gagal masuk. Cek koneksi lalu coba lagi.';
      return;
    }
    ready = true; route();
  });
  view.replaceChildren(el('div', { class: 'page login' }, el('div', { class: 'hero', style: 'margin-bottom:18px' }, el('div', { class: 'lbl', text: 'Wedding Planner' }), el('div', { class: 'big', text: 'Rencana nikah kita' }), el('div', { class: 'sub', text: 'Masuk dengan akun berdua' })), el('div', { class: 'card' }, form)));
  document.getElementById('tabbar').replaceChildren();
  document.getElementById('side').replaceChildren();
}

async function boot() {
  view.replaceChildren(el('div', { class: 'page' }, el('h1', { text: 'Menyiapkan…' }), el('div', { style: 'margin-top:18px' }, skeleton(3))));
  const timer = setTimeout(() => view.append(el('p', { class: 'muted', style: 'margin-top:16px', text: 'Masih menyambungkan. Cek koneksi internet Anda.' })), 10000);
  const status = await store.init();
  clearTimeout(timer);
  if (status === 'login') return showLogin();
  if (status !== 'ok') { view.replaceChildren(el('div', { class: 'page' }, el('h1', { text: 'Belum tersambung' }), el('p', { class: 'muted', style: 'margin-top:10px', text: 'Data tidak bisa dibuka. Cek koneksi lalu muat ulang halaman.' }))); return; }
  ready = true;
  route();
}
addEventListener('hashchange', route);
boot();
