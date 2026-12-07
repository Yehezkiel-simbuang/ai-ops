// Tema seluruh aplikasi: terang (bawaan) atau gelap. Disimpan di peramban; tanpa penyimpanan, tema tetap berlaku selama halaman terbuka.
export type Theme = 'dark' | 'light';
export const THEME_KEY = 'aiops.theme';

export function getTheme(): Theme {
  try { return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
}
export function applyTheme(t: Theme): void { document.documentElement.dataset.theme = t; }
export function setTheme(t: Theme): void {
  try { localStorage.setItem(THEME_KEY, t); } catch { /* tanpa penyimpanan: berlaku di halaman ini saja */ }
  applyTheme(t);
}
