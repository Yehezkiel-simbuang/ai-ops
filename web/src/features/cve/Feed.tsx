// CVE terbaru: server mana yang perlu di-patch, dan pemberitahuan keamanan Ubuntu terbaru. Data diperbarui server tiap 6 jam.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction } from '@/api/queries';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Empty, Item, List, Note, Section } from '@/components/ui/Layout';
import { IconAlert, IconBell, IconRefresh, IconServer } from '@/components/icons';
import { post } from '@/lib/api';
import { ago, dateStr } from '@/lib/format';
import { cveQ } from './queries';
import type { CveFeed, FeedServer } from './types';
import { t } from '@/i18n';

function ServerCard({ s }: { s: FeedServer }) {
  const [tone, text] = s.exploited.length ? (['bad', t('cve.feed.urgent')] as const) : s.notices ? (['warn', t('cve.feed.needs')] as const) : s.checked ? (['ok', t('cve.feed.none')] as const) : (['mute', t('cve.unrated')] as const);
  const pkgs = s.packages.slice(0, 4).map((p) => `${p.name}: ${p.installed} -> ${p.fixed}`);
  const sub = [
    `${s.host}${s.release ? ` | ${s.release}` : ''}${s.checked ? ` | ${t('cve.feed.checkedAgo', { ago: ago(s.checked) })}` : ''}`,
    ...(s.notices ? [`${t('cve.feed.pkgs', { p: s.packages.length, c: s.cves })}${s.reboot ? t('cve.feed.reboot') : ''}`] : []),
    ...pkgs, ...(s.packages.length > pkgs.length ? [t('cve.feed.more', { n: s.packages.length - pkgs.length })] : []),
    ...(s.exploited.length ? [t('cve.feed.exploited', { list: s.exploited.slice(0, 4).join(', ') })] : []), ...(s.note ? [s.note] : [])
  ];
  return (
    <Item title={s.name} sub={sub} accent={s.exploited.length ? 'critical' : s.notices ? 'major' : undefined}>
      <Badge tone={tone}>{text}</Badge>
      {s.notices > 0 && <Badge tone="acc" to={`/patch/${s.server_id}`}>{t('cve.openPatch')}</Badge>}
    </Item>
  );
}

function Notices({ d }: { d: CveFeed }) {
  const mine = d.notices.filter((n) => n.affected.length);
  const [only, setOnly] = useState(mine.length > 0);
  const list = only ? mine : d.notices;
  return (
    <>
      <div className="chips" style={{ marginBottom: 10 }}>
        <button type="button" aria-pressed={only} onClick={() => setOnly(true)}>{t('cve.feed.mine', { n: mine.length })}</button>
        <button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>{t('cve.feed.all', { n: d.notices.length })}</button>
      </div>
      {list.length ? (
        <div className="tbl-wrap"><table className="tbl" aria-label={t('cve.feed.tableAria')}>
          <thead><tr><th>{t('cve.feed.thPublished')}</th><th>{t('cve.feed.thNotice')}</th><th>{t('cve.feed.thCve')}</th><th>{t('cve.feed.thAffected')}</th></tr></thead>
          <tbody>{list.slice(0, 50).map((n) => (
            <tr key={`${n.id}-${n.release}`}>
              <td className="mono" style={{ whiteSpace: 'nowrap' }}>{dateStr(n.published)}</td>
              <td><a href={`https://ubuntu.com/security/notices/${n.id}`} target="_blank" rel="noreferrer">{n.id}</a> {n.title}<div className="lbl">{n.release}</div></td>
              <td>
                {n.cves.slice(0, 3).map((c) => <div key={c} className="mono"><Link to={`/cve/${c}`}>{c}</Link></div>)}
                {n.cveTotal > 3 && <div className="lbl">{t('cve.feed.moreCves', { n: n.cveTotal - 3 })}</div>}
                {n.exploited.length > 0 && <Badge tone="bad" icon={IconAlert}>{t('cve.feed.exploitedBadge')}</Badge>}
              </td>
              <td>{n.affected.length ? n.affected.map((a) => <div key={a.server_id}><Link to={`/patch/${a.server_id}`}>{a.name}</Link></div>) : <span className="lbl">{t('cve.feed.noneAffected')}</span>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <Empty>{t('cve.feed.noNotices')}</Empty>}
    </>
  );
}

export function Feed() {
  const client = useQueryClient();
  const feed = useQuery({ ...cveQ.feed(), refetchInterval: (query) => (query.state.data?.running ? 3000 : false) });
  const update = useAction(() => post('/api/cve-feed/refresh'), { success: t('cve.feed.refreshing'), onSuccess: () => { void client.invalidateQueries({ queryKey: ['cve', 'feed'] }); } });
  return (
    <Async query={feed}>{(d) => (
      <>
        <Section title={t('cve.feed.needsPatch')} icon={IconServer}>
          <div className="row" style={{ marginBottom: 10 }}>
            <span className="lbl">{d.running ? t('cve.feed.fetching') : d.synced ? t('cve.feed.synced', { ago: ago(d.synced) }) : t('cve.feed.neverSynced')}</span>
            <div className="grow" />
            <Button icon={IconRefresh} onClick={() => update.mutateAsync()} disabled={d.running || update.isPending}>{t('cve.feed.refresh')}</Button>
          </div>
          {d.error && <p className="err" role="alert">{t('cve.feed.partial', { error: d.error })}</p>}
          {d.servers.length ? <List>{d.servers.map((s) => <ServerCard key={s.server_id} s={s} />)}</List> : <Empty>{t('cve.noServers')}</Empty>}
          <Note>{t('cve.feed.noteA')}{d.since ? t('cve.feed.since', { date: dateStr(d.since) }) : t('cve.feed.latest')}{t('cve.feed.noteB')}</Note>
        </Section>
        <Section title={t('cve.feed.tableAria')} icon={IconBell}><Notices key={d.synced ?? 0} d={d} /></Section>
      </>
    )}</Async>
  );
}
