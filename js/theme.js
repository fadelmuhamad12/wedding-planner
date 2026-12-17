// Tema: 'auto' | 'light' | 'dark'. Disimpan di HP ini.
const KEY = 'wp_theme';
const mq = matchMedia('(prefers-color-scheme: dark)');
export const getTheme = () => { try { return localStorage.getItem(KEY) || 'auto'; } catch { return 'auto'; } };
export const isDark = () => document.documentElement.dataset.theme === 'dark';
export function apply() {
  const t = getTheme(), dark = t === 'dark' || (t === 'auto' && mq.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#160C13' : '#6D214F');
}
export function setTheme(t) { try { localStorage.setItem(KEY, t); } catch { /* tanpa penyimpanan */ } apply(); }
mq.addEventListener?.('change', () => { if (getTheme() === 'auto') apply(); });
apply();
