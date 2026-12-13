import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { q, useAction } from '@/api/queries';
import type { PlanStepStatus, Run, RunCommand, RunDetail, RunThought } from '@/api/types';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { RunStatusBadge } from '@/components/StatusBadges';
import { Async } from '@/components/ui/Async';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Progress } from '@/components/ui/Charts';
import { Empty, Hint, PageHead } from '@/components/ui/Layout';
import { IconBad, IconBan, IconClose, IconEye, IconGauge, IconList, IconOk, IconPlay, IconRefresh, IconSend, IconStop, IconTerminal, IconTimer, IconTrash, IconWrench, type IconType } from '@/components/icons';
import { del, post } from '@/lib/api';
import { fmt } from '@/lib/format';
import { NotifyOptIn } from '@/layout/useApprovalAlert';
import { ApprovalCard } from './ApprovalCard';
import { CommandExplain } from '@/components/CommandExplain';
import { Collapsible, RichText } from '@/components/RichText';
import { t } from '@/i18n';

const STEP_ICON: Record<PlanStepStatus, [IconType, string]> = { pending: [IconTimer, 'pending'], running: [IconRefresh, 'running'], done: [IconOk, 'done'], failed: [IconBad, 'failed'], skipped: [IconClose, 'skipped'] };
const CLASS_BADGE: Record<string, [Tone, IconType, string]> = { read: ['mute', IconEye, t('setup.run.read')], change: ['warn', IconWrench, t('setup.run.change')] };
const CMD_STATUS = (c: RunCommand): [Tone, string] => ({
  done: ['ok', t('setup.run.sDone')], failed: ['bad', t('setup.run.sFailed', { code: String(c.exit_code) })], running: ['acc', t('setup.run.sRunning')], rejected: ['mute', t('setup.run.sRejected')], blocked: ['bad', t('setup.run.blocked')], approved: ['acc', t('setup.run.sApproved')]
} as Record<string, [Tone, string]>)[c.status] ?? ['mute', c.status];

/** Tambahan sekali tekan; cukup untuk beberapa langkah lagi tanpa membuat anggaran terlalu longgar. */
export const TOP_UP = { addTurns: 20, addTokens: 150_000 };
const WARN_AT = 0.8;
export const usage = (r: Pick<Run, 'turns' | 'max_turns' | 'tokens' | 'token_budget'>) => ({ turns: r.turns / r.max_turns, tokens: r.tokens / r.token_budget });
export const outOfBudget = (r: Pick<Run, 'status' | 'turns' | 'max_turns' | 'tokens' | 'token_budget'>) => r.status !== 'running' && r.status !== 'waiting_approval' && r.status !== 'draft' && (r.turns >= r.max_turns || r.tokens >= r.token_budget);   // server menolak start bila habis, apa pun statusnya
const nearLimit = (r: Run) => { const u = usage(r); return Math.max(u.turns, u.tokens) >= WARN_AT; };

function Plan({ run }: { run: Run }) {
  const n = run.steps.length, count = (s: PlanStepStatus) => run.steps.filter((x) => x.status === s).length;
  return (
    <div>
      <h2><IconList size={16} aria-hidden />{t('setup.run.plan')}</h2>
      {n ? (
        <>
          <Progress total={n} done={count('done')} running={count('running')} failed={count('failed')} />
          <div className="steps" style={{ marginTop: 8 }}>{run.steps.map((s) => {
            const [Icon, cls] = STEP_ICON[s.status] ?? STEP_ICON.pending;
            return (
              <div className="step" key={s.id}>
                <span className={`ico ${cls}`}><Icon size={16} aria-hidden className={s.status === 'running' ? 'spin' : undefined} /></span>
                <div><div className="t">{s.id}. {s.title}</div>{s.detail && <div className="d">{s.detail}</div>}{s.note && <div className="n">{s.note}</div>}</div>
              </div>
            );
          })}</div>
        </>
      ) : <div className="lbl">{t('setup.run.noPlan')}</div>}
      <h2 className="mt"><IconGauge size={16} aria-hidden />{t('setup.run.budget')}</h2>
      <div className="lbl">{t('setup.run.budgetLine', { turns: run.turns, max: run.max_turns, tokens: fmt(run.tokens), budget: fmt(run.token_budget) })}</div>
    </div>
  );
}

function CommandCard({ c }: { c: RunCommand }) {
  const [cTone, CIcon, cLabel] = CLASS_BADGE[c.class] ?? ['bad', IconBan, t('setup.run.blocked')] as [Tone, IconType, string];
  const [sTone, sLabel] = CMD_STATUS(c);
  return (
    <div className={`card${c.status === 'blocked' ? ' blk' : ''}`}>
      <div className="hd">
        <Badge tone={cTone} icon={CIcon}>{cLabel}</Badge>
        {c.status !== 'blocked' && <Badge tone={sTone}>{sLabel}</Badge>}
        <span className="lbl">#{c.id}{c.decided_by ? ` | ${c.decided_by}` : ''}</span>
      </div>
      <div className="bd">
        {c.purpose && <div className="thought">{c.purpose}</div>}
        <pre className="cmd">{c.command}</pre>
        <CommandExplain explain={c.explain} open={c.status === 'pending_approval'} />
        {(c.status === 'blocked' || c.status === 'rejected') && <div className="lbl">{c.reason}</div>}
        {(c.stdout || c.stderr) && <details><summary>{t('setup.run.output')}{c.exit_code != null ? ` (exit ${c.exit_code})` : ''}</summary><pre className="out">{(c.stdout || '') + (c.stderr ? `\n[stderr]\n${c.stderr}` : '')}</pre></details>}
      </div>
    </div>
  );
}

type Event = { ts: number; command: RunCommand } | { ts: number; thought: RunThought };

/**
 * Susunan tumpukan: giliran terbaru di atas, jadi perintah yang menunggu persetujuan selalu terlihat tanpa menggulir.
 * Catatan agen menempel pada perintah sesudahnya (satu giliran = catatan lalu perintah), lalu urutan antar-giliran dibalik.
 */
export function turns(d: Pick<RunDetail, 'commands' | 'thoughts'>): Array<{ key: string; thought?: RunThought; command?: RunCommand }> {
  const events: Event[] = [...d.commands.map((command) => ({ ts: command.ts, command })), ...d.thoughts.map((thought) => ({ ts: thought.ts, thought }))].sort((a, b) => a.ts - b.ts);
  const out: Array<{ key: string; thought?: RunThought; command?: RunCommand }> = []; let pending: RunThought | undefined;
  for (const e of events) {
    if ('thought' in e) {
      if (!(e.thought.thought || e.thought.summary)) continue;
      if (e.thought.done) { if (pending) { out.push({ key: `t${pending.ts}`, thought: pending }); pending = undefined; } out.push({ key: `t${e.ts}`, thought: e.thought }); }   // ringkasan akhir berdiri sendiri
      else { if (pending) out.push({ key: `t${pending.ts}`, thought: pending }); pending = e.thought; }
    } else { out.push({ key: `c${e.command.id}`, thought: pending, command: e.command }); pending = undefined; }
  }
  if (pending) out.push({ key: `t${pending.ts}`, thought: pending });
  return out.reverse();
}

function Timeline({ d }: { d: RunDetail }) {
  const items = turns(d).map((u) => (
    <div className="turn" key={u.key}>
      {u.thought && <div className="thought">{u.thought.done ? t('setup.run.doneSummary', { summary: u.thought.summary }) : u.thought.thought}</div>}
      {u.command && (u.command.status === 'pending_approval' ? <ApprovalCard command={u.command} /> : <CommandCard c={u.command} />)}
    </div>
  ));
  if (!items.length) return <Empty>{d.run.status === 'draft' ? t('setup.run.notStarted') : t('setup.run.waitingModel')}</Empty>;
  return <div className="tl">{items}</div>;
}

/** Arahan ke agen di tengah proses (mis. "pakai MySQL, bukan MariaDB"). Dibaca agen di giliran berikutnya dan lebih utama daripada rencana awal. */
function NoteBox({ id, notes }: { id: string; notes: Array<{ ts: number; text: string }> }) {
  const [text, setText] = useState('');
  const send = useAction(() => post(`/api/runs/${id}/note`, { text: text.trim() }), { success: t('setup.run.noteSent'), invalidate: [['runs']], onSuccess: () => setText('') });
  return (
    <section className="panel" aria-label={t('setup.run.noteTitle')} style={{ margin: '0 0 14px' }}>
      <div className="row" style={{ marginBottom: 6 }}><b>{t('setup.run.noteTitle')}</b><span className="lbl">{t('setup.run.noteHelp')}</span></div>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <textarea aria-label={t('setup.run.noteAria')} maxLength={1000} style={{ flex: '1 1 320px', minHeight: 54 }} placeholder={t('setup.run.notePh')} value={text} onChange={(e) => setText(e.target.value)} />
        <Button primary icon={IconSend} disabled={!text.trim() || send.isPending} onClick={() => send.mutateAsync()}>{t('setup.run.noteSend')}</Button>
      </div>
      {notes.length > 0 && <ul className="lbl" style={{ margin: '8px 0 0', paddingLeft: 18 }} aria-label={t('setup.run.noteSentAria')}>{notes.map((n) => <li key={`${n.ts}-${n.text}`}>{n.text}</li>)}</ul>}
    </section>
  );
}

function Body({ id, d }: { id: string; d: RunDetail }) {
  const { confirm } = useDialogs(), navigate = useNavigate(), run = d.run;
  const active = run.status === 'running' || run.status === 'waiting_approval';
  const invalidate = [['runs'], ['overview']];
  const start = useAction(() => post(`/api/runs/${id}/start`), { success: t('setup.run.started'), invalidate });
  const topUp = useAction(() => post(`/api/runs/${id}/budget`, TOP_UP), { success: t('setup.run.topped'), invalidate });
  const resume = useAction(async () => { await post(`/api/runs/${id}/budget`, TOP_UP); await post(`/api/runs/${id}/start`); }, { success: t('setup.run.resumed'), invalidate });
  const spent = outOfBudget(run), warn = active && nearLimit(run);
  const extra = t('setup.run.extra', { turns: TOP_UP.addTurns, tokens: fmt(TOP_UP.addTokens) });
  const stop = useAction(() => post(`/api/runs/${id}/stop`), { invalidate });
  const remove = useAction(() => del(`/api/runs/${id}`), { invalidate, onSuccess: () => navigate('/setup') });
  const confirmDelete = async () => { if (await confirm(t('setup.run.confirmDelete'), t('setup.run.delete'))) await remove.mutateAsync(); };
  return (
    <>
      <PageHead title={run.name} icon={IconWrench}>
        <RunStatusBadge status={run.status} />
        {active ? <Button icon={IconStop} onClick={() => stop.mutateAsync()}>{t('setup.run.stop')}</Button>
          : spent ? <Button primary icon={IconPlay} onClick={() => resume.mutateAsync()}>{t('setup.run.resume', { extra })}</Button>
          : <Button primary icon={IconPlay} onClick={() => start.mutateAsync()}>{run.status === 'draft' ? t('setup.run.start') : run.status === 'needs_attention' ? t('setup.run.fix') : t('setup.run.again')}</Button>}
        <Button icon={IconTrash} aria-label={t('setup.run.deleteAria')} onClick={confirmDelete} />
      </PageHead>
      <div className="runmeta"><span className="lbl">{run.server_name ?? t('setup.noServer')}</span>{run.goal && <Collapsible long={run.goal.length > 220} label={t('setup.run.showGoal')} height="3.3em"><div className="goal"><b>{t('setup.run.goalLabel')}</b> {run.goal}</div></Collapsible>}</div>
      {run.summary && <section className={`runsummary ${run.status === 'needs_attention' || run.status === 'failed' ? 'bad' : run.status === 'done' ? 'ok' : ''}`} aria-label={t('setup.run.summary')}><h2>{run.status === 'needs_attention' ? <IconBad size={16} aria-hidden /> : <IconOk size={16} aria-hidden />}{t('setup.run.summary')}</h2><Collapsible long={run.summary.length > 700 || run.summary.split('\n').length > 14}><RichText text={run.summary} /></Collapsible></section>}
      {(active || run.status === 'needs_attention') && <div style={{ margin: '0 0 12px' }}><NotifyOptIn /></div>}
      {spent && <Hint><span>{t('setup.run.spentHint', { extra })}</span></Hint>}
      {warn && <Hint><span>{t('setup.run.warnHint', { turns: run.turns, max: run.max_turns, tokens: fmt(run.tokens), budget: fmt(run.token_budget) })} <Button icon={IconGauge} onClick={() => topUp.mutateAsync()}>{t('setup.run.addExtra', { extra })}</Button></span></Hint>}
      <NoteBox id={id} notes={d.notes ?? []} />
      <div className="cols wide-left">
        <div><h2><IconTerminal size={16} aria-hidden />{t('setup.run.agentFlow')}</h2><p className="lbl" style={{ marginBottom: 8 }}>{t('setup.run.newestTop')}</p><Timeline d={d} /></div>
        <Plan run={run} />
      </div>
    </>
  );
}

export function RunPage() {
  const id = String(useParams().id), query = useQuery(q.run(id));
  return <Async query={query}>{(d) => <Body id={id} d={d} />}</Async>;
}
