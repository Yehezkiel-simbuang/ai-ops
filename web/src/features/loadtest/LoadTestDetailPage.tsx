import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAction } from '@/api/queries';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Charts';
import { DataTable } from '@/components/ui/DataTable';
import { Hint, Note, PageHead, Section } from '@/components/ui/Layout';
import { IconAlert, IconBan, IconCheck, IconCopy, IconGauge, IconLayers, IconPulse, IconSpark, IconTrash } from '@/components/icons';
import { del, post } from '@/lib/api';
import { ago, dateTime } from '@/lib/format';
import { peakVus, totalSeconds } from './form';
import { ArchitectureView } from './ArchitectureView';
import { BottleneckPanel } from './BottleneckPanel';
import { LiveFlow, LiveReplay } from './LiveFlow';
import { P95Chart, ThroughputChart } from './StageCharts';
import { STATUS_BADGE } from './LoadTestsPage';
import { isActive, loadQ } from './queries';
import type { AiExplanation, LoadTestDetail } from './types';
import { t as tr } from '@/i18n';

const ms = (v: number) => `${Math.round(v)} ms`;

/** Penjelasan dikerjakan di server dan disimpan di uji ini: pindah halaman atau tab tidak membatalkannya, dan hasilnya tetap ada saat kembali. */
function AiExplain({ id, ai }: { id: number; ai: AiExplanation | null }) {
  const ask = useAction(() => post(`/api/loadtests/${id}/explain`), { invalidate: [['loadtests', 'detail', id]] });
  const running = ai?.status === 'running' || ask.isPending;
  return (
    <Section title={tr('loadtest.ai.title')} icon={IconSpark}>
      <Button icon={IconSpark} disabled={running} onClick={() => ask.mutateAsync()}>{running ? tr('loadtest.ai.running') : ai?.status === 'done' ? tr('loadtest.ai.again') : ai?.status === 'failed' ? tr('loadtest.ai.retry') : tr('loadtest.ai.explain')}</Button>
      {running && <p className="lbl" role="status" style={{ marginTop: 8 }}>{tr('loadtest.ai.working')}</p>}
      {ai?.status === 'failed' && <Hint icon={IconAlert}><span>{tr('loadtest.ai.failed', { error: ai.error })}</span></Hint>}
      {ai?.status === 'done' && <><div className="lbl" style={{ margin: '8px 0 4px' }}>{tr('loadtest.ai.by', { model: ai.model, ago: ai.ts ? `, ${ago(ai.ts)}` : '' })}</div><p style={{ whiteSpace: 'pre-wrap' }}>{ai.text}</p></>}
    </Section>
  );
}

function Results({ t }: { t: LoadTestDetail }) {
  const a = t.analysis, kneeIdx = a.knee?.idx;
  const scrapeLabels = Array.from(new Set(t.stages.flatMap((s) => Object.keys(s.scraped))));
  return (
    <>
      <div className={`verdict ${a.verdict.tone}`} role="status"><b>{a.verdict.title}</b><p>{a.verdict.text}</p></div>
      <div className="cols sec">
        <div className="panel"><h2><IconPulse size={16} aria-hidden />{tr('loadtest.res.p95')}</h2><P95Chart stages={t.stages} criteria={t.criteria} kneeVus={a.knee?.vus} /><div className="lbl">{tr('loadtest.res.p95note', { ms: t.criteria.p95Ms })}</div></div>
        <div className="panel"><h2><IconGauge size={16} aria-hidden />{tr('loadtest.res.throughput')}</h2><ThroughputChart stages={t.stages} /><div className="lbl">{tr('loadtest.res.throughputNote')}</div></div>
      </div>
      {t.status === 'done' && t.bottleneck && t.stages.length > 0 && <Section title={tr('loadtest.res.bottleneck')} icon={IconAlert}><BottleneckPanel report={t.bottleneck} /></Section>}
      {t.architecture && t.replay && t.replay.length > 1 && <Section title={tr('loadtest.res.replay')} icon={IconPulse}><LiveReplay arch={t.architecture} frames={t.replay} /></Section>}
      {t.architecture && t.stages.length > 0 && <Section title={tr('loadtest.res.arch')} icon={IconLayers}><ArchitectureView arch={t.architecture} /></Section>}
      <Section title={tr('loadtest.res.perStage')} icon={IconGauge}>
        <DataTable textCols={1} heads={[tr('loadtest.res.h.stage'), tr('loadtest.res.h.users'), tr('loadtest.res.h.rps'), 'p50', 'p95', 'p99', tr('loadtest.res.h.err'), tr('loadtest.res.h.gen')]} empty={tr('loadtest.res.none')}
          rows={t.stages.map((s) => [
            <span key="n">{s.idx + 1}{s.idx === kneeIdx && <> <Badge tone="bad">{tr('loadtest.res.knee')}</Badge></>}{a.healthy?.idx === s.idx && <> <Badge tone="ok">{tr('loadtest.res.lastHealthy')}</Badge></>}</span>,
            String(s.vus), s.rps.toFixed(1), ms(s.p50), ms(s.p95), ms(s.p99), `${s.errPct.toFixed(1)}%`,
            <span key="c">{Math.round(s.genCpu * 100)}%{!s.valid && <> <Badge tone="warn">{tr('loadtest.res.impure')}</Badge></>}</span>
          ])} />
      </Section>
      {t.status === 'done' && t.stages.length > 0 && <AiExplain id={t.id} ai={t.ai} />}
      {scrapeLabels.length > 0 && (
        <Section title={tr('loadtest.res.scrape')} icon={IconPulse}>
          <DataTable textCols={1} heads={[tr('loadtest.res.scrapeHead'), ...scrapeLabels]} empty=""
            rows={t.stages.map((s) => [`${s.idx + 1} (${s.vus})`, ...scrapeLabels.map((l) => (s.scraped[l] ? `${s.scraped[l]!.avg.toFixed(1)} / ${s.scraped[l]!.max.toFixed(1)}` : '-'))])} />
          <Note>{tr('loadtest.res.scrapeNote')}</Note>
        </Section>
      )}
    </>
  );
}

export function LoadTestDetailPage() {
  const id = Number(useParams().id), [gone, setGone] = useState(false), query = useQuery({ ...loadQ.detail(id), enabled: !gone }), navigate = useNavigate(), { confirm } = useDialogs();
  const invalidate = [['loadtests']];
  const run = useAction((t: LoadTestDetail) => post(`/api/loadtests/${t.id}/run`), { success: tr('loadtest.det.approved'), invalidate });
  const cancel = useAction(() => post(`/api/loadtests/${id}/cancel`), { success: tr('loadtest.det.cancelAsked'), invalidate });
  const again = useAction(() => post<{ id: number }>(`/api/loadtests/${id}/duplicate`), { invalidate, onSuccess: (n) => navigate(`/uji-beban/${n.id}`) });
  const remove = useAction(() => del(`/api/loadtests/${id}`), { invalidate: [['loadtests', 'list']], onSuccess: () => { setGone(true); navigate('/uji-beban'); } });   // setelah dihapus, detail tidak boleh diambil ulang (404)

  const approve = async (t: LoadTestDetail) => {
    const ok = await confirm(
      tr('loadtest.det.confirm', { target: t.target, n: t.plan.length, peak: peakVus(t.plan), total: totalSeconds(t.plan) }),
      tr('loadtest.det.approveRun')
    );
    if (ok) await run.mutateAsync(t);
  };

  return (
    <Async query={query}>{(t) => {
      const [tone, label] = STATUS_BADGE[t.status], active = isActive(t.status);
      return (
        <>
          <PageHead title={t.name} icon={IconGauge}>
            <Badge tone={tone}>{label}</Badge>
            {t.status === 'draft' && <Button primary icon={IconCheck} onClick={() => approve(t)}>{tr('loadtest.det.approveRun')}</Button>}
            {active && <Button icon={IconBan} onClick={() => cancel.mutateAsync()}>{tr('loadtest.det.cancel')}</Button>}
            {!active && t.status !== 'draft' && <Button icon={IconCopy} onClick={() => again.mutateAsync()}>{tr('loadtest.det.again')}</Button>}
            {!active && <Button icon={IconTrash} aria-label={tr('loadtest.det.deleteAria')} onClick={async () => { if (await confirm(tr('loadtest.det.deleteConfirm', { name: t.name }), tr('loadtest.det.delete'))) await remove.mutateAsync(); }} />}
            <Badge tone="acc" to="/uji-beban">{tr('loadtest.det.all')}</Badge>
          </PageHead>
          <div className="lbl" style={{ margin: '-8px 0 14px' }}>
            {tr('loadtest.det.meta', { target: t.target, reqs: t.scenario.requests.map((r) => `${r.method} ${r.path} (${r.weight})`).join(', '), think: t.scenario.thinkSeconds, p95: t.criteria.p95Ms, err: t.criteria.errPct })}
            {t.approved_by ? tr('loadtest.det.approvedBy', { name: t.approved_by }) : ''}{t.started ? tr('loadtest.det.started', { time: dateTime(t.started) }) : ''}
          </div>
          {t.status === 'queued' && <Hint icon={IconAlert}>{tr('loadtest.det.queued1')}<code>docker compose --profile loadtest up -d</code>{tr('loadtest.det.queued2')}</Hint>}
          {t.status === 'running' && <div style={{ marginBottom: 14 }}><Progress total={t.plan.length} done={t.stages.length} running={1} failed={0} /><div className="lbl" style={{ marginTop: 4 }}>{tr('loadtest.det.progress', { done: t.stages.length, total: t.plan.length })}</div></div>}
          {t.status === 'running' && t.architecture && <Section title={tr('loadtest.det.liveFlow')} icon={IconPulse}><LiveFlow arch={t.architecture} live={t.live} /></Section>}
          {(t.status === 'failed' || t.status === 'cancelled') && t.error && <Hint icon={IconAlert}><span>{t.error}</span></Hint>}
          {t.status === 'draft' ? (
            <Note>{tr('loadtest.det.draft', { plan: t.plan.map((s) => tr('loadtest.det.planItem', { vus: s.vus, sec: s.seconds })).join(', ') })}</Note>
          ) : <Results t={t} />}
        </>
      );
    }}</Async>
  );
}
