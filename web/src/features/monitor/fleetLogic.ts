// Logika murni halaman Monitor semua server: urutan perhatian, hitungan per tingkat, penyaringan dan pengelompokan peringatan, dan vonis armada.
// Dipisah dari tampilan supaya bisa diuji tanpa DOM.
import type { Verdict } from '@/components/VerdictBanner';
import type { FleetAlert, FleetItem, Level, ServerStatus } from '@/api/types';
import { rank } from '@/lib/levels';

export const LEVELS: Level[] = ['critical', 'major', 'minor', 'info'];
export const LEVEL_TEXT: Record<Level, { label: string; tagline: string; hint: string; chip: string; title: string; sub: string }> = {
  critical: { label: 'Critical', tagline: 'Perlu ditangani segera', hint: 'Layanan inti gagal atau server tidak terjangkau', chip: 'Respon segera', title: 'Insiden perlu ditangani segera', sub: 'Layanan utama terganggu' },
  major: { label: 'Major', tagline: 'Penurunan yang berarti', hint: 'Beban tinggi, berisiko menjadi Critical', chip: 'Segera investigasi', title: 'Gangguan fungsi parsial', sub: 'Perlu investigasi' },
  minor: { label: 'Minor', tagline: 'Lihat kalau sempat', hint: 'Peringatan dini dan anomali ringan', chip: 'Lihat kalau sempat', title: 'Peringatan ambang non-darurat', sub: 'Tidak mengganggu produksi' },
  info: { label: 'Info', tagline: 'Jejak dan catatan', hint: 'Catatan kejadian tanpa tindakan', chip: 'Catatan', title: 'Kejadian informasi', sub: 'Tanpa tindakan' }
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
  if (!rows.length) return 'Tidak ada';
  const head = rows.slice(0, 3).map((r) => `${r.n} di ${r.name}`).join(' • ');
  return rows.length > 3 ? `${head} • +${rows.length - 3} server lain` : head;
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
export const joinId = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} dan ${xs[xs.length - 1]}`);

export function fleetVerdict(servers: FleetItem[], alerts: FleetAlert[]): { verdict: Verdict; headline: string; detail: string } {
  if (!servers.length) return { verdict: 'nodata', headline: 'Belum ada server', detail: 'Tambahkan server di menu Server, lalu aktifkan pemantauan.' };
  const open = alerts.filter((a) => a.level !== 'info'), c = levelCounts(open);
  const down = servers.filter((s) => s.status === 'tidak terjangkau').length, hit = new Set(open.map((a) => a.server_id)).size;
  const parts = [c.critical ? `${c.critical} Critical` : '', c.major ? `${c.major} Major` : '', c.minor ? `${c.minor} Minor` : ''].filter(Boolean);
  if (down) return { verdict: 'down', headline: `${down} dari ${servers.length} server tidak terjangkau`, detail: parts.length ? `${parts.join(', ')} tersebar di ${hit} server.` : 'Belum ada peringatan lain.' };
  if (c.critical) return { verdict: 'crit', headline: `${joinId(parts)} di ${hit} dari ${servers.length} server`, detail: 'Mulai dari yang Critical. Banyak masalah di satu armada sering berasal dari satu sumber; lihat laporan analisis AI di kanan.' };
  if (c.major || c.minor) return { verdict: 'warn', headline: `${joinId(parts)} di ${hit} dari ${servers.length} server`, detail: c.major ? 'Ada yang berisiko menjadi Critical. Periksa Major lebih dulu.' : 'Hanya peringatan dini. Lihat kalau sempat.' };
  if (servers.every((s) => s.status === 'belum')) return { verdict: 'nodata', headline: 'Belum ada data', detail: 'Tekan "Periksa semua server" untuk pemeriksaan pertama.' };
  return { verdict: 'ok', headline: `Semua ${servers.length} server sehat`, detail: 'Tidak ada peringatan yang perlu ditangani.' };
}
