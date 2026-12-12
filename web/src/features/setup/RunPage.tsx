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

const STEP_ICON: Record<PlanStepStatus, [IconType, string]> = { pending: [IconTimer, 'pending'], running: [IconRefresh, 'running'], done: [IconOk, 'done'], failed: [IconBad, 'failed'], skipped: [IconClose, 'skipped'] };
const CLASS_BADGE: Record<string, [Tone, IconType, string]> = { read: ['mute', IconEye, 'baca'], change: ['warn', IconWrench, 'ubah'] };
const CMD_STATUS = (c: RunCommand): [Tone, string] => ({
  done: ['ok', 'selesai'], failed: ['bad', `gagal (exit ${c.exit_code})`], running: ['acc', 'berjalan'], rejected: ['mute', 'ditolak'], blocked: ['bad', 'diblokir'], approved: ['acc', 'disetujui']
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
      <h2><IconList size={16} aria-hidden />Rencana</h2>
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
      ) : <div className="lbl">Tanpa rencana tertulis; agen menyusun sendiri dari tujuan.</div>}
      <h2 className="mt"><IconGauge size={16} aria-hidden />Anggaran</h2>
      <div className="lbl">Giliran {run.turns} dari {run.max_turns} | token {fmt(run.tokens)} dari {fmt(run.token_budget)}</div>
    </div>
  );
}

function CommandCard({ c }: { c: RunCommand }) {
  const [cTone, CIcon, cLabel] = CLASS_BADGE[c.class] ?? ['bad', IconBan, 'diblokir'] as [Tone, IconType, string];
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
        {(c.stdout || c.stderr) && <details><summary>Keluaran{c.exit_code != null ? ` (exit ${c.exit_code})` : ''}</summary><pre className="out">{(c.stdout || '') + (c.stderr ? `\n[stderr]\n${c.stderr}` : '')}</pre></details>}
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
  const items = turns(d).map((t) => (
    <div className="turn" key={t.key}>
      {t.thought && <div className="thought">{t.thought.done ? `Selesai: ${t.thought.summary}` : t.thought.thought}</div>}
      {t.command && (t.command.status === 'pending_approval' ? <ApprovalCard command={t.command} /> : <CommandCard c={t.command} />)}
    </div>
  ));
  if (!items.length) return <Empty>{d.run.status === 'draft' ? 'Belum dimulai. Tekan Mulai; agen akan membaca kondisi server dulu.' : 'Menunggu balasan model...'}</Empty>;
  return <div className="tl">{items}</div>;
}

/** Arahan ke agen di tengah proses (mis. "pakai MySQL, bukan MariaDB"). Dibaca agen di giliran berikutnya dan lebih utama daripada rencana awal. */
function NoteBox({ id, notes }: { id: string; notes: Array<{ ts: number; text: string }> }) {
  const [text, setText] = useState('');
  const send = useAction(() => post(`/api/runs/${id}/note`, { text: text.trim() }), { success: 'Arahan dikirim; dibaca agen di giliran berikutnya', invalidate: [['runs']], onSuccess: () => setText('') });
  return (
    <section className="panel" aria-label="Arahan untuk agen" style={{ margin: '0 0 14px' }}>
      <div className="row" style={{ marginBottom: 6 }}><b>Arahan untuk agen</b><span className="lbl">Mengoreksi atau menambah petunjuk tanpa memulai proses baru. Berlaku di giliran berikutnya.</span></div>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <textarea aria-label="Arahan" maxLength={1000} style={{ flex: '1 1 320px', minHeight: 54 }} placeholder="Contoh: Pakai MySQL (mysql-server), buang MariaDB yang sudah terpasang, lalu ulangi pembuatan database." value={text} onChange={(e) => setText(e.target.value)} />
        <Button primary icon={IconSend} disabled={!text.trim() || send.isPending} onClick={() => send.mutateAsync()}>Kirim arahan</Button>
      </div>
      {notes.length > 0 && <ul className="lbl" style={{ margin: '8px 0 0', paddingLeft: 18 }} aria-label="Arahan terkirim">{notes.map((n) => <li key={`${n.ts}-${n.text}`}>{n.text}</li>)}</ul>}
    </section>
  );
}

function Body({ id, d }: { id: string; d: RunDetail }) {
  const { confirm } = useDialogs(), navigate = useNavigate(), run = d.run;
  const active = run.status === 'running' || run.status === 'waiting_approval';
  const invalidate = [['runs'], ['overview']];
  const start = useAction(() => post(`/api/runs/${id}/start`), { success: 'Agen dimulai', invalidate });
  const topUp = useAction(() => post(`/api/runs/${id}/budget`, TOP_UP), { success: 'Anggaran ditambah', invalidate });
  const resume = useAction(async () => { await post(`/api/runs/${id}/budget`, TOP_UP); await post(`/api/runs/${id}/start`); }, { success: 'Agen dilanjutkan', invalidate });
  const spent = outOfBudget(run), warn = active && nearLimit(run);
  const extra = `${TOP_UP.addTurns} giliran dan ${fmt(TOP_UP.addTokens)} token`;
  const stop = useAction(() => post(`/api/runs/${id}/stop`), { invalidate });
  const remove = useAction(() => del(`/api/runs/${id}`), { invalidate, onSuccess: () => navigate('/setup') });
  const confirmDelete = async () => { if (await confirm('Hapus proses ini beserta seluruh riwayat perintahnya?', 'Hapus')) await remove.mutateAsync(); };
  return (
    <>
      <PageHead title={run.name} icon={IconWrench}>
        <RunStatusBadge status={run.status} />
        {active ? <Button icon={IconStop} onClick={() => stop.mutateAsync()}>Hentikan</Button>
          : spent ? <Button primary icon={IconPlay} onClick={() => resume.mutateAsync()}>Lanjutkan (+{extra})</Button>
          : <Button primary icon={IconPlay} onClick={() => start.mutateAsync()}>{run.status === 'draft' ? 'Mulai' : run.status === 'needs_attention' ? 'Lanjutkan, agen memperbaiki' : 'Jalankan lagi'}</Button>}
        <Button icon={IconTrash} aria-label="Hapus proses" onClick={confirmDelete} />
      </PageHead>
      <div className="runmeta"><span className="lbl">{run.server_name ?? 'tanpa server'}</span>{run.goal && <Collapsible long={run.goal.length > 220} label="Tampilkan tujuan lengkap" height="3.3em"><div className="goal"><b>Tujuan:</b> {run.goal}</div></Collapsible>}</div>
      {run.summary && <section className={`runsummary ${run.status === 'needs_attention' || run.status === 'failed' ? 'bad' : run.status === 'done' ? 'ok' : ''}`} aria-label="Ringkasan"><h2>{run.status === 'needs_attention' ? <IconBad size={16} aria-hidden /> : <IconOk size={16} aria-hidden />}Ringkasan</h2><Collapsible long={run.summary.length > 700 || run.summary.split('\n').length > 14}><RichText text={run.summary} /></Collapsible></section>}
      {(active || run.status === 'needs_attention') && <div style={{ margin: '0 0 12px' }}><NotifyOptIn /></div>}
      {spent && <Hint><span>Agen berhenti karena anggaran habis, bukan karena gagal. Langkah yang sudah selesai dan riwayat percakapan tetap tersimpan; Lanjutkan menambah {extra} dan agen meneruskan dari titik berhenti. Periksa dulu daftar langkah di kanan agar tahu apa yang sudah terpasang.</span></Hint>}
      {warn && <Hint><span>Anggaran hampir habis (giliran {run.turns} dari {run.max_turns}, token {fmt(run.tokens)} dari {fmt(run.token_budget)}). Bila habis di tengah langkah, server bisa setengah terpasang. <Button icon={IconGauge} onClick={() => topUp.mutateAsync()}>Tambah {extra}</Button></span></Hint>}
      <NoteBox id={id} notes={d.notes ?? []} />
      <div className="cols wide-left">
        <div><h2><IconTerminal size={16} aria-hidden />Jalannya agen</h2><p className="lbl" style={{ marginBottom: 8 }}>Terbaru di atas. Perintah yang menunggu persetujuan selalu muncul paling atas.</p><Timeline d={d} /></div>
        <Plan run={run} />
      </div>
    </>
  );
}

export function RunPage() {
  const id = String(useParams().id), query = useQuery(q.run(id));
  return <Async query={query}>{(d) => <Body id={id} d={d} />}</Async>;
}
