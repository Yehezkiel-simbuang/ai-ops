// Pemformatan tampilan (mengikuti bahasa yang dipilih). Fungsi murni supaya mudah diuji.
import { locale, t } from '@/i18n';
const DAY = 86_400_000;

export const fmt = (n: number | null | undefined): string => Number(n || 0).toLocaleString(locale());

export function usd(cost: number, known: boolean): string {
  if (!known) return '-';
  return '$' + (cost < 1 ? cost.toFixed(4) : cost.toFixed(2));
}

export function ago(ts: number | null | undefined, now = Date.now()): string {
  if (!ts) return t('shell.ago.never');
  const s = Math.max(0, (now - ts) / 1000);
  if (s < 60) return t('shell.ago.sec', { n: Math.round(s) });
  if (s < 3600) return t('shell.ago.min', { n: Math.round(s / 60) });
  if (s < 86400) return t('shell.ago.hour', { n: Math.round(s / 3600) });
  return t('shell.ago.day', { n: Math.round(s / 86400) });
}

export const dateStr = (ms: number | null | undefined): string => (ms ? new Date(Number(ms)).toISOString().slice(0, 10) : '-');
export const dateTime = (ms: number): string => new Date(ms).toLocaleString(locale());

export function dueText(ms: number, now = Date.now()): string {
  const d = Math.ceil((ms - now) / DAY);
  if (d < 0) return t('shell.due.late', { n: -d });
  return d === 0 ? t('shell.due.today') : t('shell.due.left', { n: d });
}

/** Tanggal "YYYY-MM-DD" dari input date -> epoch ms pada jam tertentu (waktu lokal). */
export const dateInputToMs = (value: string, time = '09:00:00'): number | undefined => (value ? new Date(`${value}T${time}`).getTime() : undefined);

export function fileSafe(name: string): string { return name.replace(/[^A-Za-z0-9._-]/g, '_'); }
