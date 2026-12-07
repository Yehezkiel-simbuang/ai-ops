import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { q } from '@/api/queries';
import type { Run } from '@/api/types';
import { RunStatusBadge } from '@/components/StatusBadges';
import { Async } from '@/components/ui/Async';
import { Button } from '@/components/ui/Button';
import { Empty, Item, List, PageHead } from '@/components/ui/Layout';
import { Modal } from '@/components/ui/Modal';
import { IconHistory, IconPlus, IconSearch, IconWrench } from '@/components/icons';
import { ago, fmt } from '@/lib/format';
import { NewRunForm } from './NewRunDialog';
import { RepoSetupForm } from './RepoSetup';

function RunList({ runs }: { runs: Run[] }) {
  if (!runs.length) return <Empty>Belum ada proses.</Empty>;
  return (
    <List>{runs.map((r) => {
      const done = r.steps.filter((s) => s.status === 'done').length;
      return <Item key={r.id} to={`/setup/${r.id}`} title={r.name} sub={[`${r.server_name ?? 'tanpa server'} | ${ago(r.updated)} | ${fmt(r.tokens)} token${r.steps.length ? ` | langkah ${done}/${r.steps.length}` : ''}`]}><RunStatusBadge status={r.status} /></Item>;
    })}</List>
  );
}

export function SetupPage() {
  const runs = useQuery(q.runs()), servers = useQuery(q.servers()), templates = useQuery(q.runTemplates()), [open, setOpen] = useState<'baru' | 'github' | null>(null);
  return (
    <>
      <PageHead title="Setup server" icon={IconWrench}>
        <Button primary icon={IconPlus} onClick={() => setOpen('baru')}>Proses baru</Button>
        <Button icon={IconSearch} onClick={() => setOpen('github')}>Dari GitHub</Button>
      </PageHead>
      <h2><IconHistory size={16} aria-hidden />Riwayat</h2>
      <Async query={runs}>{(r) => <RunList runs={r} />}</Async>
      <Modal wide open={open === 'baru'} onClose={() => setOpen(null)}>
        {servers.data && templates.data ? <NewRunForm servers={servers.data} templates={templates.data} onClose={() => setOpen(null)} /> : <Empty>Memuat...</Empty>}
      </Modal>
      <Modal wide open={open === 'github'} onClose={() => setOpen(null)}>
        {servers.data ? <RepoSetupForm servers={servers.data} onClose={() => setOpen(null)} /> : <Empty>Memuat...</Empty>}
      </Modal>
    </>
  );
}
