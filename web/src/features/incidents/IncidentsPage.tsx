import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { q } from '@/api/queries';
import type { Incident } from '@/api/types';
import { IncidentBadge, LevelBadge, RecStatusBadge } from '@/components/StatusBadges';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Empty, Item, List, Note, PageHead, Section } from '@/components/ui/Layout';
import { IconAlert, IconBook, IconFlame, IconHistory } from '@/components/icons';
import { ago } from '@/lib/format';
import { t } from '@/i18n';

const PAGE = 15;

/** Terbuka: bergaris warna menurut tingkat dan tebal; pulih: diredam, dengan tingkat aslinya tetap terlihat. */
export function IncidentRow({ i }: { i: Incident & { has_notes?: boolean } }) {
  const open = i.status === 'open';
  return (
    <Item to={`/insiden/${i.id}`} accent={open ? (i.severity ?? 'critical') : 'done'} title={i.title}
      sub={[`${i.server_name} | ${i.detail} | ${open ? t('incidents.row.open', { ago: ago(i.opened) }) : t('incidents.row.resolved', { ago: ago(i.resolved_at ?? i.opened) })}${i.event_count > 1 ? ` | ${t('incidents.row.events', { n: i.event_count })}` : ''}`]}>
      {i.has_notes && <Badge tone="acc" icon={IconBook}>{t('incidents.row.notes')}</Badge>}
      {open && <RecStatusBadge status={i.rec_status} />}
      {open ? <IncidentBadge status="open" severity={i.severity} /> : <><LevelBadge level={i.severity ?? 'critical'} /><IncidentBadge status="resolved" /></>}
    </Item>
  );
}

function ResolvedList() {
  const [offset, setOffset] = useState(0), [text, setText] = useState(''), [search, setSearch] = useState('');
  useEffect(() => { const h = setTimeout(() => { setSearch(text.trim()); setOffset(0); }, 300); return () => clearTimeout(h); }, [text]);
  const query = useQuery(q.incidentsPage('resolved', offset, PAGE, search));
  return (
    <>
      <input type="search" aria-label={t('incidents.resolved.searchLabel')} placeholder={t('incidents.resolved.searchPh')} value={text} onChange={(e) => setText(e.target.value)} style={{ width: '100%', maxWidth: 420, marginBottom: 10 }} />
      <Async query={query}>{({ rows, total }) => rows.length ? (
        <>
          <List>{rows.map((i) => <IncidentRow key={i.id} i={i} />)}</List>
          <div className="pager">
            <span className="lbl">{t('incidents.resolved.showing', { from: offset + 1, to: offset + rows.length, total })}</span>
            <span className="row">
              <Button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>{t('incidents.prev')}</Button>
              <Button disabled={offset + rows.length >= total} onClick={() => setOffset(offset + PAGE)}>{t('incidents.next')}</Button>
            </span>
          </div>
        </>
      ) : <Empty>{search ? t('incidents.noMatch') : t('incidents.none')}</Empty>}</Async>
    </>
  );
}

export function IncidentsPage() {
  const open = useQuery(q.incidentsPage('open', 0, 100, ''));
  const n = open.data?.total;
  return (
    <>
      <PageHead title={t('incidents.page')} icon={IconFlame} />
      <Note>{t('incidents.note')}</Note>
      <h2 style={{ marginTop: 16 }}><IconAlert size={16} aria-hidden />{t('incidents.openTitle')}{n ? ` (${n})` : ''}</h2>
      <Async query={open}>{({ rows, total }) => rows.length ? (
        <>
          <List>{rows.map((i) => <IncidentRow key={i.id} i={i} />)}</List>
          {total > rows.length && <p className="lbl">{t('incidents.openShowing', { n: rows.length, total })}</p>}
        </>
      ) : <Empty>{t('incidents.openNone')}</Empty>}</Async>
      <Section title={t('incidents.resolvedTitle')} icon={IconHistory}><ResolvedList /></Section>
    </>
  );
}
