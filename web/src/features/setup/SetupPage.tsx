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

/** Tingkat perhatian: 0 = tidak berjalan (merah), 1 = menunggu keputusan Anda (kuning), 2 = berjalan, 3 = selebihnya. Dipakai untuk urutan dan warna garis tepi. */
export const runUrgency = (status: Run['status']): 0 | 1 | 2 | 3 => (status === 'needs_attention' || status === 'failed' || status === 'interrupted' ? 0 : status === 'waiting_approval' ? 1 : status === 'running' ? 2 : 3);
const URGENCY_CLASS = ['bad', 'warn', 'run', 'calm'] as const;
const STATUS_OPTIONS: Array<[string, string]> = [['', 'Semua status'], ['attention', 'Perlu perhatian'], ['waiting_approval', 'Menunggu persetujuan'], ['running', 'Berjalan'], ['done', 'Selesai'], ['other', 'Lainnya (draf, dihentikan)']];
const matchStatus = (r: Run, f: string) => !f || (f === 'attention' ? runUrgency(r.status) === 0 : f === 'other' ? ['draft', 'stopped'].includes(r.status) : r.status === f);

function RunCard({ r }: { r: Run }) {
  const done = r.steps.filter((s) => s.status === 'done').length, total = r.steps.length, u = runUrgency(r.status), pct = total ? Math.round((done / total) * 100) : 0;
  const current = r.steps.find((s) => s.status === 'running' || s.status === 'failed') ?? (u < 3 ? r.steps.find((s) => s.status === 'pending') : undefined);
  return (
    <Link to={`/setup/${r.id}`} className={`runcard ${URGENCY_CLASS[u]}`}>
      <div className="rc-main">
        <b>{r.name}</b>
        <div className="lbl">{r.server_name ?? 'tanpa server'} | {ago(r.updated)} | {fmt(r.tokens)} token</div>
        {current && u < 3 && <div className="lbl rc-now">{r.status === 'running' ? 'Sedang: ' : 'Berhenti di: '}{current.title}</div>}
      </div>
      {total > 0 && <div className="rc-prog" title={`${done} dari ${total} langkah selesai`}><div className="pbar"><i style={{ width: `${pct}%` }} /></div><span className="lbl">langkah {done}/{total}</span></div>}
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
          <h1><IconWrench size={16} aria-hidden />Setup server{runs.data && <span className="count">{filtered ? `${shown.length}/${all.length}` : all.length}</span>}</h1>
          <label className="searchbox"><IconSearch size={14} aria-hidden /><input type="search" aria-label="Cari proses" placeholder="Cari nama, server, atau tujuan..." value={search} onChange={(e) => { setSearch(e.target.value); setLimit(PAGE); }} /></label>
          <select aria-label="Filter status" className={status ? 'on' : ''} value={status} onChange={(e) => { setStatus(e.target.value); setLimit(PAGE); }}>{STATUS_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select aria-label="Filter server" className={server ? 'on' : ''} value={server} onChange={(e) => { setServer(e.target.value); setLimit(PAGE); }}><option value="">Semua server</option>{names.map((x) => <option key={x}>{x}</option>)}</select>
          {filtered && <Button icon={IconClose} onClick={() => { setSearch(''); setStatus(''); setServer(''); setLimit(PAGE); }}>Reset</Button>}
          <div className="grow" />
          <Button icon={IconSearch} onClick={() => setOpen('github')}>Dari GitHub</Button>
          <Button primary icon={IconPlus} onClick={() => setOpen('baru')}>Proses baru</Button>
        </div>
        <Async query={runs}>{() => all.length ? (
          <div className="runlist">
            {(n(0) > 0 || n(1) > 0) && !filtered && <div className="runsum" role="status">{n(0) > 0 && <span className="bad"><IconBad size={14} aria-hidden />{n(0)} tidak berjalan</span>}{n(1) > 0 && <span className="warn"><IconTimer size={14} aria-hidden />{n(1)} menunggu persetujuan Anda</span>}</div>}
            {shown.slice(0, limit).map((r) => <RunCard key={r.id} r={r} />)}
            {!shown.length && <Empty>Tidak ada proses yang cocok dengan pencarian atau filter.</Empty>}
            {shown.length > limit && <div className="runmore"><Button onClick={() => setLimit(limit + PAGE)}>Tampilkan lebih banyak ({shown.length - limit})</Button></div>}
          </div>
        ) : <Empty>Belum ada proses.</Empty>}</Async>
      </div>
      <Modal wide open={open === 'baru'} onClose={() => setOpen(null)}>
        {servers.data && templates.data ? <NewRunForm servers={servers.data} templates={templates.data} onClose={() => setOpen(null)} /> : <Empty>Memuat...</Empty>}
      </Modal>
      <Modal wide open={open === 'github'} onClose={() => setOpen(null)}>
        {servers.data ? <RepoSetupForm servers={servers.data} onClose={() => setOpen(null)} /> : <Empty>Memuat...</Empty>}
      </Modal>
    </>
  );
}
