// Aliran peringatan lintas server (tema gelap): judul + jumlah aktif, pil tingkat, lalu baris insiden berisi lencana tingkat, chip server, judul, sumber, waktu,
// tombol "tandai dilihat", dan blok payload. Minor yang banyak diringkas jadi satu baris. Bisa diurut menurut tingkat atau dikelompokkan per server.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction } from '@/api/queries';
import type { FleetAlert, Level } from '@/api/types';
import { Empty } from '@/components/ui/Layout';
import { IconBoxes, IconCheckAll, IconListFilter, IconSearch } from '@/components/icons';
import { post } from '@/lib/api';
import { t } from '@/i18n';
import { ago, dateTime } from '@/lib/format';
import { LEVELS, groupByServer, withMinorDigest, type AckFilter, type SevCounts } from './fleetLogic';
import { GemLevel } from './fleetParts';

export type StreamMode = 'severity' | 'server';
const PAGE = 40;
const FILTER_LABEL: Record<Level, string> = { critical: 'Critical', major: 'Major', minor: 'Minor', info: 'Informational' };

/** Blok isi peringatan. Dari agen disebut "payload agen"; dari pemeriksaan lewat SSH cukup "rincian". */
function Payload({ a, children }: { a: FleetAlert; children?: React.ReactNode }) {
  if (!a.detail) return null;
  return <div className="gpayload"><b>{a.source === 'agent' ? t('monitor.stream.payloadAgent') : t('monitor.stream.detail')}</b><code>{a.detail}</code>{children}</div>;
}

function AckButton({ a, onAck, label = t('monitor.stream.ack') }: { a: FleetAlert; onAck: (id: number) => void; label?: string }) {
  return a.acked ? <span className="gseen">{t('monitor.stream.seen')}</span> : <button type="button" className="gbtn sm" onClick={() => onAck(a.id)}>{label}</button>;
}

function AlertRow({ a, onScope, onAck }: { a: FleetAlert; onScope: (id: number) => void; onAck: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`galert lv-${a.level}${a.acked ? ' seen' : ''}`}>
      <div className="gev-top">
        <GemLevel level={a.level} />
        <button type="button" className="gserver" title={t('monitor.stream.only', { name: a.server_name, host: a.host })} onClick={() => onScope(a.server_id)}>{a.server_name}</button>
        <b className="galert-title" onClick={() => setOpen(!open)}>{a.title}</b>
        <span className="gev-meta mono">{a.source || t('monitor.stream.check')} • #{a.id}</span>
        <span className="gtime">{ago(a.ts)}</span>
        <AckButton a={a} onAck={onAck} />
      </div>
      <Payload a={a}><button type="button" className="glink" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t('monitor.stream.close') : t('monitor.stream.more')}</button></Payload>
      {!a.detail && <button type="button" className="glink" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t('monitor.stream.close') : t('monitor.stream.more')}</button>}
      {open && (
        <div className="galert-more">
          <dl>
            <div><dt>{t('monitor.stream.dtServer')}</dt><dd><Link to={`/monitor/${a.server_id}`}>{a.server_name}</Link> ({a.host})</dd></div>
            <div><dt>{t('monitor.stream.dtDetected')}</dt><dd>{dateTime(a.ts)} ({ago(a.ts)})</dd></div>
            <div><dt>{t('monitor.stream.dtDetail')}</dt><dd>{a.detail || '-'}</dd></div>
            <div><dt>{t('monitor.stream.dtKey')}</dt><dd className="mono">{a.key}</dd></div>
            <div><dt>{t('monitor.stream.dtSource')}</dt><dd>{a.source || '-'}</dd></div>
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
        <span className="gserver static">{per.size === 1 ? [...per.keys()][0] : t('monitor.stream.nServers', { n: per.size })}</span>
        <b className="gdigest-title">{t('monitor.stream.minorTitle', { n: alerts.length, titles: titles.slice(0, 3).join(', ') })}{titles.length > 3 ? t('monitor.stream.minorMore', { n: titles.length - 3 }) : ''}</b>
        <span className="gev-meta mono">{t('monitor.stream.digest', { n: alerts.length })}</span>
        <span className="gtime">{ago(newest)}</span>
        <button type="button" className="gbtn sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t('monitor.stream.closeMinor') : t('monitor.stream.openMinor', { n: alerts.length })}</button>
      </div>
      <div className="gpayload"><b>{t('monitor.stream.summaryLabel')}</b><code>{t('monitor.stream.covers', { list: [...per].map(([n, c]) => t('monitor.stream.minorOn', { n: c, name: n })).join(' & ') })}</code></div>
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
  const ackAll = useAction((ids: number[]) => post<{ acked: number }>('/api/fleet/ack', { ids }), { invalidate: refresh, success: (r) => t('monitor.stream.ackedToast', { n: r.acked }) });
  const unseenShown = alerts.filter((a) => !a.acked);
  const shown = alerts.slice(0, limit), groups = mode === 'server' ? groupByServer(shown) : [];
  const active = counts.critical + counts.major + counts.minor;
  const onAck = (id: number) => { void ackOne.mutateAsync(id); };
  // Minor diringkas hanya saat melihat semua tingkat; kalau pengguna sengaja memilih Minor, tampilkan satu per satu.
  const items = withMinorDigest(shown, severity === 'all');

  return (
    <section className="gstream gpanel" aria-label={t('monitor.stream.aria')}>
      <div className="gstream-hd">
        <div>
          <h2>{scopeName ? t('monitor.stream.headScope', { name: scopeName, n: active }) : t('monitor.stream.headAll', { n: active })}</h2>
          <p>{t('monitor.stream.orderA')}<Link to="/insiden">{t('monitor.stream.incidents')}</Link>{t('monitor.stream.orderB')}</p>
        </div>
        <div className="gfilters" role="group" aria-label={t('monitor.stream.levelAria')}>
          <button type="button" className="gfp" aria-pressed={severity === 'all'} onClick={() => setSeverity('all')}>{t('monitor.stream.all', { n: counts.all })}</button>
          {LEVELS.map((l) => <button key={l} type="button" className="gfp" aria-pressed={severity === l} onClick={() => setSeverity(severity === l ? 'all' : l)}>{FILTER_LABEL[l]} ({counts[l]})</button>)}
        </div>
      </div>
      <div className="gstream-tools">
        <label className="gsearch"><IconSearch size={15} aria-hidden /><input type="search" aria-label={t('monitor.stream.searchLabel')} placeholder={t('monitor.stream.searchPh')} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        <span className="gfilters" role="group" aria-label={t('monitor.stream.seenAria')}>
          <button type="button" className="gfp" aria-pressed={ack === 'unacked'} onClick={() => setAck(ack === 'unacked' ? 'all' : 'unacked')}>{t('monitor.stream.unacked', { n: counts.unacked })}</button>
          <button type="button" className="gfp" aria-pressed={ack === 'acked'} onClick={() => setAck(ack === 'acked' ? 'all' : 'acked')}>{t('monitor.stream.seenCount', { n: counts.all - counts.unacked })}</button>
        </span>
        <span className="gseg" role="group" aria-label={t('monitor.stream.groupAria')}>
          <button type="button" aria-pressed={mode === 'severity'} onClick={() => setMode('severity')}><IconListFilter size={14} aria-hidden />{t('monitor.stream.byLevel')}</button>
          <button type="button" aria-pressed={mode === 'server'} onClick={() => setMode('server')}><IconBoxes size={14} aria-hidden />{t('monitor.stream.byServer')}</button>
        </span>
        <button type="button" className="gbtn sm" disabled={!unseenShown.length || ackAll.isPending} onClick={() => ackAll.mutateAsync(unseenShown.map((a) => a.id))}><IconCheckAll size={14} aria-hidden />{t('monitor.stream.ackAll')}{unseenShown.length ? ` (${unseenShown.length})` : ''}</button>
        <span className="gcount">{t('monitor.stream.countOf', { n: alerts.length, total })}</span>
      </div>

      {!alerts.length ? <Empty>{total ? t('monitor.stream.noMatch') : t('monitor.stream.noOpen')}</Empty>
        : mode === 'severity'
          ? <div className="glist">{items.map((it) => it.kind === 'digest'
            ? <MinorDigest key="digest" alerts={it.alerts} onScope={onScope} onAck={onAck} />
            : <AlertRow key={it.alert.id} a={it.alert} onScope={onScope} onAck={onAck} />)}</div>
          : groups.map((g) => (
            <div key={g.id} className="ggroup">
              <h3><Link to={`/monitor/${g.id}`}>{g.name}</Link> <span className="lbl">{g.host} | {t('monitor.stream.groupAlerts', { n: g.items.length })}</span></h3>
              <div className="glist">{g.items.map((a) => <AlertRow key={a.id} a={a} onScope={onScope} onAck={onAck} />)}</div>
            </div>
          ))}
      {alerts.length > limit && <button type="button" className="gbtn gmore" onClick={() => setLimit(limit + PAGE)}>{t('monitor.stream.showMore', { n: Math.min(PAGE, alerts.length - limit), rest: alerts.length - limit })}</button>}
    </section>
  );
}
