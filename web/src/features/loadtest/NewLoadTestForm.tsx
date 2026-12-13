// Formulir uji beban baru dalam tata letak penyusun: langkah bernomor di kiri, ringkasan "yang akan diuji" dan pratinjau arsitektur di kanan.
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useAction } from '@/api/queries';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Hint, Note } from '@/components/ui/Layout';
import { Step } from '@/components/ui/Step';
import { IconAlert, IconCheck, IconClose, IconInfo, IconPlus, IconTrash } from '@/components/icons';
import { post } from '@/lib/api';
import { ArchitectureDiagram, Legend } from './ArchitectureView';
import { PRESET_LABELS, buildPayload, initialForm, peakVus, problems, stagePreset, totalSeconds, type FormState, type PresetKind } from './form';
import { loadQ } from './queries';
import type { LoadTest, LoadTestStatus, Method } from './types';
import { t } from '@/i18n';

const METHODS: Method[] = ['GET', 'POST', 'PUT', 'DELETE'];
const patchAt = <T,>(list: T[], i: number, patch: Partial<T>): T[] => list.map((x, j) => (j === i ? { ...x, ...patch } : x));
const dropAt = <T,>(list: T[], i: number): T[] => list.filter((_, j) => j !== i);
const minutes = (s: number): string => (s >= 120 ? t('loadtest.new.minutes', { n: Math.round(s / 60) }) : t('loadtest.new.seconds', { n: s }));

/** Pratinjau susunan Playground yang diuji: komponennya dan apa yang akan dicatat. */
function SetupPreview({ pg }: { pg: number }) {
  const q = useQuery(loadQ.preview(pg));
  if (!q.data) return q.isLoading ? <p className="lbl">{t('loadtest.new.loading')}</p> : null;
  const a = q.data.architecture;
  return (
    <div className="stack" aria-label={t('loadtest.new.setupAria')}>
      <p className="lbl" style={{ margin: 0 }}>{t('loadtest.new.setup1')}<b>{q.data.setup.name}</b>{t('loadtest.new.setup2', { n: a.nodes.length })}</p>
      <ArchitectureDiagram boxes={a.current} edges={a.edges} label={t('loadtest.new.setupLabel')} />
      <Legend />
      <p className="lbl" style={{ margin: 0 }}>{t('loadtest.new.setupNote')}</p>
    </div>
  );
}

export function NewLoadTestForm({ status, onCreated, onCancel, prefill }: { status: LoadTestStatus | undefined; onCreated: (id: number) => void; onCancel: () => void; prefill?: { target?: string; name?: string; playgroundId?: number } }) {
  const [f, setF] = useState<FormState>(() => ({ ...initialForm(), ...(prefill?.target ? { target: prefill.target } : {}), ...(prefill?.name ? { name: t('loadtest.new.namePrefix', { name: prefill.name }) } : {}), ...(prefill?.playgroundId ? { playgroundId: prefill.playgroundId } : {}) })), set = (patch: Partial<FormState>) => setF((x) => ({ ...x, ...patch }));
  const issues = problems(f);
  const create = useAction(() => post<LoadTest>('/api/loadtests', buildPayload(f)), { success: t('loadtest.new.created'), invalidate: [['loadtests']], onSuccess: (t) => onCreated(t.id) });
  const peak = peakVus(f.stages), total = totalSeconds(f.stages), weights = f.requests.reduce((s, r) => s + r.weight, 0);
  return (
    <form className="pg-layout" onSubmit={(e) => { e.preventDefault(); create.mutate(); }} aria-label={t('loadtest.new.aria')}>
      <div className="pg-main panel">
        <Step n={1} title={t('loadtest.new.step1')} hint={t('loadtest.new.step1hint')}>
          <div className="cols tight">
            <Field label={t('loadtest.new.name')}><input required maxLength={80} placeholder={t('loadtest.new.namePh')} value={f.name} onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label={t('loadtest.new.target')} hint={status ? t('loadtest.new.targetHint', { extra: status.allowedHosts.length ? t('loadtest.new.orHosts', { list: status.allowedHosts.join(', ') }) : '' }) : undefined}>
              <input required className="mono" placeholder="http://10.0.0.5:8080" aria-label={t('loadtest.new.targetAria')} value={f.target} onChange={(e) => set({ target: e.target.value })} />
            </Field>
          </div>
          <h3>{t('loadtest.new.scenario')}</h3>
          <Note>{t('loadtest.new.scenarioNote')}</Note>
          {f.requests.map((r, i) => (
            <div className="row" key={i}>
              <select aria-label={t('loadtest.new.method')} value={r.method} onChange={(e) => set({ requests: patchAt(f.requests, i, { method: e.target.value as Method }) })}>{METHODS.map((m) => <option key={m}>{m}</option>)}</select>
              <input className="mono" style={{ flex: '1 1 160px' }} placeholder={t('loadtest.new.pathPh')} aria-label={t('loadtest.new.path')} value={r.path} onChange={(e) => set({ requests: patchAt(f.requests, i, { path: e.target.value }) })} />
              <input type="number" min={1} max={100} style={{ width: 80 }} aria-label={t('loadtest.new.weight')} title={t('loadtest.new.weightTitle')} value={r.weight} onChange={(e) => set({ requests: patchAt(f.requests, i, { weight: Math.max(1, Number(e.target.value) || 1) }) })} />
              {r.method !== 'GET' && <input className="mono" style={{ flex: '1 1 160px' }} placeholder={t('loadtest.new.bodyPh')} aria-label={t('loadtest.new.body')} value={r.body ?? ''} onChange={(e) => set({ requests: patchAt(f.requests, i, { body: e.target.value }) })} />}
              <Button icon={IconTrash} aria-label={t('loadtest.new.delReq')} disabled={f.requests.length === 1} onClick={() => set({ requests: dropAt(f.requests, i) })} />
            </div>
          ))}
          <div className="row">
            <Button icon={IconPlus} onClick={() => set({ requests: [...f.requests, { name: '', method: 'GET', path: '/', weight: 1 }] })}>{t('loadtest.new.addReq')}</Button>
            <label className="checkline"><span>{t('loadtest.new.think')}</span><input type="number" min={0} max={30} step={0.5} className="input-md" aria-label={t('loadtest.new.thinkAria')} value={f.thinkSeconds} onChange={(e) => set({ thinkSeconds: Math.max(0, Number(e.target.value) || 0) })} /></label>
          </div>
        </Step>

        <Step n={2} title={t('loadtest.new.step2')} hint={t('loadtest.new.step2hint')}>
          <div className="chips" role="group" aria-label={t('loadtest.new.presetAria')}>{(Object.keys(PRESET_LABELS) as PresetKind[]).map((k) => <button key={k} type="button" onClick={() => set({ stages: stagePreset(k) })}>{PRESET_LABELS[k]}</button>)}</div>
          {f.stages.map((s, i) => (
            <div className="row" key={i}>
              <span className="lbl" style={{ width: 60 }}>{t('loadtest.new.stageN', { n: i + 1 })}</span>
              <input type="number" min={1} max={2000} style={{ width: 100 }} aria-label={t('loadtest.new.stageUsersAria', { n: i + 1 })} value={s.vus} onChange={(e) => set({ stages: patchAt(f.stages, i, { vus: Math.max(1, Number(e.target.value) || 1) }) })} /><span className="lbl">{t('loadtest.new.users')}</span>
              <input type="number" min={5} max={600} style={{ width: 100 }} aria-label={t('loadtest.new.stageSecAria', { n: i + 1 })} value={s.seconds} onChange={(e) => set({ stages: patchAt(f.stages, i, { seconds: Math.max(5, Number(e.target.value) || 5) }) })} /><span className="lbl">{t('loadtest.new.sec')}</span>
              <Button icon={IconTrash} aria-label={t('loadtest.new.delStage', { n: i + 1 })} disabled={f.stages.length === 1} onClick={() => set({ stages: dropAt(f.stages, i) })} />
            </div>
          ))}
          <div className="row">
            <Button icon={IconPlus} disabled={f.stages.length >= 12} onClick={() => set({ stages: [...f.stages, { vus: Math.round(peak * 2) || 10, seconds: 30 }] })}>{t('loadtest.new.addStage')}</Button>
            <span className="lbl">{t('loadtest.new.total', { total, peak })}</span>
          </div>
        </Step>

        <Step n={3} title={t('loadtest.new.step3')} hint={t('loadtest.new.step3hint')}>
          <div className="cols tight">
            <Field label={t('loadtest.new.p95max')}><input type="number" min={10} max={60000} value={f.criteria.p95Ms} onChange={(e) => set({ criteria: { ...f.criteria, p95Ms: Number(e.target.value) || 1000 } })} /></Field>
            <Field label={t('loadtest.new.errmax')}><input type="number" min={0} max={100} step={0.5} value={f.criteria.errPct} onChange={(e) => set({ criteria: { ...f.criteria, errPct: Number(e.target.value) || 0 } })} /></Field>
          </div>
          <details>
            <summary>{t('loadtest.new.scrapeSummary')}</summary>
            <div className="body">
              <Note>{t('loadtest.new.scrapeNote')}</Note>
              {f.scrape.map((s, i) => (
                <div className="row" key={i}>
                  <input placeholder={t('loadtest.new.labelPh')} aria-label={t('loadtest.new.labelAria')} style={{ width: 130 }} value={s.label} onChange={(e) => set({ scrape: patchAt(f.scrape, i, { label: e.target.value }) })} />
                  <input className="mono" placeholder="http://10.0.0.5:9100/metrics" aria-label={t('loadtest.new.urlAria')} style={{ flex: '1 1 200px' }} value={s.url} onChange={(e) => set({ scrape: patchAt(f.scrape, i, { url: e.target.value }) })} />
                  <input className="mono" placeholder="node_load1" aria-label={t('loadtest.new.metricAria')} style={{ width: 170 }} value={s.metric} onChange={(e) => set({ scrape: patchAt(f.scrape, i, { metric: e.target.value }) })} />
                  <Button icon={IconTrash} aria-label={t('loadtest.new.delMetric')} onClick={() => set({ scrape: dropAt(f.scrape, i) })} />
                </div>
              ))}
              <div><Button icon={IconPlus} disabled={f.scrape.length >= 6} onClick={() => set({ scrape: [...f.scrape, { label: '', url: '', metric: '' }] })}>{t('loadtest.new.addMetric')}</Button></div>
            </div>
          </details>
          <details>
            <summary>{t('loadtest.new.headersSummary')}</summary>
            <div className="body">
              <Note>{t('loadtest.new.headersNote')}</Note>
              {f.headers.map((h, i) => (
                <div className="row" key={i}>
                  <input className="mono" placeholder="Authorization" aria-label={t('loadtest.new.headerNameAria')} style={{ width: 180 }} value={h.key} onChange={(e) => set({ headers: patchAt(f.headers, i, { key: e.target.value }) })} />
                  <input className="mono" type="password" autoComplete="off" placeholder={t('loadtest.new.valuePh')} aria-label={t('loadtest.new.headerValueAria')} style={{ flex: '1 1 200px' }} value={h.value} onChange={(e) => set({ headers: patchAt(f.headers, i, { value: e.target.value }) })} />
                  <Button icon={IconTrash} aria-label={t('loadtest.new.delHeader')} onClick={() => set({ headers: dropAt(f.headers, i) })} />
                </div>
              ))}
              <div><Button icon={IconPlus} disabled={f.headers.length >= 10} onClick={() => set({ headers: [...f.headers, { key: '', value: '' }] })}>{t('loadtest.new.addHeader')}</Button></div>
            </div>
          </details>
        </Step>
      </div>

      <aside className="pg-aside panel" aria-label={t('loadtest.new.aside')}>
        <h2>{t('loadtest.new.asideTitle')}</h2>
        <dl className="lt-summary">
          <dt>{t('loadtest.new.dtName')}</dt><dd>{f.name.trim() || <span className="lbl">{t('loadtest.new.notFilled')}</span>}</dd>
          <dt>{t('loadtest.new.dtTarget')}</dt><dd className="mono">{f.target.trim() || <span className="lbl">{t('loadtest.new.notFilled')}</span>}</dd>
          <dt>{t('loadtest.new.dtScenario')}</dt><dd>{t('loadtest.new.reqCount', { n: f.requests.length, weights: weights ? t('loadtest.new.weights', { w: weights }) : '' })}</dd>
          <dt>{t('loadtest.new.dtLoad')}</dt><dd>{t('loadtest.new.loadVal', { n: f.stages.length, peak, time: minutes(total) })}</dd>
          <dt>{t('loadtest.new.dtHealthy')}</dt><dd>{t('loadtest.new.healthyVal', { p95: f.criteria.p95Ms, err: f.criteria.errPct })}</dd>
        </dl>
        {f.playgroundId
          ? <SetupPreview pg={f.playgroundId} />
          : <Hint icon={IconInfo}><span>{t('loadtest.new.noPg1')}<b>{t('loadtest.new.noPg2')}</b>{t('loadtest.new.noPg3')}</span></Hint>}
        <div className="pg-next">
          <b>{t('loadtest.new.next')}</b>
          <ol className="lbl"><li>{t('loadtest.new.next1a')}<b>{t('loadtest.new.next1b')}</b>{t('loadtest.new.next1c')}</li><li>{t('loadtest.new.next2a')}<b>{t('loadtest.new.next2b')}</b>{t('loadtest.new.next2c')}</li><li>{t('loadtest.new.next3a')}<b>{t('loadtest.new.next3b')}</b>{t('loadtest.new.next3c')}<b>{t('loadtest.new.next3d')}</b>{t('loadtest.new.next3e')}</li></ol>
        </div>
        <Hint icon={IconAlert}>
          <label className="checkline" style={{ alignItems: 'flex-start' }}>
            <input type="checkbox" checked={f.confirm} onChange={(e) => set({ confirm: e.target.checked })} />
            <span><b>{t('loadtest.new.confirmA')}</b>{t('loadtest.new.confirmB')}</span>
          </label>
        </Hint>
        {issues.length > 0 && f.name && <Note>{issues.join('. ')}.</Note>}
        <div className="row">
          <button type="submit" className="primary" disabled={issues.length > 0 || create.isPending}><IconCheck size={16} aria-hidden />{t('loadtest.new.saveDraft')}</button>
          <Button icon={IconClose} onClick={onCancel}>{t('loadtest.new.cancel')}</Button>
        </div>
      </aside>
    </form>
  );
}
