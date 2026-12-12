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
import { IconClose, IconPulse, IconRefresh, IconSearch, IconSpark, IconUpRight } from '@/components/icons';
import { Button } from '@/components/ui/Button';
import { post } from '@/lib/api';
import { FleetTable } from './FleetTable';
import { FleetSide } from './FleetSide';
import { FleetStream, type StreamMode } from './FleetStream';
import { LEVELS, LEVEL_TEXT, breakdownText, filterAlerts, fleetRows, fleetVerdict, levelCounts, needsLook, scopeAlerts, type AckFilter, type Scope } from './fleetLogic';

const tag = (s: FleetItem): string => (s.counts.critical ? `[${s.counts.critical} Critical]` : s.counts.major ? `[${s.counts.major} Major]` : s.status === 'tidak terjangkau' ? '[Mati]' : s.open_alerts ? '[Peringatan]' : '[Sehat]');

function Body({ servers }: { servers: FleetItem[] }) {
  const alertsQ = useQuery(q.fleetAlerts('open'));
  const open = useMemo(() => alertsQ.data?.alerts ?? [], [alertsQ.data]);
  const [scope, setScope] = useState<Scope>('ALL');
  const [severity, setSeverity] = useState<Level | 'all'>('all');
  const [ack, setAck] = useState<AckFilter>('all');
  const [mode, setMode] = useState<StreamMode>('severity');
  const [query, setQuery] = useState(''), [text, setText] = useState(''), [onlyBad, setOnlyBad] = useState(false);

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
  const needle = text.trim().toLowerCase(), filtered = !!(needle || onlyBad);
  const listed = rows.filter((r) => (!onlyBad || needsLook(r)) && (!needle || `${r.name} ${r.host} ${r.environment} ${r.location} ${r.purpose} ${r.tags.join(' ')}`.toLowerCase().includes(needle)));
  return (
    <div className="gem">
      <div className="datacard">
        <div className="databar">
          <h1><IconPulse size={16} aria-hidden />Monitor<span className="count">{filtered ? `${listed.length}/${rows.length}` : rows.length}</span></h1>
          <label className="searchbox"><IconSearch size={14} aria-hidden /><input type="search" aria-label="Cari server" placeholder="Cari nama, alamat, lingkungan, atau peran" value={text} onChange={(e) => setText(e.target.value)} /></label>
          <select aria-label="Filter tampilan" className={onlyBad ? 'on' : ''} value={onlyBad ? 'bad' : ''} onChange={(e) => setOnlyBad(e.target.value === 'bad')}><option value="">Semua server</option><option value="bad">Hanya yang perlu dilihat</option></select>
          <select aria-label="Cakupan server" className={effScope === 'ALL' ? '' : 'on'} value={effScope === 'ALL' ? 'ALL' : String(effScope)} onChange={(e) => setScope(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}>
            <option value="ALL">Cakupan: Semua server ({rows.length})</option>
            {rows.map((s) => <option key={s.id} value={s.id}>{s.name} {tag(s)}</option>)}
          </select>
          {filtered && <Button icon={IconClose} onClick={() => { setText(''); setOnlyBad(false); }}>Reset</Button>}
          <div className="grow" />
          {effScope === 'ALL'
            ? <Button icon={IconRefresh} disabled={checkAll.isPending} onClick={() => checkAll.mutateAsync()}>{checkAll.isPending ? `Memeriksa ${rows.length} server...` : 'Periksa semua server'}</Button>
            : <><Button icon={IconRefresh} disabled={checkOne.isPending} onClick={() => checkOne.mutateAsync(effScope as number)}>Periksa server ini</Button><Link className="btn-link" to={`/monitor/${effScope}`}><IconUpRight size={14} aria-hidden />Buka rincian server</Link></>}
          {effScope === 'ALL' && <Button primary icon={IconSpark} disabled={correlate.isPending || activeOpen === 0} title={activeOpen === 0 ? 'Tidak ada peringatan aktif' : 'Memanggil model AI dan memakai token'} onClick={() => correlate.mutateAsync()}>{correlate.isPending ? 'Menganalisis...' : 'Analisis AI'}</Button>}
        </div>
        <div className={`fleetstrip v-${verdict.verdict}`} role="status"><i aria-hidden /><b>{verdict.headline}</b><span className="lbl">{effScope === 'ALL' ? 'semua server' : current?.name} | diperiksa lewat SSH dan agen</span><div className="grow" /><span className={`glive ${agentPill.cls}`}><i aria-hidden />{agentPill.text}</span></div>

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

        <FleetTable servers={listed} scope={effScope} onPick={pick} resetKey={`${needle}|${onlyBad}`} />
      </div>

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
