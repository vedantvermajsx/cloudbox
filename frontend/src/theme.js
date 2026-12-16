import { useSyncExternalStore } from 'react';

const KEY = 'theme'; // 'light' | 'dark' | 'system'
const mq = matchMedia('(prefers-color-scheme: dark)');
const subs = new Set();
const read = () => { try { return localStorage.getItem(KEY) || 'system'; } catch { return 'system'; } };
let mode = read();

const apply = () => {
  const dark = mode === 'dark' || (mode === 'system' && mq.matches);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
};
export const initTheme = () => { apply(); mq.addEventListener('change', () => { apply(); subs.forEach(f => f()); }); };
export const setTheme = m => {
  mode = m;
  try { localStorage.setItem(KEY, m); } catch { /* storage unavailable */ }
  apply(); subs.forEach(f => f());
};
export const useTheme = () => {
  const m = useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => mode);
  const dark = m === 'dark' || (m === 'system' && mq.matches);
  return { mode: m, dark, toggle: () => setTheme(dark ? 'light' : 'dark') };
};
