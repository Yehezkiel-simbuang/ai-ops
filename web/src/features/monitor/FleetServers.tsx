// Kartu server (nama + tag tingkat, alamat dan OS, peran, chip hitungan, waktu terakhir terlihat) atau kotak kecil untuk armada besar.
// Klik kartu memfokuskan halaman ke server itu; tautan "Rincian" membuka halaman rinci server.
import { Link } from 'react-router-dom';
import type { FleetItem } from '@/api/types';
import { Empty } from '@/components/ui/Layout';
import { ago } from '@/lib/format';
import { rank } from '@/lib/levels';
import { needsLook } from './fleetLogic';

const STATUS_TEXT = { ok: 'Sehat', peringatan: 'Peringatan', 'tidak terjangkau': 'Tidak terjangkau', belum: 'Belum diperiksa' } as const;
export const cellTone = (r: FleetItem): string => (r.status === 'tidak terjangkau' || (r.top && rank(r.top.level) >= 4) ? 'crit' : r.top && rank(r.top.level) >= 3 ? 'major' : r.status === 'belum' && !r.open_alerts ? 'none' : needsLook(r) ? 'minor' : 'ok');
const LV: Record<string, string> = { crit: 'lv-critical', major: 'lv-major', minor: 'lv-minor', ok: 'lv-ok', none: 'lv-none' };

/** Tag di pojok kartu: tingkat terparah, atau MATI / SEHAT / BELUM DIPERIKSA. */
function cardTag(s: FleetItem, tone: string): string {
  if (s.status === 'tidak terjangkau') return 'MATI';
  return ({ crit: 'CRITICAL', major: 'MAJOR', minor: s.top?.level === 'minor' ? 'MINOR' : 'PERIKSA', ok: 'SEHAT', none: 'BELUM DIPERIKSA' } as Record<string, string>)[tone] ?? '';
}

/** Baris terakhir kartu: untuk server beragen, kapan agen terakhir mengirim; selain itu kapan terakhir diperiksa lewat SSH. */
function lastSeenText(s: FleetItem): string {
  if (s.agent?.last_seen) return `Push terakhir: ${ago(s.agent.last_seen)}${s.agent.online ? '' : ' (agen offline)'}`;
  return s.last_seen ? `Diperiksa ${ago(s.last_seen)}` : 'Belum pernah diperiksa';
}

export function ServerCard({ s, selected, dim, onPick }: { s: FleetItem; selected: boolean; dim: boolean; onPick: (id: number) => void }) {
  const c = s.counts, tone = cellTone(s), noAlert = !c.critical && !c.major && !c.minor, role = s.purpose || s.environment;
  return (
    <div className={`gcard t-${tone} ${LV[tone]}${selected ? ' sel' : ''}${dim ? ' dim' : ''}`} onClick={() => onPick(s.id)}>
      <div className="gcard-hd">
        <button type="button" className="gcard-name" aria-pressed={selected} aria-label={`${selected ? 'Batalkan fokus' : 'Fokus ke'} ${s.name}`} onClick={(e) => { e.stopPropagation(); onPick(s.id); }}>{s.name}</button>
        <span className="gcard-tag">{cardTag(s, tone)}</span>
      </div>
      <div className="gcard-sub"><span className="mono">{s.host}</span>{s.os_info && <><span>•</span><span>{s.os_info}</span></>}</div>
      {role && <div className="gcard-role">{role}</div>}
      <div className="gchips">
        {c.critical > 0 && <span className="gchip2 lv-critical">{c.critical} Crit</span>}
        {c.major > 0 && <span className="gchip2 lv-major">{c.major} Major</span>}
        {c.minor > 0 && <span className="gchip2 lv-minor">{c.minor} Minor</span>}
        {noAlert && <span className="gchip2 lv-info">0 insiden</span>}
        {s.checks.ok > 0 && <span className="gchip2 lv-ok">{s.checks.ok} Normal</span>}
      </div>
      <div className="gcard-ft">
        <span className="gcard-os"><i className="gcard-dot" aria-hidden />{lastSeenText(s)}</span>
        <Link to={`/monitor/${s.id}`} onClick={(e) => e.stopPropagation()}>Rincian &rsaquo;</Link>
      </div>
      <span className="gcard-hint">{selected ? '✓ Difilter' : 'Klik untuk filter'}</span>
    </div>
  );
}

export function ServerCell({ s, selected, onPick }: { s: FleetItem; selected: boolean; onPick: (id: number) => void }) {
  const mark = needsLook(s) ? '!' : s.status === 'belum' ? '?' : '', label = `${s.name}, ${STATUS_TEXT[s.status]}${s.top ? `, ${s.top.title}` : ''}`;
  return (
    <button type="button" className={`gcell t-${cellTone(s)}${selected ? ' sel' : ''}`} aria-pressed={selected} title={label} aria-label={label} onClick={() => onPick(s.id)}>
      <span className="mk">{mark}</span><span className="nm">{s.name}</span>
    </button>
  );
}

export function ServerGrid({ servers, view, scope, onPick }: { servers: FleetItem[]; view: 'kartu' | 'kotak'; scope: 'ALL' | number; onPick: (id: number) => void }) {
  if (!servers.length) return <Empty>Tidak ada server yang cocok.</Empty>;
  return view === 'kartu'
    ? <div className="gcards">{servers.map((s) => <ServerCard key={s.id} s={s} selected={scope === s.id} dim={scope !== 'ALL' && scope !== s.id} onPick={onPick} />)}</div>
    : <div className="gcells">{servers.map((s) => <ServerCell key={s.id} s={s} selected={scope === s.id} onPick={onPick} />)}</div>;
}
