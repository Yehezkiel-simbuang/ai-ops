// Aliran peringatan lintas server (tema gelap): judul + jumlah aktif, pil tingkat, lalu baris insiden berisi lencana tingkat, chip server, judul, sumber, waktu,
// tombol "tandai dilihat", dan blok payload. Minor yang banyak diringkas jadi satu baris. Bisa diurut menurut tingkat atau dikelompokkan per server.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction } from '@/api/queries';
import type { FleetAlert, Level } from '@/api/types';
import { Empty } from '@/components/ui/Layout';
import { IconBoxes, IconCheckAll, IconListFilter, IconSearch } from '@/components/icons';
import { post } from '@/lib/api';
import { ago, dateTime } from '@/lib/format';
import { LEVELS, groupByServer, withMinorDigest, type AckFilter, type SevCounts } from './fleetLogic';
import { GemLevel } from './fleetParts';

export type StreamMode = 'severity' | 'server';
const PAGE = 40;
const FILTER_LABEL: Record<Level, string> = { critical: 'Critical', major: 'Major', minor: 'Minor', info: 'Informational' };

/** Blok isi peringatan. Dari agen disebut "payload agen"; dari pemeriksaan lewat SSH cukup "rincian". */
function Payload({ a, children }: { a: FleetAlert; children?: React.ReactNode }) {
  if (!a.detail) return null;
  return <div className="gpayload"><b>{a.source === 'agent' ? 'PAYLOAD AGEN:' : 'RINCIAN:'}</b><code>{a.detail}</code>{children}</div>;
}

function AckButton({ a, onAck, label = 'Tandai dilihat' }: { a: FleetAlert; onAck: (id: number) => void; label?: string }) {
  return a.acked ? <span className="gseen">Sudah dilihat</span> : <button type="button" className="gbtn sm" onClick={() => onAck(a.id)}>{label}</button>;
}

function AlertRow({ a, onScope, onAck }: { a: FleetAlert; onScope: (id: number) => void; onAck: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`galert lv-${a.level}${a.acked ? ' seen' : ''}`}>
      <div className="gev-top">
        <GemLevel level={a.level} />
        <button type="button" className="gserver" title={`Tampilkan hanya ${a.server_name} (${a.host})`} onClick={() => onScope(a.server_id)}>{a.server_name}</button>
        <b className="galert-title" onClick={() => setOpen(!open)}>{a.title}</b>
        <span className="gev-meta mono">{a.source || 'cek'} • #{a.id}</span>
        <span className="gtime">{ago(a.ts)}</span>
        <AckButton a={a} onAck={onAck} />
      </div>
      <Payload a={a}><button type="button" className="glink" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Tutup' : 'Selengkapnya'}</button></Payload>
      {!a.detail && <button type="button" className="glink" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Tutup' : 'Selengkapnya'}</button>}
      {open && (
        <div className="galert-more">
          <dl>
            <div><dt>Server</dt><dd><Link to={`/monitor/${a.server_id}`}>{a.server_name}</Link> ({a.host})</dd></div>
            <div><dt>Terdeteksi</dt><dd>{dateTime(a.ts)} ({ago(a.ts)})</dd></div>
            <div><dt>Rincian</dt><dd>{a.detail || '-'}</dd></div>
            <div><dt>Kunci pemeriksaan</dt><dd className="mono">{a.key}</dd></div>
            <div><dt>Sumber</dt><dd>{a.source || '-'}</dd></div>
          </dl>
        </div>
      )}
    </div>
  );
}

/** Beberapa Minor diringkas jadi satu baris; "Buka N minor" menampilkan masing-masing. */
function MinorDigest({ alerts, onScope, onAck }: { alerts: FleetAlert[]; onScope: (id: number) => void; onAck: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  const per = new Map<string, number>();
  for (const a of alerts) per.set(a.server_name, (per.get(a.server_name) ?? 0) + 1);
  const titles = [...new Set(alerts.map((a) => a.title))], newest = Math.max(...alerts.map((a) => a.ts));
  return (
    <div className="galert lv-minor gdigest">
      <div className="gev-top">
        <GemLevel level="minor" />
        <span className="gserver static">{per.size === 1 ? [...per.keys()][0] : `${per.size} server`}</span>
        <b className="gdigest-title">{alerts.length} insiden minor: {titles.slice(0, 3).join(', ')}{titles.length > 3 ? `, +${titles.length - 3} lainnya` : ''}</b>
        <span className="gev-meta mono">ringkasan • {alerts.length} peringatan</span>
        <span className="gtime">{ago(newest)}</span>
        <button type="button" className="gbtn sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Tutup minor' : `Buka ${alerts.length} minor`}</button>
      </div>
      <div className="gpayload"><b>RINGKASAN:</b><code>Mencakup {[...per].map(([n, c]) => `${c} minor di ${n}`).join(' & ')}</code></div>
      {open && <div className="gdigest-list">{alerts.map((a) => <AlertRow key={a.id} a={a} onScope={onScope} onAck={onAck} />)}</div>}
    </div>
  );
}

interface Props {
  alerts: FleetAlert[];                    // sudah disaring (cakupan, tingkat, pencarian, status dilihat)
  total: number;                           // jumlah dalam cakupan sebelum disaring
  counts: SevCounts;                       // hitungan tingkat dalam cakupan
  scopeName: string | null;
  mode: StreamMode; setMode: (m: StreamMode) => void;
  severity: Level | 'all'; setSeverity: (s: Level | 'all') => void;
  ack: AckFilter; setAck: (a: AckFilter) => void;
  query: string; setQuery: (q: string) => void;
  onScope: (serverId: number) => void;
}

export function FleetStream({ alerts, total, counts, scopeName, mode, setMode, severity, setSeverity, ack, setAck, query, setQuery, onScope }: Props) {
  const [limit, setLimit] = useState(PAGE);
  const refresh = [['fleet'], ['servers'], ['overview']];
  const ackOne = useAction((id: number) => post(`/api/alerts/${id}/ack`), { invalidate: refresh });
  const ackAll = useAction((ids: number[]) => post<{ acked: number }>('/api/fleet/ack', { ids }), { invalidate: refresh, success: (r) => `${r.acked} peringatan ditandai sudah dilihat` });
  const unseenShown = alerts.filter((a) => !a.acked);
  const shown = alerts.slice(0, limit), groups = mode === 'server' ? groupByServer(shown) : [];
  const active = counts.critical + counts.major + counts.minor;
  const onAck = (id: number) => { void ackOne.mutateAsync(id); };
  // Minor diringkas hanya saat melihat semua tingkat; kalau pengguna sengaja memilih Minor, tampilkan satu per satu.
  const items = withMinorDigest(shown, severity === 'all');

  return (
    <section className="gstream gpanel" aria-label="Peringatan">
      <div className="gstream-hd">
        <div>
          <h2>{scopeName ? `Perlu ditangani di ${scopeName} (${active} aktif)` : `Perlu ditangani — stream insiden lintas server (${active} aktif)`}</h2>
          <p>Diurutkan berdasarkan tingkat keparahan tertinggi (Critical &gt; Major &gt; Minor &gt; Informational). Catatan penyelesaian ada di <Link to="/insiden">Insiden</Link>.</p>
        </div>
        <div className="gfilters" role="group" aria-label="Tingkat">
          <button type="button" className="gfp" aria-pressed={severity === 'all'} onClick={() => setSeverity('all')}>Semua ({counts.all})</button>
          {LEVELS.map((l) => <button key={l} type="button" className="gfp" aria-pressed={severity === l} onClick={() => setSeverity(severity === l ? 'all' : l)}>{FILTER_LABEL[l]} ({counts[l]})</button>)}
        </div>
      </div>
      <div className="gstream-tools">
        <label className="gsearch"><IconSearch size={15} aria-hidden /><input type="search" aria-label="Cari peringatan" placeholder="Cari judul, rincian, nama atau alamat server" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <span className="gfilters" role="group" aria-label="Status dilihat">
          <button type="button" className="gfp" aria-pressed={ack === 'unacked'} onClick={() => setAck(ack === 'unacked' ? 'all' : 'unacked')}>Perlu ditangani ({counts.unacked})</button>
          <button type="button" className="gfp" aria-pressed={ack === 'acked'} onClick={() => setAck(ack === 'acked' ? 'all' : 'acked')}>Sudah dilihat ({counts.all - counts.unacked})</button>
        </span>
        <span className="gseg" role="group" aria-label="Pengelompokan">
          <button type="button" aria-pressed={mode === 'severity'} onClick={() => setMode('severity')}><IconListFilter size={14} aria-hidden />Urut tingkat</button>
          <button type="button" aria-pressed={mode === 'server'} onClick={() => setMode('server')}><IconBoxes size={14} aria-hidden />Per server</button>
        </span>
        <button type="button" className="gbtn sm" disabled={!unseenShown.length || ackAll.isPending} onClick={() => ackAll.mutateAsync(unseenShown.map((a) => a.id))}><IconCheckAll size={14} aria-hidden />Tandai semua sudah dilihat{unseenShown.length ? ` (${unseenShown.length})` : ''}</button>
        <span className="gcount">{alerts.length} dari {total}</span>
      </div>

      {!alerts.length ? <Empty>{total ? 'Tidak ada peringatan yang cocok dengan penyaringan ini.' : 'Tidak ada peringatan terbuka. Semua berjalan normal.'}</Empty>
        : mode === 'severity'
          ? <div className="glist">{items.map((it) => it.kind === 'digest'
            ? <MinorDigest key="digest" alerts={it.alerts} onScope={onScope} onAck={onAck} />
            : <AlertRow key={it.alert.id} a={it.alert} onScope={onScope} onAck={onAck} />)}</div>
          : groups.map((g) => (
            <div key={g.id} className="ggroup">
              <h3><Link to={`/monitor/${g.id}`}>{g.name}</Link> <span className="lbl">{g.host} | {g.items.length} peringatan</span></h3>
              <div className="glist">{g.items.map((a) => <AlertRow key={a.id} a={a} onScope={onScope} onAck={onAck} />)}</div>
            </div>
          ))}
      {alerts.length > limit && <button type="button" className="gbtn gmore" onClick={() => setLimit(limit + PAGE)}>Tampilkan {Math.min(PAGE, alerts.length - limit)} lagi ({alerts.length - limit} tersisa)</button>}
    </section>
  );
}
