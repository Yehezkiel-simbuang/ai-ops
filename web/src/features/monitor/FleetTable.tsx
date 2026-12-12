// Tabel server pada Monitor: satu baris per server, status dan hitungan peringatan, sumber data (agen atau SSH). Klik baris memfokuskan halaman ke server itu.
import { Link } from 'react-router-dom';
import type { FleetItem } from '@/api/types';
import { Badge, type Tone } from '@/components/ui/Badge';
import { DataGrid, type Column } from '@/components/ui/DataGrid';
import { IconUpRight } from '@/components/icons';
import { systemSummary } from '@/features/servers/ServersPage';
import { ago } from '@/lib/format';
import { rank } from '@/lib/levels';
import { needsLook } from './fleetLogic';

type CellTone = 'crit' | 'major' | 'minor' | 'ok' | 'none';
export const cellTone = (r: FleetItem): CellTone => (r.status === 'tidak terjangkau' || (r.top && rank(r.top.level) >= 4) ? 'crit' : r.top && rank(r.top.level) >= 3 ? 'major' : r.status === 'belum' && !r.open_alerts ? 'none' : needsLook(r) ? 'minor' : 'ok');
const TONE_RANK: Record<CellTone, number> = { crit: 0, major: 1, minor: 2, none: 3, ok: 4 };

/** Label status: tingkat terparah, atau Mati / Sehat / Belum diperiksa. */
function statusOf(s: FleetItem): [Tone, string] {
  if (s.status === 'tidak terjangkau') return ['bad', 'Mati'];
  const t = cellTone(s);
  return t === 'crit' ? ['bad', 'Critical'] : t === 'major' ? ['warn', 'Major'] : t === 'minor' ? ['info', s.top?.level === 'minor' ? 'Minor' : 'Perlu dilihat'] : t === 'ok' ? ['ok', 'Sehat'] : ['mute', 'Belum diperiksa'];
}

/** Sumber data: untuk server beragen, kapan agen terakhir mengirim; selain itu kapan terakhir diperiksa lewat SSH. */
export function sourceText(s: FleetItem): { via: string; when: string; stale: boolean } {
  if (s.agent?.last_seen) return { via: 'Agen', when: `mengirim ${ago(s.agent.last_seen)}${s.agent.online ? '' : ' (agen mati)'}`, stale: !s.agent.online };
  return { via: 'SSH', when: s.last_seen ? `diperiksa ${ago(s.last_seen)}` : 'belum pernah diperiksa', stale: false };
}

const columns: Array<Column<FleetItem>> = [
  { id: 'name', header: 'Server', sort: (s) => s.name, cell: (s) => {
    const sys = systemSummary(s.os_info), sub = [s.purpose || s.environment, sys.name !== '-' ? sys.name : ''].filter(Boolean).join(' | ');
    return <><b>{s.name}</b><div className="lbl mono">{s.host}</div>{sub && <div className="lbl" title={s.os_info}>{sub}</div>}</>;
  } },
  { id: 'status', header: 'Status', sort: (s) => TONE_RANK[cellTone(s)], cell: (s) => { const [tone, label] = statusOf(s); return <Badge tone={tone}>{label}</Badge>; } },
  { id: 'alerts', header: 'Peringatan', sort: (s) => s.counts.critical * 10_000 + s.counts.major * 100 + s.counts.minor, cell: (s) => {
    const c = s.counts;
    return c.critical || c.major || c.minor
      ? <div className="chiprow">{c.critical > 0 && <Badge tone="bad">{c.critical} Crit</Badge>}{c.major > 0 && <Badge tone="warn">{c.major} Major</Badge>}{c.minor > 0 && <Badge tone="info">{c.minor} Minor</Badge>}</div>
      : <span className="lbl">0 insiden</span>;
  } },
  { id: 'checks', header: 'Pemeriksaan', sort: (s) => s.checks.total, cell: (s) => (s.checks.total ? <span>{s.checks.ok} <span className="lbl">normal dari {s.checks.total}</span></span> : <span className="lbl">-</span>) },
  { id: 'source', header: 'Data dari', sort: (s) => s.agent?.last_seen ?? s.last_seen ?? 0, cell: (s) => { const x = sourceText(s); return <><b>{x.via}</b><div className="lbl" style={x.stale ? { color: 'var(--warn)' } : undefined}>{x.when}</div></>; } },
  { id: 'act', header: 'Aksi', className: 'act-col', cell: (s) => <div className="acts"><Link to={`/monitor/${s.id}`} className="icon-btn" aria-label={`Rincian ${s.name}`} title="Rincian server" onClick={(e) => e.stopPropagation()}><IconUpRight size={15} aria-hidden /></Link></div> }
];

export function FleetTable({ servers, scope, onPick, resetKey }: { servers: FleetItem[]; scope: 'ALL' | number; onPick: (id: number) => void; resetKey: string }) {
  return (
    <DataGrid label="Status semua server" rows={servers} columns={columns} rowKey={(s) => s.id} onRowClick={(s) => onPick(s.id)} rowClass={(s) => (s.id === scope ? 'sel' : undefined)}
      storageKey="aiops.fleet.size" defaultSize={25} defaultSort={{ id: 'status', dir: 'asc' }} resetKey={resetKey} empty="Tidak ada server yang cocok." />
  );
}
