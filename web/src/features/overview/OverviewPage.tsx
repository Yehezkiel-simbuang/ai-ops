// Ringkasan: vonis seluruh server di atas, lalu yang butuh tindakan Anda, peringatan, daftar server (terburuk dulu), dan rincian yang dilipat.
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { q } from '@/api/queries';
import type { Overview } from '@/api/types';
import { IncidentBadge, RecStatusBadge, RunStatusBadge, ServerStatusBadge, LevelBadge } from '@/components/StatusBadges';
import { VerdictBanner } from '@/components/VerdictBanner';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Fold } from '@/components/ui/Fold';
import { Empty, Hint, Item, List, PageHead, Section, Tile, Tiles } from '@/components/ui/Layout';
import { IconBell, IconFlame, IconHome, IconLock, IconServer, IconTimer } from '@/components/icons';
import { ago, fmt, usd } from '@/lib/format';
import { ApprovalCard } from '@/features/setup/ApprovalCard';
import { fleet, sortAlerts, sortServers } from './summary';
import { t } from '@/i18n';

const SHOWN_ALERTS = 8;

function FirstSteps({ o }: { o: Overview }) {
  const todo: Array<[string, string]> = [];
  if (!o.servers.length) todo.push([t('overview.first.addServer'), '/server']);
  if (!o.setupReady) todo.push([t('overview.first.setup'), '/pengaturan']);
  if (!o.monitorReady) todo.push([t('overview.first.monitor'), '/pengaturan']);
  if (!todo.length) return null;
  return <Hint><b>{t('overview.first.title')}</b>{todo.map(([text, to]) => <div key={to + text}><Link to={to}>{text}</Link></div>)}</Hint>;
}

function MaintenanceHint({ o }: { o: Overview }) {
  const { overdue, soon, top = [] } = o.maintenance;
  if (!overdue && !soon && !o.rotationDue) return null;
  return (
    <Hint icon={IconTimer}>
      <b>{t('overview.maint.title')}</b>
      <div>
        {overdue > 0 && <>{t('overview.maint.overdue', { n: overdue })}{top.length ? `: ${top.map((x) => (x.server_name ? `${x.title} (${x.server_name})` : x.title)).join(', ')}${overdue > top.length ? t('overview.maint.andMore') : ''}` : ''}. </>}
        {soon > 0 && t('overview.maint.soon', { n: soon })}
        {(overdue > 0 || soon > 0) && <Link to="/pemeliharaan">{t('overview.maint.open')}</Link>}
      </div>
      {o.rotationDue > 0 && <div>{t('overview.rotation', { n: o.rotationDue })}<Link to="/server?tab=kredensial">{t('overview.rotation.open')}</Link></div>}
    </Hint>
  );
}

function OverviewBody({ o }: { o: Overview }) {
  const f = fleet(o), servers = sortServers(o.servers), alerts = sortAlerts(o.alerts), actionable = o.pending.length > 0 || o.incidents.length > 0 || o.maintenance.overdue > 0 || o.maintenance.soon > 0 || o.rotationDue > 0;
  return (
    <>
      <FirstSteps o={o} />
      <VerdictBanner label={t('overview.verdict.label')} verdict={f.verdict} headline={f.headline} detail={f.detail} />

      <Section title={t('overview.action.title')} icon={IconLock}>
        {!actionable && <p className="lbl calm">{t('overview.action.none')}</p>}
        {o.pending.length > 0 && (
          <>
            <h3>{t('overview.action.pending', { n: o.pending.length })}</h3>
            <div className="tl">{o.pending.map((c) => <ApprovalCard key={c.id} command={c} runId={c.run_id} runName={c.run_name} />)}</div>
          </>
        )}
        {o.incidents.length > 0 && (
          <>
            <h3><IconFlame size={14} aria-hidden /> {t('overview.action.incidents', { n: o.incidents.length })}</h3>
            <List>{o.incidents.map((i) => (
              <Item key={i.id} to={`/insiden/${i.id}`} title={i.title} sub={[`${i.server_name} | ${i.detail} | ${ago(i.opened)}`]}><IncidentBadge status="open" severity={i.severity} /><RecStatusBadge status={i.rec_status} /></Item>
            ))}</List>
          </>
        )}
        <MaintenanceHint o={o} />
      </Section>

      {alerts.length > 0 && (
        <Section title={t('overview.alerts.title', { n: alerts.length })} icon={IconBell}>
          <List>{alerts.slice(0, SHOWN_ALERTS).map((a) => <Item key={a.id} title={a.title} sub={[`${a.server_name} | ${a.detail} | ${ago(a.ts)}`]}><LevelBadge level={a.level} /></Item>)}</List>
          {alerts.length > SHOWN_ALERTS && <p className="lbl">{t('overview.alerts.more', { n: alerts.length - SHOWN_ALERTS })}</p>}
        </Section>
      )}

      <Section title={t('overview.servers.title')} icon={IconServer}>
        {servers.length ? (
          <List>{servers.map((s) => (
            <Item key={s.id} to={`/monitor/${s.id}`} title={s.name} sub={[`${s.host} | ${s.last_seen ? t('overview.servers.seen', { ago: ago(s.last_seen) }) : t('overview.servers.never')}`]}>
              {s.open_alerts > 0 && <Badge tone="bad">{t('overview.servers.alerts', { n: s.open_alerts })}</Badge>}
              <ServerStatusBadge status={s.status} />
            </Item>
          ))}</List>
        ) : <Empty>{t('overview.servers.empty')}</Empty>}
      </Section>

      <Fold title={t('overview.runs.title')} hint={o.runs.length ? t('overview.runs.count', { n: o.runs.length }) : t('overview.runs.none')}>
        {o.runs.length ? (
          <List>{o.runs.map((r) => {
            const done = r.steps.filter((s) => s.status === 'done').length;
            return <Item key={r.id} to={`/setup/${r.id}`} title={r.name} sub={[`${r.server_name ?? t('overview.runs.noServer')} | ${ago(r.updated)}${r.steps.length ? ` | ${t('overview.runs.step', { done, total: r.steps.length })}` : ''}`]}><RunStatusBadge status={r.status} /></Item>;
          })}</List>
        ) : <Empty>{t('overview.runs.empty')}</Empty>}
      </Fold>
      <Fold title={t('overview.usage.title')} hint={t('overview.usage.tokens', { n: fmt(o.usage.input + o.usage.output) })}>
        <Tiles>
          <Tile value={fmt(o.usage.input + o.usage.output)} label={t('overview.usage.tokenTile', { cost: usd(o.usage.cost, o.usage.costKnown || !o.usage.calls) })} />
          <Tile value={fmt(o.servers.length)} label={t('overview.usage.servers')} />
        </Tiles>
      </Fold>
    </>
  );
}

export function OverviewPage() {
  const query = useQuery(q.overview());
  return (
    <>
      <PageHead title={t('overview.page')} icon={IconHome} />
      <Async query={query}>{(o) => <OverviewBody o={o} />}</Async>
    </>
  );
}
