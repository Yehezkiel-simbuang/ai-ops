// Monitor satu server, disusun menurut prioritas: vonis keseluruhan, masalah yang perlu ditangani, lalu rincian yang dilipat.
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { q, useAction } from '@/api/queries';
import type { MonitorView } from '@/api/types';
import { LevelBadge, ServerStatusBadge } from '@/components/StatusBadges';
import { VerdictBanner } from '@/components/VerdictBanner';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Fold } from '@/components/ui/Fold';
import { Empty, Item, List, PageHead, Section } from '@/components/ui/Layout';
import { IconBell, IconBulb, IconPulse, IconRefresh } from '@/components/icons';
import { t } from '@/i18n';
import { post } from '@/lib/api';
import { ago, dateTime } from '@/lib/format';
import { toast } from '@/lib/toast';
import { ChecksPanel } from './ChecksPanel';
import { isProblem, summarize, type Problem } from './health';

function ProblemList({ items, onAck }: { items: Problem[]; onAck: (alertId: number) => unknown }) {
  return (
    <List>{items.map((p) => (
      <Item key={p.id} top title={p.title} sub={[`${p.detail}${p.ts ? ` | ${ago(p.ts)}` : ''}`]}>
        <LevelBadge level={p.level} />
        {p.unconfirmed && <Badge tone="mute">{t('monitor.page.unconfirmed')}</Badge>}
        {p.alertId !== undefined && !p.acked && <Button onClick={() => onAck(p.alertId!)}>{t('monitor.stream.ack')}</Button>}
        {p.acked && <Badge tone="mute">{t('monitor.page.seenBadge')}</Badge>}
      </Item>
    ))}</List>
  );
}

function MonitorBody({ id, d }: { id: number; d: MonitorView }) {
  const s = d.server, refresh = [['servers', id, 'monitor'], ['overview'], ['servers']], sum = summarize(d);
  const ack = useAction((alertId: number) => post(`/api/alerts/${alertId}/ack`), { invalidate: refresh });
  const checksBad = d.checks.filter(isProblem).length;

  return (
    <>
      <VerdictBanner label={t('monitor.page.verdictLabel')} verdict={sum.verdict} headline={sum.headline} detail={sum.detail}
        facts={<>{d.checks.length > 0 && `${t('monitor.page.facts.ok', { n: sum.counts.ok })}${sum.counts.minor ? `, ${sum.counts.minor} Minor` : ''}${sum.counts.major ? `, ${sum.counts.major} Major` : ''}${sum.counts.crit ? `, ${sum.counts.crit} Critical` : ''}${sum.counts.off ? t('monitor.page.facts.off', { n: sum.counts.off }) : ''} | `}{t('monitor.page.facts.seen', { ago: ago(s.last_seen) })}{s.os_info ? ` | ${s.os_info}` : ''}</>} />

      <Section title={sum.urgent.length ? t('monitor.page.urgent', { n: sum.urgent.length }) : t('monitor.page.urgent0')} icon={IconBell}>
        {sum.urgent.length ? <ProblemList items={sum.urgent} onAck={(id) => ack.mutateAsync(id)} /> : <p className="lbl calm">{t('monitor.page.none')}</p>}
      </Section>
      {sum.minor.length > 0 && <Fold title="Minor" hint={t('monitor.page.minorHint', { n: sum.minor.length })}><ProblemList items={sum.minor} onAck={(id) => ack.mutateAsync(id)} /></Fold>}
      {sum.info.length > 0 && <Fold title="Info" hint={t('monitor.page.infoHint', { n: sum.info.length })}><ProblemList items={sum.info} onAck={(id) => ack.mutateAsync(id)} /></Fold>}

      <Fold title={t('monitor.svc.title')} hint={d.checks.length ? `${t('monitor.page.checksHint', { n: d.checks.length })}${checksBad ? `, ${t('monitor.svc.bad', { n: checksBad })}` : `, ${t('monitor.svc.allOk')}`}` : t('monitor.page.none2')} open={d.checks.length === 0}>
        <ChecksPanel serverId={id} checks={d.checks} />
      </Fold>
      <Fold title={t('monitor.page.history')} hint={sum.history.length ? t('monitor.page.historyHint', { n: sum.history.length }) : t('monitor.page.none2')}>
        {sum.history.length
          ? <List>{sum.history.slice(0, 20).map((a) => <Item key={a.id} title={a.title} sub={[`${a.detail} | ${ago(a.ts)}`]}><Badge tone="ok">{t('monitor.page.done')}</Badge></Item>)}</List>
          : <Empty>{t('monitor.history.empty')}</Empty>}
      </Fold>
      <Fold title={t('monitor.page.report')} hint={d.reports.length ? t('monitor.page.reportHint', { ago: ago(d.reports[0]!.ts) }) : t('monitor.page.none2')} open={d.reports.length > 0 && Date.now() - d.reports[0]!.ts < 30 * 60_000}>
        {d.reports.length
          ? <div className="reports">{d.reports.map((r) => <div key={r.ts}><div className="lbl">{dateTime(r.ts)}</div><div className="report">{r.text}</div></div>)}</div>
          : <Empty>{t('monitor.page.reportEmpty')}</Empty>}
        <p className="lbl" style={{ marginTop: 8 }}>{t('monitor.page.reportNote')}</p>
      </Fold>
      <p className="lbl" style={{ marginTop: 14 }}><Link to="/standar">{t('monitor.std.limitsFull2')}</Link>{t('monitor.std.rest')}</p>
    </>
  );
}

export function MonitorPage() {
  const servers = useQuery(q.servers()), params = useParams(), navigate = useNavigate();
  const list = servers.data;
  const id = Number(params.id) || list?.[0]?.id;
  const view = useQuery({ ...q.monitor(id ?? 0), enabled: !!id });
  const refresh = [['servers', id ?? 0, 'monitor'], ['overview'], ['servers']];
  const check = useAction(() => post<{ ok: boolean }>(`/api/servers/${id}/check`), { invalidate: refresh, onSuccess: (r) => toast(r.ok ? t('monitor.check.done') : t('monitor.check.unreachable'), !r.ok) });
  const analyze = useAction(() => { toast(t('monitor.ai.running')); return post(`/api/servers/${id}/analyze`); }, { success: t('monitor.page.reportMade'), invalidate: refresh });

  if (list && !list.length) return <><PageHead title={t('monitor.title')} icon={IconPulse} /><Empty>{t('monitor.page.noServers')}</Empty></>;
  return (
    <>
      <PageHead title={t('monitor.title')} icon={IconPulse}>
        <Link to="/monitor">&lsaquo; {t('monitor.allServers')}</Link>
        {list && id && <select aria-label={t('monitor.page.pick')} value={id} onChange={(e) => navigate(`/monitor/${e.target.value}`)}>{list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
        {view.data && <ServerStatusBadge status={view.data.server.last_status} />}
        <Button icon={IconRefresh} onClick={() => check.mutateAsync()}>{t('monitor.page.checkNow')}</Button>
        <Button icon={IconBulb} title={t('monitor.page.analyzeTitle')} onClick={() => analyze.mutateAsync()}>{t('monitor.ai.button')}</Button>
      </PageHead>
      {id && <Async query={view}>{(d) => <MonitorBody key={id} id={id} d={d} />}</Async>}
    </>
  );
}
