// Tabel server pada Monitor: satu baris per server, status dan hitungan peringatan, sumber data (agen atau SSH). Klik baris memfokuskan halaman ke server itu.
import { Link } from 'react-router-dom';
import type { FleetItem } from '@/api/types';
import { Badge, type Tone } from '@/components/ui/Badge';
import { DataGrid, type Column } from '@/components/ui/DataGrid';
import { IconUpRight } from '@/components/icons';
import { systemSummary } from '@/features/servers/ServersPage';
import { t } from '@/i18n';
import { ago } from '@/lib/format';
import { rank } from '@/lib/levels';
import { needsLook } from './fleetLogic';

type CellTone = 'crit' | 'major' | 'minor' | 'ok' | 'none';
export const cellTone = (r: FleetItem): CellTone => (r.status === 'tidak terjangkau' || (r.top && rank(r.top.level) >= 4) ? 'crit' : r.top && rank(r.top.level) >= 3 ? 'major' : r.status === 'belum' && !r.open_alerts ? 'none' : needsLook(r) ? 'minor' : 'ok');
const TONE_RANK: Record<CellTone, number> = { crit: 0, major: 1, minor: 2, none: 3, ok: 4 };

/** Label status: tingkat terparah, atau Mati / Sehat / Belum diperiksa. */
function statusOf(s: FleetItem): [Tone, string] {
  if (s.status === 'tidak terjangkau') return ['bad', t('monitor.table.dead')];
  const tone = cellTone(s);
  return tone === 'crit' ? ['bad', 'Critical'] : tone === 'major' ? ['warn', 'Major'] : tone === 'minor' ? ['info', s.top?.level === 'minor' ? 'Minor' : t('monitor.table.needsLook')] : tone === 'ok' ? ['ok', t('monitor.table.healthy')] : ['mute', t('monitor.table.unchecked')];
}

/** Sumber data: untuk server beragen, kapan agen terakhir mengirim; selain itu kapan terakhir diperiksa lewat SSH. */
export function sourceText(s: FleetItem): { via: string; when: string; stale: boolean } {
  if (s.agent?.last_seen) return { via: t('monitor.source.agent'), when: `${t('monitor.source.sent', { ago: ago(s.agent.last_seen) })}${s.agent.online ? '' : t('monitor.source.agentDead')}`, stale: !s.agent.online };
  return { via: 'SSH', when: s.last_seen ? t('monitor.source.checked', { ago: ago(s.last_seen) }) : t('monitor.source.never'), stale: false };
}

const columns: Array<Column<FleetItem>> = [
  { id: 'name', header: t('monitor.table.server'), sort: (s) => s.name, cell: (s) => {
    const sys = systemSummary(s.os_info), sub = [s.purpose || s.environment, sys.name !== '-' ? sys.name : ''].filter(Boolean).join(' | ');
    return <><b>{s.name}</b><div className="lbl mono">{s.host}</div>{sub && <div className="lbl" title={s.os_info}>{sub}</div>}</>;
  } },
  { id: 'status', header: t('monitor.table.status'), sort: (s) => TONE_RANK[cellTone(s)], cell: (s) => { const [tone, label] = statusOf(s); return <Badge tone={tone}>{label}</Badge>; } },
  { id: 'alerts', header: t('monitor.table.alerts'), sort: (s) => s.counts.critical * 10_000 + s.counts.major * 100 + s.counts.minor, cell: (s) => {
    const c = s.counts;
    return c.critical || c.major || c.minor
      ? <div className="chiprow">{c.critical > 0 && <Badge tone="bad">{t('monitor.table.crit', { n: c.critical })}</Badge>}{c.major > 0 && <Badge tone="warn">{c.major} Major</Badge>}{c.minor > 0 && <Badge tone="info">{c.minor} Minor</Badge>}</div>
      : <span className="lbl">{t('monitor.table.incidents0')}</span>;
  } },
  { id: 'checks', header: t('monitor.table.checks'), sort: (s) => s.checks.total, cell: (s) => (s.checks.total ? <span>{s.checks.ok} <span className="lbl">{t('monitor.table.normalOf', { total: s.checks.total })}</span></span> : <span className="lbl">-</span>) },
  { id: 'source', header: t('monitor.table.source'), sort: (s) => s.agent?.last_seen ?? s.last_seen ?? 0, cell: (s) => { const x = sourceText(s); return <><b>{x.via}</b><div className="lbl" style={x.stale ? { color: 'var(--warn)' } : undefined}>{x.when}</div></>; } },
  { id: 'act', header: t('monitor.table.action'), className: 'act-col', cell: (s) => <div className="acts"><Link to={`/monitor/${s.id}`} className="icon-btn" aria-label={t('monitor.table.detailsOf', { name: s.name })} title={t('monitor.table.detailsTitle')} onClick={(e) => e.stopPropagation()}><IconUpRight size={15} aria-hidden /></Link></div> }
];

export function FleetTable({ servers, scope, onPick, resetKey }: { servers: FleetItem[]; scope: 'ALL' | number; onPick: (id: number) => void; resetKey: string }) {
  return (
    <DataGrid label={t('monitor.table.label')} rows={servers} columns={columns} rowKey={(s) => s.id} onRowClick={(s) => onPick(s.id)} rowClass={(s) => (s.id === scope ? 'sel' : undefined)}
      storageKey="aiops.fleet.size" defaultSize={25} defaultSort={{ id: 'status', dir: 'asc' }} resetKey={resetKey} empty={t('monitor.table.empty')} />
  );
}
