// Bahasa antarmuka: Inggris (bawaan) dan Indonesia. Pilihan disimpan di peramban; berganti bahasa memuat ulang halaman,
// jadi t() bisa dipakai di mana saja (komponen, fungsi biasa, toast) tanpa hook.
import { en } from './en/index';
import { id } from './id/index';

export type Lang = 'en' | 'id';
export const LANGS: { code: Lang; label: string }[] = [{ code: 'en', label: 'English' }, { code: 'id', label: 'Bahasa Indonesia' }];
export const LANG_KEY = 'aiops.lang';
export type MessageKey = keyof typeof en;

const dicts: Record<Lang, Record<string, string>> = { en, id };

export function getLang(): Lang {
  try { return localStorage.getItem(LANG_KEY) === 'id' ? 'id' : 'en'; } catch { return 'en'; }
}
export function applyLang(l: Lang = getLang()): void { document.documentElement.lang = l; }
export function setLang(l: Lang): void {
  try { localStorage.setItem(LANG_KEY, l); } catch { /* tanpa penyimpanan: pilihan tidak bertahan */ }
  applyLang(l);
  location.reload();
}
/** Kode lokal untuk angka dan tanggal (toLocaleString). */
export const locale = (): string => (getLang() === 'id' ? 'id-ID' : 'en-US');

/** Terjemahan untuk kunci; `{nama}` diganti dari params. Kunci tak dikenal jatuh ke Inggris lalu ke kuncinya sendiri. */
export function t(key: MessageKey, params?: Record<string, string | number>): string {
  const raw = dicts[getLang()][key] ?? en[key] ?? key;
  return params ? raw.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m)) : raw;
}
