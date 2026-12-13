import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { q } from '@/api/queries';
import type { IncidentDetail } from '@/api/types';
import { IncidentBadge, RecStatusBadge } from '@/components/StatusBadges';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Empty, Item, List, PageHead } from '@/components/ui/Layout';
import { IconFlame } from '@/components/icons';
import { ago } from '@/lib/format';
import { RecommendationView } from './RecommendationView';
import { CloseButton, NotesPanel, Similar } from './SolutionBook';
import { t } from '@/i18n';

function Body({ d }: { d: IncidentDetail }) {
  const inc = d.incident, [rec, ...older] = d.recommendations;
  return (
    <>
      <div className="lbl" style={{ margin: '-8px 0 14px' }}>
        {inc.server_name} | {inc.detail} | {t('incidents.detail.meta.opened', { ago: ago(inc.opened) })}{inc.resolved_at ? ` | ${t('incidents.detail.meta.resolved', { ago: ago(inc.resolved_at) })}` : ''} | {t('incidents.detail.meta.events', { n: inc.event_count })}
      </div>
      {!!inc.diag?.length && (
        <details style={{ marginBottom: 16 }}>
          <summary>{t('incidents.detail.diag', { n: inc.diag.length })}</summary>
          <div className="body">{inc.diag.map((x) => <div key={x.name}><div className="lbl">{x.name}</div><pre className="out">{x.out}</pre></div>)}</div>
        </details>
      )}
      <Similar items={d.similar ?? []} />
      {rec ? <RecommendationView key={rec.id} incident={inc} rec={rec} path={d.path} /> : <Empty>{t('incidents.detail.composing')}</Empty>}
      <NotesPanel key={`${inc.id}:${inc.noted_at ?? 0}`} inc={inc} />
      {older.length > 0 && (
        <details style={{ marginTop: 16 }}>
          <summary>{t('incidents.detail.older', { n: older.length })}</summary>
          <div className="body"><List>{older.map((r) => (
            <Item key={r.id} title={`#${r.id} (${r.source === 'llm' ? t('incidents.detail.srcModel') : t('incidents.detail.srcPlaybook')})`} sub={[r.diagnosis.slice(0, 160)]}><RecStatusBadge status={r.status} /></Item>
          ))}</List></div>
        </details>
      )}
    </>
  );
}

export function IncidentDetailPage() {
  const id = Number(useParams().id), query = useQuery(q.incident(id));
  const inc = query.data?.incident;
  return (
    <>
      <PageHead title={inc?.title ?? t('incidents.detail.title')} icon={IconFlame}>
        {inc && <IncidentBadge status={inc.status} severity={inc.severity} />}
        {inc && <CloseButton inc={inc} />}
        <Badge tone="acc" to="/insiden">{t('incidents.detail.all')}</Badge>
      </PageHead>
      <Async query={query}>{(d) => <Body d={d} />}</Async>
    </>
  );
}
