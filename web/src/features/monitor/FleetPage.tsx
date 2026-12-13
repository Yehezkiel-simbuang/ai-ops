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
import { t } from '@/i18n';
import { post } from '@/lib/api';
import { FleetTable } from './FleetTable';
import { FleetSide } from './FleetSide';
import { FleetStream, type StreamMode } from './FleetStream';
import { LEVELS, LEVEL_TEXT, breakdownText, filterAlerts, fleetRows, fleetVerdict, levelCounts, needsLook, scopeAlerts, type AckFilter, type Scope } from './fleetLogic';

const tag = (s: FleetItem): string => (s.counts.critical ? `[${s.counts.critical} Critical]` : s.counts.major ? `[${s.counts.major} Major]` : s.status === 'tidak terjangkau' ? `[${t('monitor.table.dead')}]` : s.open_alerts ? `[${t('monitor.table.alerts')}]` : `[${t('monitor.table.healthy')}]`);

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
    invalidate: refresh, success: (r) => `${t('monitor.fleet.checked', { n: r.ok })}${r.unreachable ? t('monitor.fleet.unreachable', { n: r.unreachable }) : ''}${r.failed.length ? t('monitor.fleet.failed', { n: r.failed.length }) : ''}`
  });
  const checkOne = useAction((id: number) => post<{ ok: boolean }>(`/api/servers/${id}/check`), { invalidate: refresh, success: (r) => (r.ok ? t('monitor.check.done') : t('monitor.check.unreachable')) });
  const correlate = useAction(() => post('/api/fleet/correlate'), { invalidate: [['fleet', 'correlation']], success: t('monitor.corr.updated') });
  const pick = (id: number) => setScope(effScope === id ? 'ALL' : id);

  // Jangan tampilkan "semua sehat" selama peringatan belum datang: kosong karena belum dimuat bukan berarti tidak ada masalah.
  if (alertsQ.isPending) return <div className="gem"><Loading /></div>;
  if (alertsQ.isError && !alertsQ.data) return <div className="gem"><Empty>{t('monitor.fleet.loadFail', { msg: (alertsQ.error as Error).message })}</Empty></div>;

  const agents = rows.filter((r) => r.agent), online = agents.filter((r) => r.agent?.online).length;
  const agentPill = !agents.length ? { cls: 'none', text: t('monitor.fleet.noAgents') } : { cls: online === agents.length ? 'ok' : 'warn', text: t('monitor.fleet.agents', { online, total: agents.length }) };
  const needle = text.trim().toLowerCase(), filtered = !!(needle || onlyBad);
  const listed = rows.filter((r) => (!onlyBad || needsLook(r)) && (!needle || `${r.name} ${r.host} ${r.environment} ${r.location} ${r.purpose} ${r.tags.join(' ')}`.toLowerCase().includes(needle)));
  return (
    <div className="gem">
      <div className="datacard">
        <div className="databar">
          <h1><IconPulse size={16} aria-hidden />{t('monitor.title')}<span className="count">{filtered ? `${listed.length}/${rows.length}` : rows.length}</span></h1>
          <label className="searchbox"><IconSearch size={14} aria-hidden /><input type="search" aria-label={t('monitor.fleet.searchLabel')} placeholder={t('monitor.fleet.searchPh')} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <select aria-label={t('monitor.fleet.viewFilter')} className={onlyBad ? 'on' : ''} value={onlyBad ? 'bad' : ''} onChange={(e) => setOnlyBad(e.target.value === 'bad')}><option value="">{t('monitor.fleet.allServers')}</option><option value="bad">{t('monitor.fleet.onlyBad')}</option></select>
          <select aria-label={t('monitor.fleet.scopeAria')} className={effScope === 'ALL' ? '' : 'on'} value={effScope === 'ALL' ? 'ALL' : String(effScope)} onChange={(e) => setScope(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}>
            <option value="ALL">{t('monitor.fleet.scopeAll', { n: rows.length })}</option>
            {rows.map((s) => <option key={s.id} value={s.id}>{s.name} {tag(s)}</option>)}
          </select>
          {filtered && <Button icon={IconClose} onClick={() => { setText(''); setOnlyBad(false); }}>{t('monitor.fleet.reset')}</Button>}
          <div className="grow" />
          {effScope === 'ALL'
            ? <Button icon={IconRefresh} disabled={checkAll.isPending} onClick={() => checkAll.mutateAsync()}>{checkAll.isPending ? t('monitor.fleet.checking', { n: rows.length }) : t('monitor.fleet.checkAll')}</Button>
            : <><Button icon={IconRefresh} disabled={checkOne.isPending} onClick={() => checkOne.mutateAsync(effScope as number)}>{t('monitor.fleet.checkOne')}</Button><Link className="btn-link" to={`/monitor/${effScope}`}><IconUpRight size={14} aria-hidden />{t('monitor.fleet.openDetail')}</Link></>}
          {effScope === 'ALL' && <Button primary icon={IconSpark} disabled={correlate.isPending || activeOpen === 0} title={activeOpen === 0 ? t('monitor.ai.noAlerts') : t('monitor.ai.tokens')} onClick={() => correlate.mutateAsync()}>{correlate.isPending ? t('monitor.ai.running') : t('monitor.ai.button')}</Button>}
        </div>
        <div className={`fleetstrip v-${verdict.verdict}`} role="status"><i aria-hidden /><b>{verdict.headline}</b><span className="lbl">{effScope === 'ALL' ? t('monitor.fleet.stripAll') : current?.name}{t('monitor.fleet.stripVia')}</span><div className="grow" /><span className={`glive ${agentPill.cls}`}><i aria-hidden />{agentPill.text}</span></div>

        <section className="gsev" aria-label={t('monitor.fleet.sevAria')}>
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
  return <Async query={fleet}>{(d) => (d.servers.length ? <Body servers={d.servers} /> : <Empty>{t('monitor.fleet.empty')}</Empty>)}</Async>;
}
