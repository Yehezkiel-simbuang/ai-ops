import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Async } from '@/components/ui/Async';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Empty, Hint, Item, List, PageHead } from '@/components/ui/Layout';
import { IconGauge, IconInfo, IconPlus } from '@/components/icons';
import { ago } from '@/lib/format';
import { loadQ } from './queries';
import type { LoadTestStatus, TestStatus } from './types';
import { t as tr } from '@/i18n';

export const STATUS_BADGE: Record<TestStatus, [Tone, string]> = {
  draft: ['mute', tr('loadtest.st.draft')], queued: ['warn', tr('loadtest.st.queued')], running: ['acc', tr('loadtest.st.running')], done: ['ok', tr('loadtest.st.done')], failed: ['bad', tr('loadtest.st.failed')], cancelled: ['mute', tr('loadtest.st.cancelled')]
};

function RunnerStatus({ status }: { status: LoadTestStatus | undefined }) {
  if (!status) return null;
  if (!status.enabled) return <Hint icon={IconInfo}><span>{tr('loadtest.list.disabled1')}<code>node scripts/init-secrets.mjs</code>{tr('loadtest.list.disabled2')}<code>secrets/loadgen_secret.txt</code>{tr('loadtest.list.disabled3')}<code>docker compose --profile loadtest up -d --build</code>{tr('loadtest.list.disabled4')}</span></Hint>;
  if (!status.runner.online) return <Hint icon={IconInfo}><span>{tr('loadtest.list.offline1')}<code>docker compose --profile loadtest up -d --build</code>{tr('loadtest.list.offline2')}</span></Hint>;
  const i = status.runner.info;
  return <p className="lbl" style={{ marginBottom: 12 }}><Badge tone="ok">{tr('loadtest.list.online')}</Badge> {i ? `${i.k6} | ${i.cpus} CPU` : ''}</p>;
}

export function LoadTestsPage() {
  const [params] = useSearchParams(), navigate = useNavigate(), [picked, setPicked] = useState<number[]>([]);
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 4 ? [...p, id] : p));
  const status = useQuery(loadQ.status()), list = useQuery(loadQ.list());
  if (params.get('target')) return <Navigate to={`/uji-beban/baru?${params.toString()}`} replace />;   // dari tombol Uji beban di Playground: lanjut ke halaman uji baru dengan isian terisi
  return (
    <>
      <PageHead title={tr('loadtest.list.title')} icon={IconGauge}>
        {picked.length >= 2 && <Button onClick={() => navigate(`/uji-beban/banding?ids=${picked.join(',')}`)}>{tr('loadtest.list.compare', { n: picked.length })}</Button>}
        <Button primary icon={IconPlus} disabled={!status.data?.enabled} onClick={() => navigate('/uji-beban/baru')}>{tr('loadtest.list.new')}</Button>
      </PageHead>
      <p className="note" style={{ marginBottom: 12 }}>{tr('loadtest.list.note1')}<b>{tr('loadtest.list.note2')}</b>{tr('loadtest.list.note3')}</p>
      <RunnerStatus status={status.data} />
      <Async query={list}>{(tests) => tests.length ? (
        <List>{tests.map((t) => {
          const [tone, label] = STATUS_BADGE[t.status];
          return (
            <Item key={t.id} to={`/uji-beban/${t.id}`} title={t.name} sub={[tr('loadtest.list.sub', { target: t.target, n: t.stages.length, peak: Math.max(...t.stages.map((s) => s.vus)), ago: ago(t.created) }), t.stageCount ? t.analysis.verdict.title : t.error]}>
              {t.status === 'done' && <label className="checkline" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={tr('loadtest.list.pickAria', { name: t.name })} checked={picked.includes(t.id)} onChange={() => toggle(t.id)} /><span className="lbl">{tr('loadtest.list.compareLbl')}</span></label>}
              <Badge tone={tone}>{label}{t.status === 'running' ? ` ${t.stageCount}/${t.stages.length}` : ''}</Badge>
            </Item>
          );
        })}</List>
      ) : <Empty>{tr('loadtest.list.empty')}</Empty>}</Async>
    </>
  );
}
