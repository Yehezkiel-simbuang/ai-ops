// Playground: pasang susunan Docker Compose di server uji (khusus uji), periksa kesehatannya, uji beban, lalu copot.
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { q, useAction } from '@/api/queries';

import { useDialogs } from '@/components/dialogs/DialogProvider';
import { Async } from '@/components/ui/Async';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Hint, Item, List, Note, PageHead } from '@/components/ui/Layout';
import { Modal, ModalTitle } from '@/components/ui/Modal';
import { IconClose, IconCloud, IconGauge, IconInfo, IconList, IconPlay, IconPlus, IconTrash, IconWrench } from '@/components/icons';
import { del, get, post } from '@/lib/api';
import type { PlaygroundDeploy, PlaygroundStatus } from './types';
import { t } from '@/i18n';

const BUSY: PlaygroundStatus[] = ['deploying', 'stopping'];
export const playgroundQ = {
  list: () => queryOptions({
    queryKey: ['playground', 'list'], queryFn: () => get<PlaygroundDeploy[]>('/api/playground'),
    refetchInterval: (query) => (query.state.data?.some((d) => BUSY.includes(d.status)) ? 3000 : 15_000)   // lebih sering selama ada yang diproses
  })
};

export const STATUS: Record<PlaygroundStatus, [Tone, string]> = {
  draft: ['mute', t('playground.st.draft')], deploying: ['acc', t('playground.st.deploying')], running: ['ok', t('playground.st.running')], failed: ['bad', t('playground.st.failed')], stopping: ['acc', t('playground.st.stopping')], stopped: ['mute', t('playground.st.stopped')]
};

/** Ringkasan yang ditampilkan sebelum pemasangan disetujui: apa yang akan ditarik, dibuka, dan disimpan di server. */
export function deploySummary(d: Pick<PlaygroundDeploy, 'name' | 'server_name' | 'server_host' | 'analysis'>): string[] {
  const a = d.analysis;
  return [
    t('playground.sum.install', { name: d.name, server: d.server_name, host: d.server_host }),
    t('playground.sum.images', { images: a.services.map((s) => s.image).join(', ') }),
    a.publish.length ? t('playground.sum.ports', { ports: a.publish.map((p) => `${p.host} (${p.service})`).join(', ') }) : t('playground.sum.noPorts'),
    ...a.warnings.map((w) => t('playground.sum.warn', { w })),
    t('playground.sum.data')
  ];
}

function LogsDialog({ d, onClose }: { d: PlaygroundDeploy; onClose: () => void }) {
  const live = useQuery({ queryKey: ['playground', 'logs', d.id], queryFn: () => get<{ text: string }>(`/api/playground/${d.id}/logs`), enabled: d.status === 'running', refetchInterval: 5000 });
  const text = d.status === 'running' ? (live.data?.text ?? t('playground.logs.loading')) : (d.log || t('playground.logs.none'));
  return (
    <div className="form">
      <ModalTitle><IconList size={16} aria-hidden />{t('playground.logs.title', { name: d.name })}</ModalTitle>
      <p className="lbl">{d.status === 'running' ? t('playground.logs.live') : t('playground.logs.last')}</p>
      <pre className="out" tabIndex={0} style={{ maxHeight: 420, overflow: 'auto', fontSize: '.75rem', whiteSpace: 'pre-wrap' }}>{text}</pre>
      <div className="row actions"><Button icon={IconClose} onClick={onClose}>{t('playground.close')}</Button></div>
    </div>
  );
}

function Row({ d, onLogs }: { d: PlaygroundDeploy; onLogs: (d: PlaygroundDeploy) => void }) {
  const { confirm } = useDialogs(), navigate = useNavigate(), invalidate = [['playground']];
  const deploy = useAction(() => post(`/api/playground/${d.id}/deploy`), { invalidate });
  const stop = useAction(() => post(`/api/playground/${d.id}/stop`), { invalidate });
  const remove = useAction(() => del(`/api/playground/${d.id}`), { invalidate });
  const [tone, label] = STATUS[d.status], busy = BUSY.includes(d.status);
  const install = async () => {
    const ok = await confirm(<div>{deploySummary(d).map((l) => <p key={l}>{l}</p>)}</div>, d.status === 'running' ? t('playground.reinstall') : t('playground.install'));
    if (ok) await deploy.mutateAsync();
  };
  return (
    <Item title={d.name} sub={[t('playground.row.services', { server: d.server_name, host: d.server_host, n: d.analysis.services.length }), d.detail || t('playground.row.notInstalled'), d.target ? t('playground.row.target', { target: d.target }) : '']}>
      <Badge tone={tone}>{label}</Badge>
      {!busy && d.status !== 'running' && <Button primary icon={IconPlay} onClick={install}>{d.status === 'failed' ? t('playground.reinstall') : t('playground.install')}</Button>}
      {d.status === 'running' && <Button primary icon={IconGauge} onClick={() => navigate(`/uji-beban?target=${encodeURIComponent(d.target)}&nama=${encodeURIComponent(d.name)}&pg=${d.id}`)} disabled={!d.target}>{t('playground.row.loadtest')}</Button>}
      {d.status === 'running' && <Button onClick={install}>{t('playground.reinstall')}</Button>}
      {d.status !== 'draft' && <Button icon={IconList} onClick={() => onLogs(d)}>{t('playground.row.logs')}</Button>}
      {['running', 'failed'].includes(d.status) && <Button icon={IconTrash} onClick={async () => { if (await confirm(t('playground.row.removeConfirm', { name: d.name, server: d.server_name }), t('playground.row.remove'))) await stop.mutateAsync(); }}>{t('playground.row.remove')}</Button>}
      {!busy && d.status !== 'running' && <Button icon={IconWrench} aria-label={t('playground.row.editAria', { name: d.name })} onClick={() => navigate(`/playground/${d.id}`)} disabled={d.status === 'failed'} title={d.status === 'failed' ? t('playground.row.removeFirst') : undefined} />}
      {['draft', 'stopped'].includes(d.status) && <Button icon={IconTrash} aria-label={t('playground.row.deleteAria', { name: d.name })} onClick={async () => { if (await confirm(t('playground.row.deleteConfirm', { name: d.name }), t('playground.delete'))) await remove.mutateAsync(); }} />}
    </Item>
  );
}

export function PlaygroundPage() {
  const list = useQuery(playgroundQ.list()), servers = useQuery(q.servers());
  const navigate = useNavigate(), [logs, setLogs] = useState<number | null>(null);
  const playgrounds = (servers.data ?? []).filter((s) => s.playground);
  const current = logs === null ? null : (list.data ?? []).find((d) => d.id === logs) ?? null;
  // Status "Berjalan" tersimpan di basis data; cocokkan dengan keadaan nyata di server sekali saat halaman dibuka (baca-saja).
  const qc = useQueryClient(), [checked, setChecked] = useState(false);
  useEffect(() => {
    if (checked || !list.data) return; setChecked(true);
    const running = list.data.filter((d) => d.status === 'running');
    if (running.length) void Promise.allSettled(running.map((d) => post(`/api/playground/${d.id}/check`))).then(() => qc.invalidateQueries({ queryKey: ['playground'] }));
  }, [checked, list.data, qc]);
  useEffect(() => { if (logs !== null && !current && list.data) setLogs(null); }, [logs, current, list.data]);
  return (
    <>
      <PageHead title={t('playground.title')} icon={IconCloud}>
        <Button primary icon={IconPlus} disabled={!playgrounds.length} onClick={() => navigate('/playground/baru')}>{t('playground.newStack')}</Button>
      </PageHead>
      <ol className="pg-how" aria-label={t('playground.how.aria')}><li><b>{t('playground.how.1')}</b><span className="lbl">{t('playground.how.1d')}</span></li><li><b>{t('playground.how.2')}</b><span className="lbl">{t('playground.how.2d')}</span></li><li><b>{t('playground.how.3')}</b><span className="lbl">{t('playground.how.3d')}</span></li><li><b>{t('playground.how.4')}</b><span className="lbl">{t('playground.how.4d')}</span></li></ol>
      <Note>{t('playground.note1')}<Link to="/uji-beban">{t('playground.note2')}</Link>{t('playground.note3')}<b>{t('playground.note4')}</b>{t('playground.note5')}</Note>
      {servers.data && !playgrounds.length && (
        <Hint icon={IconInfo}><span>{t('playground.nosrv.1')}<Link to="/server">{t('playground.nosrv.2')}</Link>{t('playground.nosrv.3')}<b>{t('playground.nosrv.4')}</b>{t('playground.nosrv.5')}<b>{t('playground.nosrv.6')}</b>{t('playground.nosrv.7')}</span></Hint>
      )}
      <Async query={list}>{(rows) => rows.length
        ? <List>{rows.map((d) => <Row key={d.id} d={d} onLogs={(x) => setLogs(x.id)} />)}</List>
        : <div className="panel pg-empty"><h2>{t('playground.empty.title')}</h2><p className="lbl">{t('playground.empty.note')}</p><div className="row"><Button primary icon={IconPlus} disabled={!playgrounds.length} onClick={() => navigate('/playground/baru')}>{t('playground.empty.start')}</Button></div></div>}
      </Async>
      <Modal open={current !== null} onClose={() => setLogs(null)}>{current && <LogsDialog d={current} onClose={() => setLogs(null)} />}</Modal>
    </>
  );
}
