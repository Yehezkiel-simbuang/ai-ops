// Ringkasan seluruh server untuk halaman Ringkasan: satu vonis dan urutan server dari yang paling bermasalah. Murni dan bisa diuji.
import type { Alert, Level, Overview } from '@/api/types';
import type { Verdict } from '@/components/VerdictBanner';
import { RANK } from '@/lib/levels';
import { locale, t } from '@/i18n';

type OverviewServer = Overview['servers'][number];

const STATUS_RANK: Record<string, number> = { 'tidak terjangkau': 0, peringatan: 1, belum: 2, ok: 3 };

export const serverRank = (s: Pick<OverviewServer, 'status' | 'open_alerts'>): number => (s.status === 'ok' && s.open_alerts > 0 ? 1 : STATUS_RANK[s.status] ?? 2);

/** Yang paling bermasalah di atas; sama berat: peringatan terbanyak, lalu nama. */
export const sortServers = (servers: OverviewServer[]): OverviewServer[] =>
  [...servers].sort((a, b) => serverRank(a) - serverRank(b) || b.open_alerts - a.open_alerts || a.name.localeCompare(b.name, locale(), { numeric: true }));

/** Paling parah dulu, lalu yang terbaru. */
export const sortAlerts = (alerts: Alert[]): Alert[] => [...alerts].sort((a, b) => (RANK[b.level] ?? 0) - (RANK[a.level] ?? 0) || b.ts - a.ts);

export interface Fleet { verdict: Verdict; headline: string; detail: string; counts: { sehat: number; peringatan: number; down: number; belum: number }; needsYou: number }

const incidentLevel = (i: { severity?: Level }): Level => i.severity ?? 'critical';

export function fleet(o: Overview): Fleet {
  const counts = { sehat: 0, peringatan: 0, down: 0, belum: 0 };
  for (const s of o.servers) { const r = serverRank(s); if (r === 0) counts.down++; else if (r === 1) counts.peringatan++; else if (r === 2) counts.belum++; else counts.sehat++; }
  const critical = o.alerts.filter((a) => a.level === 'critical').length + o.incidents.filter((i) => incidentLevel(i) === 'critical').length;
  const major = o.alerts.filter((a) => a.level === 'major').length + o.incidents.filter((i) => incidentLevel(i) === 'major').length;
  const needsYou = o.pending.length + o.incidents.filter((i) => RANK[incidentLevel(i)] >= RANK.major).length + (o.maintenance.overdue > 0 ? 1 : 0);
  const parts = [counts.sehat && t('overview.fleet.healthy', { n: counts.sehat }), counts.peringatan && t('overview.fleet.attention', { n: counts.peringatan }), counts.down && t('overview.fleet.down', { n: counts.down }), counts.belum && t('overview.fleet.nodata', { n: counts.belum })].filter(Boolean).join(', ');
  const more = o.pending.length ? t('overview.fleet.pending', { n: o.pending.length }) : '';
  if (!o.servers.length) return { verdict: 'nodata', headline: t('overview.fleet.none'), detail: t('overview.fleet.noneDetail'), counts, needsYou };
  if (counts.down) return { verdict: 'down', headline: t('overview.fleet.downHead', { n: counts.down }), detail: `${parts}.${more}`, counts, needsYou };
  if (critical) return { verdict: 'crit', headline: t('overview.fleet.critHead'), detail: `${t('overview.fleet.critN', { n: critical })}${major ? t('overview.fleet.andMajor', { n: major }) : ''}. ${parts}.${more}`, counts, needsYou };
  if (major || counts.peringatan) return { verdict: 'warn', headline: t('overview.fleet.warnHead'), detail: `${parts}.${more}`, counts, needsYou };
  if (counts.belum === o.servers.length) return { verdict: 'nodata', headline: t('overview.fleet.nodataHead'), detail: `${t('overview.fleet.nodataDetail')}${more}`, counts, needsYou };
  return { verdict: 'ok', headline: t('overview.fleet.okHead'), detail: `${parts}.${more}`, counts, needsYou };
}
