// Monitor semua server: pusat komando satu halaman bertema gelap. Atas: kepala halaman (status agen, cakupan, aksi), empat kartu tingkat (juga filter),
// dan kartu server. Bawah: aliran peringatan lintas server di kiri; laporan AI, pemeriksaan layanan, dan riwayat di kanan. Memilih satu server memfokuskan
// halaman ke server itu; rinci lengkapnya di /monitor/:id.
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { q, useAction } from '@/api/queries';
import type { FleetItem, Level } from '@/api/types';
import { Async } from '@/components/ui/Async';
import { Empty, Loading } from '@/components/ui/Layout';
import { IconGlobe, IconPulse, IconRefresh, IconServer, IconSpark, IconUpRight } from '@/components/icons';
import { post } from '@/lib/api';
import { FleetServers } from './FleetServersSection';
import { FleetSide } from './FleetSide';
import { FleetStream, type StreamMode } from './FleetStream';
import { LEVELS, LEVEL_TEXT, breakdownText, filterAlerts, fleetRows, fleetVerdict, levelCounts, scopeAlerts, type AckFilter, type Scope } from './fleetLogic';

const tag = (s: FleetItem): string => (s.counts.critical ? `[${s.counts.critical} Critical]` : s.counts.major ? `[${s.counts.major} Major]` : s.status === 'tidak terjangkau' ? '[Mati]' : s.open_alerts ? '[Peringatan]' : '[Sehat]');

function Body({ servers }: { servers: FleetItem[] }) {
  const alertsQ = useQuery(q.fleetAlerts('open'));
  const open = useMemo(() => alertsQ.data?.alerts ?? [], [alertsQ.data]);
  const [scope, setScope] = useState<Scope>('ALL');
  const [severity, setSeverity] = useState<Level | 'all'>('all');
  const [ack, setAck] = useState<AckFilter>('all');
  const [mode, setMode] = useState<StreamMode>('severity');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => fleetRows(servers), [servers]);
  const current = scope === 'ALL' ? null : rows.find((s) => s.id === scope) ?? null;
  const effScope: Scope = scope !== 'ALL' && !current ? 'ALL' : scope;      // server yang dipilih sudah dihapus: kembali ke semua
  const scoped = useMemo(() => scopeAlerts(open, effScope), [open, effScope]);
  const counts = useMemo(() => levelCounts(scoped), [scoped]);
  const shown = useMemo(() => filterAlerts(scoped, { severity, ack, query }), [scoped, severity, ack, query]);
  const verdict = fleetVerdict(effScope === 'ALL' ? rows : current ? [current] : [], scoped);
  const activeOpen = open.filter((a) => a.level !== 'info').length;

  const refresh = [['fleet'], ['servers'], ['overview']];
  const checkAll = useAction(() => post<{ total: number; ok: number; unreachable: number; failed: unknown[] }>('/api/fleet/check'), {
    invalidate: refresh, success: (r) => `${r.ok} server diperiksa${r.unreachable ? `, ${r.unreachable} tidak terjangkau` : ''}${r.failed.length ? `, ${r.failed.length} gagal` : ''}`
  });
  const checkOne = useAction((id: number) => post<{ ok: boolean }>(`/api/servers/${id}/check`), { invalidate: refresh, success: (r) => (r.ok ? 'Pemeriksaan selesai' : 'Server tidak terjangkau') });
  const correlate = useAction(() => post('/api/fleet/correlate'), { invalidate: [['fleet', 'correlation']], success: 'Korelasi diperbarui' });
  const pick = (id: number) => setScope(effScope === id ? 'ALL' : id);

  // Jangan tampilkan "semua sehat" selama peringatan belum datang: kosong karena belum dimuat bukan berarti tidak ada masalah.
  if (alertsQ.isPending) return <div className="gem"><Loading /></div>;
  if (alertsQ.isError && !alertsQ.data) return <div className="gem"><Empty>Gagal memuat peringatan: {(alertsQ.error as Error).message}. Status armada tidak bisa dinilai tanpa data ini.</Empty></div>;

  const agents = rows.filter((r) => r.agent), online = agents.filter((r) => r.agent?.online).length;
  const agentPill = !agents.length ? { cls: 'none', text: 'Belum ada agen terpasang' } : { cls: online === agents.length ? 'ok' : 'warn', text: `Agen: ${online} online dari ${agents.length} terpasang` };
  return (
    <div className="gem">
      <header className="ghead gpanel">
        <div className="gbrand">
          <div className="glogo"><IconPulse size={22} aria-hidden /></div>
          <div>
            <div className="row"><h1>Monitor Armada Server</h1><span className="gtag">{rows.length} server dipantau</span></div>
            <p>{verdict.headline} • Diperiksa lewat SSH dan agen • Cakupan: {effScope === 'ALL' ? `semua server (${rows.length})` : current?.name}</p>
          </div>
        </div>
        <div className="gactions">
          <span className={`glive ${agentPill.cls}`}><i aria-hidden />{agentPill.text}</span>
          <label className={`gscope${effScope === 'ALL' ? ' all' : ''}`}>
            {effScope === 'ALL' ? <IconGlobe size={16} aria-hidden /> : <IconServer size={16} aria-hidden />}
            <select aria-label="Cakupan server" value={effScope === 'ALL' ? 'ALL' : String(effScope)} onChange={(e) => setScope(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}>
              <option value="ALL">Scope: Semua server ({rows.length})</option>
              {rows.map((s) => <option key={s.id} value={s.id}>{s.name} {tag(s)}</option>)}
            </select>
          </label>
          {effScope === 'ALL'
            ? <button type="button" className="gbtn" disabled={checkAll.isPending} onClick={() => checkAll.mutateAsync()}><IconRefresh size={15} className={checkAll.isPending ? 'spin' : ''} aria-hidden />{checkAll.isPending ? `Memeriksa ${rows.length} server...` : 'Periksa semua server'}</button>
            : <><button type="button" className="gbtn" disabled={checkOne.isPending} onClick={() => checkOne.mutateAsync(effScope as number)}><IconRefresh size={15} className={checkOne.isPending ? 'spin' : ''} aria-hidden />Periksa server ini</button><Link className="gbtn" to={`/monitor/${effScope}`}><IconUpRight size={14} aria-hidden />Buka rincian server</Link></>}
          {effScope === 'ALL' && <button type="button" className="gbtn ai" disabled={correlate.isPending || activeOpen === 0} onClick={() => correlate.mutateAsync()} title={activeOpen === 0 ? 'Tidak ada peringatan aktif' : 'Memanggil model AI dan memakai token'}><IconSpark size={15} aria-hidden />{correlate.isPending ? 'Menganalisis...' : 'Analisis AI'}</button>}
        </div>
      </header>

      <section className="gsev" aria-label="Jumlah peringatan menurut tingkat">
        {LEVELS.map((l) => {
          const n = counts[l], T = LEVEL_TEXT[l];
          return (
            <button key={l} type="button" className={`gsevcard lv-${l}`} aria-pressed={severity === l} onClick={() => setSeverity(severity === l ? 'all' : l)}>
              <span className="gsev-hd"><span className="gsev-name"><i aria-hidden />{T.label} {l === 'info' ? '' : 'severity'}</span><span className="gsev-chip">{T.chip}</span></span>
              <span className="gsev-body"><b className="gsev-n">{n}</b><span><span className="gsev-t">{T.title}</span><span className="gsev-s">{T.sub}</span></span></span>
              <span className="gsev-ft">{breakdownText(scoped, l)}</span>
            </button>
          );
        })}
      </section>

      <FleetServers servers={rows} scope={effScope} onPick={pick} onAll={() => setScope('ALL')} />

      <div className="gmain">
        <div className="gmain-left">
          <FleetStream alerts={shown} total={scoped.length} counts={counts} scopeName={current?.name ?? null} mode={mode} setMode={setMode}
            severity={severity} setSeverity={setSeverity} ack={ack} setAck={setAck} query={query} setQuery={setQuery} onScope={(id) => setScope(id)} />
        </div>
        <FleetSide openCount={activeOpen} />
      </div>

    </div>
  );
}

export function FleetPage() {
  const fleet = useQuery(q.fleet());
  return <Async query={fleet}>{(d) => (d.servers.length ? <Body servers={d.servers} /> : <Empty>Belum ada server. Tambahkan di menu Server.</Empty>)}</Async>;
}
