// Layanan tanpa SSH: aplikasi membuka URL secara berkala (hidup/mati, kecepatan, sertifikat HTTPS) atau menanyakan API penyedia (Vercel).
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useAction } from '@/api/queries';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { Async } from '@/components/ui/Async';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { DataGrid, type Column } from '@/components/ui/DataGrid';
import { Empty } from '@/components/ui/Layout';
import { Menu } from '@/components/ui/Menu';
import { Modal, ModalTitle } from '@/components/ui/Modal';
import { IconClose, IconPause, IconPlay, IconPlus, IconRefresh, IconSearch, IconTrash } from '@/components/icons';
import { del, patch, post } from '@/lib/api';
import { ago } from '@/lib/format';
import { t } from '@/i18n';
import { webQ } from './queries';
import type { NewWebCheck, VercelForm, WebCheck, WebKind, WebStatus } from './types';

export const STATUS: Record<WebStatus, [Tone, string]> = { belum: ['mute', t('webchecks.status.belum')], sehat: ['ok', t('webchecks.status.sehat')], minor: ['acc', t('webchecks.status.minor')], major: ['warn', t('webchecks.status.major')], critical: ['bad', t('webchecks.status.critical')] };
const KINDS: Record<WebKind, string> = { http: t('webchecks.kind.http'), vercel: t('webchecks.kind.vercel') };
const MIN_INTERVAL: Record<WebKind, number> = { http: 30, vercel: 300 };
const URL_OK = /^https?:\/\/\S+$/;

/** Sisa hari sertifikat; null bila tidak diketahui (http biasa). */
export const certDays = (c: Pick<WebCheck, 'cert_expires'>, now = Date.now()): number | null => (c.cert_expires ? Math.floor((c.cert_expires - now) / 864e5) : null);

/** Aksi satu layanan: Periksa (ikon) dan menu titik tiga untuk Jeda/Lanjutkan dan Hapus. */
function RowActions({ c }: { c: WebCheck }) {
  const { confirm } = useDialogs(), invalidate = [['webchecks']];
  const run = useAction(() => post(`/api/webchecks/${c.id}/run`), { invalidate });
  const toggle = useAction(() => patch(`/api/webchecks/${c.id}`, { enabled: !c.enabled }), { invalidate });
  const remove = useAction(() => del(`/api/webchecks/${c.id}`), { invalidate });
  return (
    <div className="acts">
      <button type="button" className="icon-btn" aria-label={t('webchecks.act.checkLabel', { name: c.name })} title={t('webchecks.act.checkNow')} disabled={run.isPending} onClick={() => run.mutateAsync()}><IconRefresh size={15} className={run.isPending ? 'spin' : ''} aria-hidden /></button>
      <Menu label={t('webchecks.act.more', { name: c.name })} items={[
        { label: c.enabled ? t('webchecks.act.pause') : t('webchecks.act.resume'), icon: c.enabled ? IconPause : IconPlay, onSelect: () => toggle.mutateAsync() },
        { label: t('webchecks.act.delete'), icon: IconTrash, danger: true, onSelect: async () => { if (await confirm(t('webchecks.act.confirmDel', { name: c.name }), t('webchecks.act.delete'))) await remove.mutateAsync(); } }
      ]} />
    </div>
  );
}

/** Status yang tampil: layanan yang dijeda dianggap "dijeda" apa pun hasil terakhirnya. */
export const shownStatus = (c: Pick<WebCheck, 'enabled' | 'last_status'>): WebStatus | 'dijeda' => (c.enabled ? c.last_status : 'dijeda');
const STATUS_RANK: Record<string, number> = { critical: 0, major: 1, minor: 2, belum: 3, sehat: 4, dijeda: 5 };
const STATUS_OPTIONS: Array<[string, string]> = [['', t('webchecks.status.all')], ['critical', t('webchecks.status.critical')], ['major', t('webchecks.status.major')], ['minor', t('webchecks.status.minor')], ['sehat', t('webchecks.status.sehat')], ['belum', t('webchecks.status.belum')], ['dijeda', t('webchecks.status.dijeda')]];

const columns: Array<Column<WebCheck>> = [
  { id: 'name', header: t('webchecks.col.service'), sort: (c) => c.name, cell: (c) => <><b>{c.name}</b><div className="lbl mono">{c.kind === 'vercel' ? t('webchecks.vercelPrefix', { name: c.url.replace(/^vercel:/, '') }) : c.url}</div></> },
  { id: 'status', header: t('webchecks.col.status'), sort: (c) => STATUS_RANK[shownStatus(c)] ?? 3, cell: (c) => {
    const st = shownStatus(c), [tone, label] = st === 'dijeda' ? (['mute', t('webchecks.status.dijeda')] as [Tone, string]) : STATUS[st];
    return <><Badge tone={tone}>{label}</Badge><div className="lbl">{c.last_run ? `${c.last_title}${c.last_detail && c.last_status !== 'sehat' ? ` (${c.last_detail})` : ''}${t('webchecks.checkedAgo', { ago: ago(c.last_run) })}` : t('webchecks.waiting')}</div></>;
  } },
  { id: 'uptime', header: t('webchecks.col.uptime'), sort: (c) => c.uptime24h, cell: (c) => (c.uptime24h === null ? <span className="lbl">-</span> : (
    <><b className="mono">{c.uptime24h}%</b><div className="lbl">{c.kind === 'vercel' ? '' : t('webchecks.avg', { ms: c.avgMs24h ?? '-' })}{t('webchecks.samples', { n: c.samples24h })}</div></>
  )) },
  { id: 'cert', header: t('webchecks.col.cert'), sort: (c) => certDays(c), cell: (c) => { const d = certDays(c); return d === null ? <span className="lbl">-</span> : <Badge tone={d < 0 ? 'bad' : d < 14 ? 'warn' : 'ok'}>{d < 0 ? t('webchecks.cert.expired') : t('webchecks.cert.daysLeft', { n: d })}</Badge>; } },
  { id: 'act', header: t('webchecks.col.actions'), className: 'act-col', cell: (c) => <RowActions c={c} /> }
];

const INITIAL: NewWebCheck = { name: '', url: '', interval_s: 60, slow_ms: 2000, confirm: 2 };
const INITIAL_VERCEL: VercelForm = { token: '', project: '', teamId: '' };

function NewForm({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState<NewWebCheck>(INITIAL), [kind, setKind] = useState<WebKind>('http'), [v, setV] = useState<VercelForm>(INITIAL_VERCEL);
  const payload = () => (kind === 'vercel'
    ? { kind, name: f.name.trim(), interval_s: Math.max(f.interval_s, MIN_INTERVAL.vercel), confirm: f.confirm, vercel: { token: v.token.trim(), project: v.project.trim(), ...(v.teamId.trim() ? { teamId: v.teamId.trim() } : {}) } }
    : { kind, ...f, name: f.name.trim(), url: f.url.trim() });
  const add = useAction(() => post('/api/webchecks', payload()), { success: t('webchecks.form.added'), invalidate: [['webchecks']], onSuccess: () => { setF(INITIAL); setV(INITIAL_VERCEL); onDone(); } });
  const num = (k: keyof NewWebCheck) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Number(e.target.value) });
  const ready = f.name.trim() !== '' && (kind === 'vercel' ? v.token.trim().length >= 10 && v.project.trim() !== '' : URL_OK.test(f.url.trim()));
  const pickKind = (k: WebKind) => { setKind(k); setF({ ...f, interval_s: k === 'vercel' ? MIN_INTERVAL.vercel : INITIAL.interval_s }); };
  return (
    <div className="form">
      <ModalTitle>{t('webchecks.form.title')}</ModalTitle>
      <Field label={t('webchecks.form.name')}><input placeholder={t('webchecks.form.namePh')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label={t('webchecks.form.kind')}><select aria-label={t('webchecks.form.kindAria')} value={kind} onChange={(e) => pickKind(e.target.value as WebKind)}>{Object.entries(KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      {kind === 'http' ? (
        <Field label={t('webchecks.form.url')}><input className="mono" placeholder="https://tokoku.com" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} /></Field>
      ) : (
        <>
          <Field label={t('webchecks.form.project')}><input className="mono" placeholder="tokoku" value={v.project} onChange={(e) => setV({ ...v, project: e.target.value })} /></Field>
          <Field label={t('webchecks.form.token')}><input type="password" autoComplete="off" value={v.token} onChange={(e) => setV({ ...v, token: e.target.value })} /></Field>
          <Field label={t('webchecks.form.team')}><input className="mono" placeholder="team_..." value={v.teamId} onChange={(e) => setV({ ...v, teamId: e.target.value })} /></Field>
          <p className="lbl">{t('webchecks.form.tokenNote')}</p>
        </>
      )}
      <div className="row">
        <Field label={t('webchecks.form.interval')}><input type="number" min={MIN_INTERVAL[kind]} max={3600} value={f.interval_s} onChange={num('interval_s')} /></Field>
        {kind === 'http' && <Field label={t('webchecks.form.slow')}><input type="number" min={100} value={f.slow_ms} onChange={num('slow_ms')} /></Field>}
        <Field label={t('webchecks.form.confirm')}><input type="number" min={1} max={10} value={f.confirm} onChange={num('confirm')} /></Field>
      </div>
      <p className="lbl">{t('webchecks.form.confirmNote')}</p>
      <div className="row actions"><Button primary icon={IconPlus} disabled={!ready} onClick={() => add.mutateAsync()}>{t('webchecks.form.add')}</Button><Button icon={IconClose} onClick={onDone}>{t('webchecks.form.cancel')}</Button></div>
    </div>
  );
}

export function WebChecksPage() {
  const query = useQuery(webQ.list()), [adding, setAdding] = useState(false), [search, setSearch] = useState(''), [status, setStatus] = useState(''), [kind, setKind] = useState('');
  const needle = search.trim().toLowerCase(), filtered = !!(needle || status || kind);
  const match = (c: WebCheck) => (!needle || `${c.name} ${c.url}`.toLowerCase().includes(needle)) && (!status || shownStatus(c) === status) && (!kind || c.kind === kind);
  const total = query.data?.length ?? 0, shown = query.data?.filter(match).length ?? 0;
  return (
    <>
      <div className="datacard">
        <div className="databar">
          <h1>{t('webchecks.title')}{query.data && <span className="count">{filtered ? `${shown}/${total}` : total}</span>}</h1>
          <label className="searchbox"><IconSearch size={14} aria-hidden /><input type="search" aria-label={t('webchecks.search.aria')} placeholder={t('webchecks.search.ph')} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
          <select aria-label={t('webchecks.filter.status')} className={status ? 'on' : ''} value={status} onChange={(e) => setStatus(e.target.value)}>{STATUS_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
          <select aria-label={t('webchecks.filter.kind')} className={kind ? 'on' : ''} value={kind} onChange={(e) => setKind(e.target.value)}><option value="">{t('webchecks.filter.allKinds')}</option><option value="http">{t('webchecks.filter.http')}</option><option value="vercel">{t('webchecks.filter.vercel')}</option></select>
          {filtered && <Button icon={IconClose} onClick={() => { setSearch(''); setStatus(''); setKind(''); }}>{t('webchecks.filter.reset')}</Button>}
          <div className="grow" />
          <Button primary icon={IconPlus} onClick={() => setAdding(true)}>{t('webchecks.addBtn')}</Button>
        </div>
        <Async query={query}>{(list) => list.length ? (
          <DataGrid label={t('webchecks.grid.label')} rows={list.filter(match)} columns={columns} rowKey={(c) => c.id} storageKey="aiops.webchecks.size" defaultSort={{ id: 'status', dir: 'asc' }}
            resetKey={`${needle}|${status}|${kind}`} empty={t('webchecks.grid.empty')} />
        ) : <Empty>{t('webchecks.empty')}</Empty>}</Async>
      </div>
      <p className="lbl" style={{ marginTop: 14 }}>{t('webchecks.footer')}</p>
      <Modal open={adding} onClose={() => setAdding(false)}><NewForm onDone={() => setAdding(false)} /></Modal>
    </>
  );
}
