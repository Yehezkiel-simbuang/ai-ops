// Logika murni halaman Monitor semua server: urutan perhatian, hitungan per tingkat, penyaringan dan pengelompokan peringatan, dan vonis armada.
// Dipisah dari tampilan supaya bisa diuji tanpa DOM.
import type { Verdict } from '@/components/VerdictBanner';
import type { FleetAlert, FleetItem, Level, ServerStatus } from '@/api/types';
import { t } from '@/i18n';
import { rank } from '@/lib/levels';

export const LEVELS: Level[] = ['critical', 'major', 'minor', 'info'];
export const LEVEL_TEXT: Record<Level, { label: string; tagline: string; hint: string; chip: string; title: string; sub: string }> = {
  critical: { label: 'Critical', tagline: t('monitor.level.critical.tagline'), hint: t('monitor.level.critical.hint'), chip: t('monitor.level.critical.chip'), title: t('monitor.level.critical.title'), sub: t('monitor.level.critical.sub') },
  major: { label: 'Major', tagline: t('monitor.level.major.tagline'), hint: t('monitor.level.major.hint'), chip: t('monitor.level.major.chip'), title: t('monitor.level.major.title'), sub: t('monitor.level.major.sub') },
  minor: { label: 'Minor', tagline: t('monitor.level.minor.tagline'), hint: t('monitor.level.minor.hint'), chip: t('monitor.level.minor.chip'), title: t('monitor.level.minor.title'), sub: t('monitor.level.minor.sub') },
  info: { label: 'Info', tagline: t('monitor.level.info.tagline'), hint: t('monitor.level.info.hint'), chip: t('monitor.level.info.chip'), title: t('monitor.level.info.title'), sub: t('monitor.level.info.sub') }
};

// ---------- server
/** Urutan perhatian: tidak terjangkau, lalu yang punya peringatan, lalu belum diperiksa, lalu sehat. */
const GROUP: Record<ServerStatus, number> = { 'tidak terjangkau': 0, peringatan: 1, belum: 2, ok: 3 };
export const needsLook = (r: FleetItem): boolean => r.status !== 'ok' || r.open_alerts > 0;
const bucket = (r: FleetItem): number => (r.status === 'ok' && r.open_alerts > 0 ? 1 : GROUP[r.status] ?? 2);

/** Urutkan dari yang paling butuh perhatian. Stabil dan tidak mengubah data asal. */
export function fleetRows(servers: FleetItem[]): FleetItem[] {
  return [...servers].sort((a, b) => bucket(a) - bucket(b) || rank(b.top?.level) - rank(a.top?.level) || b.open_alerts - a.open_alerts || a.name.localeCompare(b.name));
}

// ---------- peringatan
export type Scope = 'ALL' | number;
export const scopeAlerts = (alerts: FleetAlert[], scope: Scope): FleetAlert[] => (scope === 'ALL' ? alerts : alerts.filter((a) => a.server_id === scope));

export interface SevCounts { all: number; critical: number; major: number; minor: number; info: number; unacked: number }
export function levelCounts(alerts: FleetAlert[]): SevCounts {
  const c: SevCounts = { all: alerts.length, critical: 0, major: 0, minor: 0, info: 0, unacked: 0 };
  for (const a of alerts) { if (a.level in c) c[a.level] += 1; if (!a.acked) c.unacked += 1; }
  return c;
}
export const affectedServers = (alerts: FleetAlert[], level: Level): number => new Set(alerts.filter((a) => a.level === level).map((a) => a.server_id)).size;
/** Rincian per server untuk satu tingkat, terbanyak dulu: [{name, n}]. */
export function byServer(alerts: FleetAlert[], level: Level): Array<{ name: string; n: number }> {
  const m = new Map<string, number>();
  for (const a of alerts) if (a.level === level) m.set(a.server_name, (m.get(a.server_name) ?? 0) + 1);
  return [...m].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}
/** "2 di srv-a • 1 di srv-b", paling banyak tiga server, sisanya "+N server lain". */
export function breakdownText(alerts: FleetAlert[], level: Level): string {
  const rows = byServer(alerts, level);
  if (!rows.length) return t('monitor.breakdown.none');
  const head = rows.slice(0, 3).map((r) => t('monitor.breakdown.on', { n: r.n, name: r.name })).join(' • ');
  return rows.length > 3 ? `${head} • ${t('monitor.breakdown.more', { n: rows.length - 3 })}` : head;
}
export const unackedOf = (alerts: FleetAlert[], level: Level): number => alerts.filter((a) => a.level === level && !a.acked).length;

export type AckFilter = 'all' | 'unacked' | 'acked';
export interface AlertFilter { severity: Level | 'all'; ack: AckFilter; query: string }
/** Terparah dulu, lalu terbaru. Pencarian mencocokkan judul, rincian, nama dan alamat server. */
export function filterAlerts(alerts: FleetAlert[], f: AlertFilter): FleetAlert[] {
  const q = f.query.trim().toLowerCase();
  return alerts
    .filter((a) => (f.severity === 'all' || a.level === f.severity) && (f.ack === 'all' || (f.ack === 'unacked' ? !a.acked : a.acked))
      && (!q || `${a.title} ${a.detail} ${a.server_name} ${a.host} ${a.key}`.toLowerCase().includes(q)))
    .sort((a, b) => rank(b.level) - rank(a.level) || b.ts - a.ts);
}
/** Kelompokkan per server; server yang paling parah di atas. */
export function groupByServer(alerts: FleetAlert[]): Array<{ id: number; name: string; host: string; items: FleetAlert[] }> {
  const m = new Map<number, { id: number; name: string; host: string; items: FleetAlert[] }>();
  for (const a of alerts) { const g = m.get(a.server_id) ?? { id: a.server_id, name: a.server_name, host: a.host, items: [] }; g.items.push(a); m.set(a.server_id, g); }
  return [...m.values()].sort((a, b) => rank(b.items[0]?.level) - rank(a.items[0]?.level) || a.name.localeCompare(b.name));
}

/** Pecah daftar jadi baris tampilan: bila ada dua Minor atau lebih, semuanya diringkas jadi satu baris "digest" di tempat Minor pertama. */
export type StreamItem = { kind: 'alert'; alert: FleetAlert } | { kind: 'digest'; alerts: FleetAlert[] };
export function withMinorDigest(alerts: FleetAlert[], enabled: boolean): StreamItem[] {
  const minors = alerts.filter((a) => a.level === 'minor');
  if (!enabled || minors.length < 2) return alerts.map((alert) => ({ kind: 'alert', alert }));
  const out: StreamItem[] = []; let done = false;
  for (const a of alerts) {
    if (a.level !== 'minor') { out.push({ kind: 'alert', alert: a }); continue; }
    if (!done) { out.push({ kind: 'digest', alerts: minors }); done = true; }
  }
  return out;
}

// ---------- vonis armada
/** "A", "A dan B", "A, B dan C". */
export const joinId = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')}${t('monitor.joinAnd')}${xs[xs.length - 1]}`);

export function fleetVerdict(servers: FleetItem[], alerts: FleetAlert[]): { verdict: Verdict; headline: string; detail: string } {
  if (!servers.length) return { verdict: 'nodata', headline: t('monitor.verdict.noServer'), detail: t('monitor.verdict.noServerDetail') };
  const open = alerts.filter((a) => a.level !== 'info'), c = levelCounts(open);
  const down = servers.filter((s) => s.status === 'tidak terjangkau').length, hit = new Set(open.map((a) => a.server_id)).size;
  const parts = [c.critical ? `${c.critical} Critical` : '', c.major ? `${c.major} Major` : '', c.minor ? `${c.minor} Minor` : ''].filter(Boolean);
  if (down) return { verdict: 'down', headline: t('monitor.verdict.down', { down, total: servers.length }), detail: parts.length ? t('monitor.verdict.downSpread', { parts: parts.join(', '), hit }) : t('monitor.verdict.downNone') };
  if (c.critical) return { verdict: 'crit', headline: t('monitor.verdict.across', { parts: joinId(parts), hit, total: servers.length }), detail: t('monitor.verdict.critDetail') };
  if (c.major || c.minor) return { verdict: 'warn', headline: t('monitor.verdict.across', { parts: joinId(parts), hit, total: servers.length }), detail: c.major ? t('monitor.verdict.majorDetail') : t('monitor.verdict.minorDetail') };
  if (servers.every((s) => s.status === 'belum')) return { verdict: 'nodata', headline: t('monitor.verdict.nodata'), detail: t('monitor.verdict.nodataDetail') };
  return { verdict: 'ok', headline: t('monitor.verdict.allOk', { n: servers.length }), detail: t('monitor.verdict.allOkDetail') };
}
