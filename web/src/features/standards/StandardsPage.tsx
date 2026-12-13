// Standar pemantauan GLOBAL: batas Minor, Major, dan Critical tiap pemeriksaan, berlaku untuk semua server. Isi awalnya bawaan aplikasi,
// bisa diubah di sini atau diusulkan AI dari data 7 hari. Server memakai standar ini langsung; tidak ada salinan per server.
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction } from '@/api/queries';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Fold } from '@/components/ui/Fold';
import { Hint, Note, PageHead } from '@/components/ui/Layout';
import { Modal, ModalTitle } from '@/components/ui/Modal';
import type { Level } from '@/api/types';
import { LABEL, LEVELS, MEANING } from '@/lib/levels';
import { LevelBadge } from '@/components/StatusBadges';
import { IconCheck, IconClose, IconInfo, IconReset, IconScale, IconSpark, IconTrash } from '@/components/icons';
import { del, get, post, put } from '@/lib/api';
import { Meter, fmtNum, type Stat } from './Meter';
import { t } from '@/i18n';

export interface Def { minor: number | null; warn: number | null; crit: number | null; confirm: number | null }
export interface Row { key: string; label?: string; name?: string; description?: string; typeLabel?: string; unit: string; dir: 'gt' | 'lt'; min?: number; max?: number; numeric: boolean; minor: number | null; warn: number | null; crit: number | null; confirm: number | null; default: Def; custom: boolean; stats: (Stat & { servers?: number }) | null; servers: number }
export interface EventRow { key: string; label: string; description: string; level: Level; default: Level; custom: boolean }
export interface Standards { base: Row[]; agent?: Row[]; events?: EventRow[]; packs: Array<{ id: string; label: string; category?: 'umum' | 'aplikasi'; custom?: boolean; unit?: string | null; checks: Row[] }> }
export interface Proposal { key: string; name: string; unit: string; current: { minor: number | null; warn: number | null; crit: number | null }; minor: number | null; warn: number | null; crit: number | null; why: string; problem: string }

const str = (n: number | null): string => (n === null ? '' : String(n));
const triple = (v: { minor: number | null; warn: number | null; crit: number | null }): string => [v.minor, v.warn, v.crit].map((x) => (x === null ? '-' : fmtNum(x))).join(' / ');
const num = (s: string): number | null => (s.trim() === '' ? null : Number(s));
const dirText = (d: 'gt' | 'lt') => (d === 'gt' ? t('standards.dir.gt') : t('standards.dir.lt'));

/** Pesan masalah untuk batas Major (warn) dan Critical (crit), dengan Minor opsional; null bila boleh disimpan. Aturannya sama dengan di server. */
export function limitProblem(dir: 'gt' | 'lt', warn: string, crit: string, opt: { min?: number; max?: number; requireWarn?: boolean; minor?: string } = {}): string | null {
  const m = num(opt.minor ?? ''), w = num(warn), c = num(crit);
  if ([m, w, c].some((v) => v !== null && !Number.isFinite(v))) return t('standards.prob.number');
  if (opt.requireWarn && w === null) return t('standards.prob.majorRequired');
  for (const v of [m, w, c]) if (v !== null && ((opt.min !== undefined && v < opt.min) || (opt.max !== undefined && v > opt.max))) return t('standards.prob.range', { min: opt.min ?? '', max: opt.max ?? '' });
  const steps = ([['Minor', m], ['Major', w], ['Critical', c]] as Array<[string, number | null]>).filter((x) => x[1] !== null) as Array<[string, number]>;
  for (let i = 1; i < steps.length; i++) {
    const [pn, pv] = steps[i - 1]!, [cn, cv] = steps[i]!;
    if (dir === 'lt' ? cv > pv : cv < pv) return dir === 'lt' ? t('standards.prob.lt', { cn, pn }) : t('standards.prob.gt', { cn, pn });
  }
  return null;
}

function StdCard({ r, isBase, meter = true }: { r: Row; isBase: boolean; meter?: boolean }) {
  const [minor, setMinor] = useState(str(r.minor)), [warn, setWarn] = useState(str(r.warn)), [crit, setCrit] = useState(str(r.crit)), [conf, setConf] = useState(String(r.confirm ?? 2));
  const title = r.label ?? r.name ?? r.key, problem = limitProblem(r.dir, warn, crit, { min: r.min, max: r.max, requireWarn: isBase, minor });
  const confBad = !isBase && !(Number(conf) >= 1 && Number(conf) <= 10), dirty = minor !== str(r.minor) || warn !== str(r.warn) || crit !== str(r.crit) || (!isBase && conf !== String(r.confirm ?? 2));
  const save = useAction(() => put('/api/standards', { key: r.key, minor: num(minor), warn: num(warn), crit: num(crit), confirm: isBase ? null : Number(conf) }), { success: t('standards.saved'), invalidate: [['standards']] });
  const reset = useAction(() => put('/api/standards', { key: r.key, reset: true }), { success: t('standards.resetDone'), invalidate: [['standards']] });
  return (
    <section className="panel limit-card" aria-label={title}>
      <h3>{title} {r.custom ? <Badge tone="acc">{t('standards.changed')}</Badge> : <Badge tone="mute">{t('standards.default')}</Badge>}</h3>
      <p className="lbl">{r.description ?? r.typeLabel}{r.servers > 0 ? t('standards.usedOn', { n: r.servers }) : ''}</p>
      {meter && <Meter dir={r.dir} minor={num(minor)} warn={num(warn)} crit={num(crit)} stat={r.stats} value={null} unit={r.unit} />}
      <div className="row">
        <Field label={t('standards.limit.minor', { dir: r.dir === 'gt' ? t('standards.above') : t('standards.below'), unit: r.unit })}><input type="number" step="any" aria-label={t('standards.limit.minorAria')} value={minor} placeholder={t('standards.limit.noMinor')} onChange={(e) => setMinor(e.target.value)} /></Field>
        <Field label={t('standards.limit.major', { dir: r.dir === 'gt' ? t('standards.above') : t('standards.below'), unit: r.unit })}><input type="number" step="any" aria-label={t('standards.limit.majorAria')} value={warn} onChange={(e) => setWarn(e.target.value)} /></Field>
        <Field label={t('standards.limit.critical', { dir: r.dir === 'gt' ? t('standards.above') : t('standards.below'), unit: r.unit })}><input type="number" step="any" aria-label={t('standards.limit.criticalAria')} value={crit} placeholder={t('standards.limit.noCritical')} onChange={(e) => setCrit(e.target.value)} /></Field>
        {!isBase && <Field label={t('standards.confirm.label')}><input type="number" min={1} max={10} aria-label={t('standards.confirm.aria')} value={conf} onChange={(e) => setConf(e.target.value)} /></Field>}
      </div>
      <p className="lbl">{dirText(r.dir)}</p>
      {problem && <p className="err" role="alert">{problem}</p>}
      <div className="row">
        <Button primary icon={IconCheck} disabled={!dirty || !!problem || confBad} onClick={() => save.mutateAsync()}>{t('standards.save')}</Button>
        {r.custom && <Button icon={IconReset} onClick={() => reset.mutateAsync()}>{t('standards.restore', { vals: `${r.default.minor !== null ? `${fmtNum(r.default.minor)} / ` : ''}${fmtNum(r.default.warn ?? 0)}${r.default.crit !== null ? ` / ${fmtNum(r.default.crit)}` : ''}` })}</Button>}
      </div>
    </section>
  );
}

/** Tingkat tiap jenis kejadian dari agen. Berbeda dari batas angka: kejadian seperti akun baru atau kunci berubah punya tingkat tetap menurut jenisnya. */
function EventLevels({ events }: { events: EventRow[] }) {
  const set = useAction((b: { key: string; level?: Level; reset?: boolean }) => put('/api/standards/event', b), { success: t('standards.ev.saved'), invalidate: [['standards']] });
  return (
    <section aria-label={t('standards.ev.aria')}>
      <h2 className="mt">{t('standards.ev.title')}</h2>
      <p className="lbl">{t('standards.ev.note', { meaning: LEVELS.map((l) => `${LABEL[l]} = ${MEANING[l]}`).join('; ') })}</p>
      <ul className="events">
        {events.map((e) => (
          <li key={e.key} className="panel" style={{ marginBottom: 8 }}>
            <div className="row">
              <div className="grow"><b>{e.label}</b> <LevelBadge level={e.level} />{e.custom && <> <Badge tone="acc">{t('standards.changed')}</Badge></>}<div className="lbl">{e.description}</div></div>
              <select aria-label={t('standards.ev.levelAria', { label: e.label })} value={e.level} onChange={(ev) => set.mutate({ key: e.key, level: ev.target.value as Level })}>{LEVELS.map((l) => <option key={l} value={l}>{LABEL[l]}</option>)}</select>
              {e.custom && <Button icon={IconReset} onClick={() => set.mutate({ key: e.key, reset: true })}>{t('standards.ev.restore', { label: LABEL[e.default] })}</Button>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Usulan AI: ditinjau dulu, baru yang dicentang disimpan. Tidak ada yang tersimpan otomatis. */
function AiDialog({ onClose }: { onClose: () => void }) {
  const [res, setRes] = useState<{ proposals: Proposal[]; model: string; withData: number; total: number } | null>(null), [picked, setPicked] = useState<Set<string>>(new Set());
  const ask = useAction(() => post<{ proposals: Proposal[]; model: string; withData: number; total: number }>('/api/standards/suggest', {}), { onSuccess: (r) => { setRes(r); setPicked(new Set(r.proposals.filter((p) => !p.problem).map((p) => p.key))); } });
  const apply = useAction(async () => { for (const p of res!.proposals.filter((x) => picked.has(x.key))) await put('/api/standards', { key: p.key, minor: p.minor, warn: p.warn, crit: p.crit }); }, { success: t('standards.ai.applied'), invalidate: [['standards']], onSuccess: onClose });
  const toggle = (k: string) => setPicked((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  return (
    <div className="form">
      <ModalTitle><IconSpark size={16} aria-hidden />{t('standards.ai.title')}</ModalTitle>
      <p className="lbl">{t('standards.ai.note')}</p>
      {!res && <div className="row actions"><Button primary icon={IconSpark} onClick={() => ask.mutateAsync()}>{t('standards.ai.ask')}</Button><Button icon={IconClose} onClick={onClose}>{t('standards.cancel')}</Button></div>}
      {res && (
        <>
          <p className="lbl">{t('standards.ai.by', { model: res.model, withData: res.withData, total: res.total })}</p>
          {res.proposals.length === 0 && <Note>{t('standards.ai.none')}</Note>}
          <ul className="plain" style={{ maxHeight: 360, overflow: 'auto' }}>
            {res.proposals.map((p) => (
              <li key={p.key} style={{ padding: '6px 0' }}>
                <label className="checkline"><input type="checkbox" aria-label={t('standards.ai.applyAria', { name: p.name })} disabled={!!p.problem} checked={picked.has(p.key)} onChange={() => toggle(p.key)} />
                  <span><b>{p.name}</b> {t('standards.ai.triple', { from: triple(p.current) })} <b>{triple(p)}</b> {p.unit}</span></label>
                <div className="lbl">{p.problem ? <span className="err">{p.problem}</span> : p.why}</div>
              </li>
            ))}
          </ul>
          <div className="row actions"><Button primary icon={IconCheck} disabled={!picked.size} onClick={() => apply.mutateAsync()}>{t('standards.ai.apply', { n: picked.size || '' })}</Button><Button icon={IconClose} onClick={onClose}>{t('standards.close')}</Button></div>
        </>
      )}
    </div>
  );
}

/** Menghapus layanan buatan sendiri dari Standar. Pemeriksaan yang sudah terpasang di server tetap jalan dengan nilainya sendiri. */
function RemoveService({ id, label }: { id: string; label: string }) {
  const { confirm } = useDialogs();
  const remove = useAction(async () => { if (await confirm(t('standards.rm.confirm', { label }), t('standards.delete'))) await del(`/api/standards/packs/${id}`); }, { invalidate: [['standards']] });
  return <Button icon={IconTrash} aria-label={t('standards.rm.aria', { label })} onClick={() => remove.mutateAsync()} />;
}

export function StandardsPage() {
  const data = useQuery({ queryKey: ['standards'], queryFn: () => get<Standards>('/api/standards'), refetchInterval: 60_000 }), [ai, setAi] = useState(false);
  return (
    <>
      <PageHead title={t('standards.title')} icon={IconScale}><Button icon={IconSpark} onClick={() => setAi(true)}>{t('standards.withAi')}</Button></PageHead>
      <Fold title={t('standards.fold.title')} hint={t('standards.fold.hint')}>
        <Note>{t('standards.fold.note1')}<b>{t('standards.fold.note2')}</b>{t('standards.fold.note3')}</Note>
        <Hint icon={IconInfo}><span>{t('standards.hint1a')}<b>{t('standards.hint1b')}</b>{t('standards.hint1c')}<b>{t('standards.hint1d')}</b>{t('standards.hint1e')}<b>{t('standards.hint1f')}</b>{t('standards.hint1g')}</span></Hint>
        <Hint icon={IconInfo}><span>{t('standards.hint2a')}<b>{t('standards.hint2b')}</b>{t('standards.hint2c')}<Link to="/server">{t('standards.hint2d')}</Link>{t('standards.hint2e')}</span></Hint>
      </Fold>
      <Async query={data}>{(d) => (
        <>
          <h2>{t('standards.base.title')}</h2>
          <div className="limit-grid">{d.base.map((r) => <StdCard key={`${r.key}-${r.minor}-${r.warn}-${r.crit}`} r={r} isBase />)}</div>
          {d.agent && d.agent.length > 0 && (
            <>
              <h2 className="mt">{t('standards.agent.title')}</h2>
              <p className="lbl">{t('standards.agent.note')}</p>
              <div className="limit-grid">{d.agent.map((r) => <StdCard key={`${r.key}-${r.minor}-${r.warn}-${r.crit}`} r={r} isBase meter={false} />)}</div>
            </>
          )}
          {d.events && d.events.length > 0 && <EventLevels events={d.events} />}
          {([['umum', t('standards.cat.umum'), t('standards.cat.umum.about')], ['aplikasi', t('standards.cat.aplikasi'), t('standards.cat.aplikasi.about')]] as const).map(([cat, title, about]) => {
            const packs = d.packs.filter((g) => (g.category ?? 'umum') === cat); if (!packs.length) return null;
            return <section key={cat} aria-label={title}><h2 className="mt">{title}</h2><p className="lbl">{about}</p>{packs.map((g) => {
            const numeric = g.checks.filter((c) => c.numeric), onoff = g.checks.filter((c) => !c.numeric);
            return (
              <details key={g.id} className="group">
                <summary><b>{g.label}</b>{g.custom && <> <Badge tone="acc">{t('standards.custom')}</Badge> <RemoveService id={g.id} label={g.label} /></>}<span className="lbl">{t('standards.group.counts', { n: numeric.length })}{onoff.length ? t('standards.group.onoff', { n: onoff.length }) : ''}</span></summary>
                {numeric.length > 0 ? <div className="limit-grid">{numeric.map((c) => <StdCard key={`${c.key}-${c.warn}-${c.crit}-${c.confirm}`} r={c} isBase={false} />)}</div> : <p className="lbl" style={{ margin: '8px 0' }}>{t('standards.group.onoffOnly')}</p>}
              </details>
            );
          })}</section>;
          })}
        </>
      )}</Async>
      <Modal open={ai} onClose={() => setAi(false)}><AiDialog onClose={() => setAi(false)} /></Modal>
    </>
  );
}
