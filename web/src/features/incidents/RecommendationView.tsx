// Satu rekomendasi: diagnosis, langkah (dengan kotak pilih), tombol setujui/tolak/susun ulang, dan hasil eksekusi.
import { useState } from 'react';
import { useAction } from '@/api/queries';
import type { ExecPath, RecStep, Recommendation, StepStatus } from '@/api/types';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { PlanStatusBadge, RecStatusBadge } from '@/components/StatusBadges';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Hint, Note } from '@/components/ui/Layout';
import { IconAlert, IconBan, IconBulb, IconCheck, IconEye, IconList, IconOk, IconRefresh, IconTimer, IconWrench, IconClose, IconBad, type IconType } from '@/components/icons';
import { post } from '@/lib/api';
import { toast } from '@/lib/toast';
import { t } from '@/i18n';

export const EXEC_PATHS: Record<ExecPath, string> = { ssh: t('incidents.exec.ssh'), agent: t('incidents.exec.agent'), none: t('incidents.exec.none') };
const RISK: Record<string, Tone> = { rendah: 'ok', sedang: 'warn', tinggi: 'bad' };
const STEP_STATUS: Record<StepStatus, [Tone, IconType, string]> = {
  pending: ['mute', IconTimer, t('incidents.step.pending')], running: ['acc', IconRefresh, t('incidents.step.running')], done: ['ok', IconOk, t('incidents.step.done')], failed: ['bad', IconBad, t('incidents.step.failed')],
  skipped: ['mute', IconClose, t('incidents.step.skipped')], blocked: ['bad', IconBan, t('incidents.step.blocked')], queued: ['acc', IconTimer, t('incidents.step.queued')]
};
const CLASS_BADGE = { read: ['mute', IconEye, t('incidents.class.read')], change: ['warn', IconWrench, t('incidents.class.change')], blocked: ['bad', IconBan, t('incidents.class.blocked')] } as const;

const RISK_LABEL: Record<string, string> = { rendah: t('incidents.risk.rendah'), sedang: t('incidents.risk.sedang'), tinggi: t('incidents.risk.tinggi') };

const canSelect = (s: RecStep) => s.class !== 'blocked' && s.status !== 'done';

function StepCard({ s, actionable, checked, onToggle }: { s: RecStep; actionable: boolean; checked: boolean; onToggle: (v: boolean) => void }) {
  const [tone, Icon, label] = STEP_STATUS[s.status] ?? STEP_STATUS.pending;
  const [cTone, CIcon, cLabel] = CLASS_BADGE[s.class];
  return (
    <div className={`card${s.class === 'change' && actionable ? ' wait' : ''}`}>
      <div className="hd">
        <input type="checkbox" checked={checked} disabled={!actionable || !canSelect(s)} aria-label={t('incidents.step.pick', { n: s.n })} onChange={(e) => onToggle(e.target.checked)} />
        <b>{s.n}. {s.title}</b>
        <Badge tone={cTone} icon={CIcon}>{cLabel}</Badge>
        <Badge tone={RISK[s.risk] ?? 'mute'}>{t('incidents.risk', { risk: RISK_LABEL[s.risk] ?? s.risk })}</Badge>
        <div className="grow" />
        <Badge tone={tone} icon={Icon}>{label}</Badge>
      </div>
      <div className="bd">
        <pre className="cmd">{s.command}</pre>
        {s.rationale && <div className="thought">{s.rationale}</div>}
        {s.rollback && <div className="lbl">{t('incidents.step.rollback', { text: s.rollback })}</div>}
        {(s.stdout || s.stderr) && (
          <details>
            <summary>{t('incidents.step.output', { code: s.exit_code ?? '', via: s.via ?? '-' })}</summary>
            <pre className="out">{(s.stdout || '') + (s.stderr ? `\n[stderr]\n${s.stderr}` : '')}</pre>
          </details>
        )}
      </div>
    </div>
  );
}

/** incident.id kosong = rencana patch (tanpa insiden): tidak ada tombol susun ulang. */
export function RecommendationView({ incident, rec, path }: { incident: { id: number | null; server_name: string }; rec: Recommendation; path: ExecPath }) {
  const { confirm } = useDialogs();
  const [selected, setSelected] = useState<Record<number, boolean>>(() => Object.fromEntries(rec.steps.map((s) => [s.n, canSelect(s)])));
  const actionable = rec.status === 'proposed' || rec.status === 'failed';
  const chosen = rec.steps.filter((s) => selected[s.n] && canSelect(s));
  const changes = chosen.filter((s) => s.class === 'change');
  const invalidate = [['incidents'], ['overview'], ['patch-plan']];

  const approve = useAction(() => post(`/api/recommendations/${rec.id}/approve`, { steps: chosen.map((s) => s.n) }), { success: t('incidents.rec.approved'), invalidate });
  const reject = useAction(() => post(`/api/recommendations/${rec.id}/reject`), { invalidate });
  const regenerate = useAction((useModel: boolean) => { toast(t('incidents.rec.regenerating')); return post(`/api/incidents/${incident.id}/regenerate`, { useModel }); }, { invalidate });
  const isPatch = rec.kind === 'patch' || incident.id === null;

  const doApprove = async () => {
    const what = changes.length ? t('incidents.rec.approveChanges', { n: changes.length }) : t('incidents.rec.approveReadOnly');
    const ok = await confirm(t('incidents.rec.confirm', { n: chosen.length, what, server: incident.server_name, path: EXEC_PATHS[path] }), t('incidents.rec.approveTitle'));
    if (ok) await approve.mutateAsync();
  };

  return (
    <>
      <div className="row" style={{ marginBottom: 8 }}>
        <h2 style={{ margin: 0 }}><IconBulb size={16} aria-hidden />{isPatch ? t('incidents.rec.patchPlan') : t('incidents.rec.recommendation')} #{rec.id}</h2>
        {isPatch ? <PlanStatusBadge status={rec.status} /> : <RecStatusBadge status={rec.status} />}
        {!isPatch && <Badge>{rec.source === 'llm' ? t('incidents.rec.byModel') : t('incidents.rec.byPlaybook')}</Badge>}
        <div className="grow" />
        <span className="lbl">{t('incidents.rec.path', { path: EXEC_PATHS[path] })}</span>
      </div>
      <Hint><span style={{ whiteSpace: 'pre-line' }}>{rec.diagnosis}</span></Hint>
      <div className="tl">{rec.steps.map((s) => <StepCard key={s.id} s={s} actionable={actionable} checked={!!selected[s.n]} onToggle={(v) => setSelected((x) => ({ ...x, [s.n]: v }))} />)}</div>

      {rec.summary && (
        <div style={{ marginTop: 12 }}>
          <Hint icon={rec.status === 'done' ? IconOk : IconAlert}>
            <div>{rec.summary}</div>
            {rec.verify_out && <pre className="out" style={{ marginTop: 8 }}>{t('incidents.rec.verify', { text: rec.verify_out })}</pre>}
            {rec.resolved_after && <div className="lbl">{t('incidents.rec.recovered')}</div>}
          </Hint>
        </div>
      )}

      {actionable && (
        <>
          <div className="row" style={{ marginTop: 14 }}>
            <Button primary icon={IconCheck} disabled={!chosen.length || path === 'none'} onClick={doApprove}>{t('incidents.rec.approveBtn', { n: chosen.length })}</Button>
            <Button icon={IconBan} onClick={() => reject.mutateAsync()}>{t('incidents.rec.reject')}</Button>
            {!isPatch && <Button icon={IconBulb} onClick={() => regenerate.mutateAsync(true)}>{t('incidents.rec.regenModel')}</Button>}
            {!isPatch && <Button icon={IconList} onClick={() => regenerate.mutateAsync(false)}>{t('incidents.rec.regenPlaybook')}</Button>}
          </div>
          {path === 'none' && <Note>{t('incidents.rec.noPath')}</Note>}
        </>
      )}
    </>
  );
}
