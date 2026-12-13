import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { q } from '@/api/queries';
import type { Run } from '@/api/types';
import { RunStatusBadge } from '@/components/StatusBadges';
import { Async } from '@/components/ui/Async';
import { Button } from '@/components/ui/Button';
import { Empty } from '@/components/ui/Layout';
import { Modal } from '@/components/ui/Modal';
import { IconBad, IconClose, IconPlus, IconSearch, IconTimer, IconWrench } from '@/components/icons';
import { ago, fmt } from '@/lib/format';
import { NewRunForm } from './NewRunDialog';
import { RepoSetupForm } from './RepoSetup';
import { t } from '@/i18n';

/** Tingkat perhatian: 0 = tidak berjalan (merah), 1 = menunggu keputusan Anda (kuning), 2 = berjalan, 3 = selebihnya. Dipakai untuk urutan dan warna garis tepi. */
export const runUrgency = (status: Run['status']): 0 | 1 | 2 | 3 => (status === 'needs_attention' || status === 'failed' || status === 'interrupted' ? 0 : status === 'waiting_approval' ? 1 : status === 'running' ? 2 : 3);
const URGENCY_CLASS = ['bad', 'warn', 'run', 'calm'] as const;
const STATUS_OPTIONS: Array<[string, string]> = [['', t('setup.list.statusAll')], ['attention', t('setup.list.statusAttention')], ['waiting_approval', t('setup.list.statusWaiting')], ['running', t('setup.list.statusRunning')], ['done', t('setup.list.statusDone')], ['other', t('setup.list.statusOther')]];
const matchStatus = (r: Run, f: string) => !f || (f === 'attention' ? runUrgency(r.status) === 0 : f === 'other' ? ['draft', 'stopped'].includes(r.status) : r.status === f);

function RunCard({ r }: { r: Run }) {
  const done = r.steps.filter((s) => s.status === 'done').length, total = r.steps.length, u = runUrgency(r.status), pct = total ? Math.round((done / total) * 100) : 0;
  const current = r.steps.find((s) => s.status === 'running' || s.status === 'failed') ?? (u < 3 ? r.steps.find((s) => s.status === 'pending') : undefined);
  return (
    <Link to={`/setup/${r.id}`} className={`runcard ${URGENCY_CLASS[u]}`}>
      <div className="rc-main">
        <b>{r.name}</b>
        <div className="lbl">{r.server_name ?? t('setup.noServer')} | {ago(r.updated)} | {t('setup.list.tokens', { n: fmt(r.tokens) })}</div>
        {current && u < 3 && <div className="lbl rc-now">{r.status === 'running' ? t('setup.list.now') : t('setup.list.stoppedAt')}{current.title}</div>}
      </div>
      {total > 0 && <div className="rc-prog" title={t('setup.list.progressTitle', { done, total })}><div className="pbar"><i style={{ width: `${pct}%` }} /></div><span className="lbl">{t('setup.list.steps', { done, total })}</span></div>}
      <RunStatusBadge status={r.status} />
    </Link>
  );
}

const PAGE = 15;

export function SetupPage() {
  const runs = useQuery(q.runs()), servers = useQuery(q.servers()), templates = useQuery(q.runTemplates()), [open, setOpen] = useState<'baru' | 'github' | null>(null);
  const [search, setSearch] = useState(''), [status, setStatus] = useState(''), [server, setServer] = useState(''), [limit, setLimit] = useState(PAGE);
  const needle = search.trim().toLowerCase(), filtered = !!(needle || status || server);
  const all = runs.data ?? [], names = [...new Set(all.map((r) => r.server_name ?? '').filter(Boolean))].sort();
  const shown = all.filter((r) => (!needle || `${r.name} ${r.server_name ?? ''} ${r.goal}`.toLowerCase().includes(needle)) && matchStatus(r, status) && (!server || r.server_name === server))
    .sort((a, b) => runUrgency(a.status) - runUrgency(b.status) || b.updated - a.updated);
  const n = (u: number) => all.filter((r) => runUrgency(r.status) === u).length;
  return (
    <>
      <div className="datacard">
        <div className="databar">
          <h1><IconWrench size={16} aria-hidden />{t('setup.list.title')}{runs.data && <span className="count">{filtered ? `${shown.length}/${all.length}` : all.length}</span>}</h1>
          <label className="searchbox"><IconSearch size={14} aria-hidden /><input type="search" aria-label={t('setup.list.searchAria')} placeholder={t('setup.list.searchPh')} value={search} onChange={(e) => { setSearch(e.target.value); setLimit(PAGE); }} /></label>
          <select aria-label={t('setup.list.filterStatus')} className={status ? 'on' : ''} value={status} onChange={(e) => { setStatus(e.target.value); setLimit(PAGE); }}>{STATUS_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select aria-label={t('setup.list.filterServer')} className={server ? 'on' : ''} value={server} onChange={(e) => { setServer(e.target.value); setLimit(PAGE); }}><option value="">{t('setup.list.allServers')}</option>{names.map((x) => <option key={x}>{x}</option>)}</select>
          {filtered && <Button icon={IconClose} onClick={() => { setSearch(''); setStatus(''); setServer(''); setLimit(PAGE); }}>{t('setup.list.reset')}</Button>}
          <div className="grow" />
          <Button icon={IconSearch} onClick={() => setOpen('github')}>{t('setup.list.fromGithub')}</Button>
          <Button primary icon={IconPlus} onClick={() => setOpen('baru')}>{t('setup.newRun')}</Button>
        </div>
        <Async query={runs}>{() => all.length ? (
          <div className="runlist">
            {(n(0) > 0 || n(1) > 0) && !filtered && <div className="runsum" role="status">{n(0) > 0 && <span className="bad"><IconBad size={14} aria-hidden />{t('setup.list.notRunning', { n: n(0) })}</span>}{n(1) > 0 && <span className="warn"><IconTimer size={14} aria-hidden />{t('setup.list.awaiting', { n: n(1) })}</span>}</div>}
            {shown.slice(0, limit).map((r) => <RunCard key={r.id} r={r} />)}
            {!shown.length && <Empty>{t('setup.list.noMatch')}</Empty>}
            {shown.length > limit && <div className="runmore"><Button onClick={() => setLimit(limit + PAGE)}>{t('setup.list.more', { n: shown.length - limit })}</Button></div>}
          </div>
        ) : <Empty>{t('setup.list.empty')}</Empty>}</Async>
      </div>
      <Modal wide open={open === 'baru'} onClose={() => setOpen(null)}>
        {servers.data && templates.data ? <NewRunForm servers={servers.data} templates={templates.data} onClose={() => setOpen(null)} /> : <Empty>{t('setup.loading')}</Empty>}
      </Modal>
      <Modal wide open={open === 'github'} onClose={() => setOpen(null)}>
        {servers.data ? <RepoSetupForm servers={servers.data} onClose={() => setOpen(null)} /> : <Empty>{t('setup.loading')}</Empty>}
      </Modal>
    </>
  );
}
