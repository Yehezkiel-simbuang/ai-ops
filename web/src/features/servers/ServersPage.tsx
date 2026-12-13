import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { q, useAction } from '@/api/queries';
import type { ConnectionTest, ExecVia, Server, ServerInput } from '@/api/types';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { ServerStatusBadge } from '@/components/StatusBadges';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Menu } from '@/components/ui/Menu';
import { Field, useForm } from '@/components/ui/Field';
import { AgentFleet } from '@/features/agent/AgentFleet';
import { DataGrid, type Column } from '@/components/ui/DataGrid';
import { Empty, Hint, Tabs } from '@/components/ui/Layout';
import { VaultTab } from '@/features/inventory/VaultTab';
import { Modal, ModalTitle } from '@/components/ui/Modal';
import { IconBolt, IconBook, IconCheck, IconClose, IconCpu, IconFolder, IconKey, IconPlus, IconRefresh, IconSearch, IconTrash, IconWrench } from '@/components/icons';
import { del, post, put } from '@/lib/api';
import { ago } from '@/lib/format';
import { locale, t } from '@/i18n';
import { toast } from '@/lib/toast';
import { installCommand, installHelp } from './pubkey';

const EMPTY = {
  name: '', host: '', port: 22, username: '', key_path: '', ssh_key: '', ssh_password: '', services: '', notes: '', use_sudo: false, playground: false, exec_via: 'auto' as ExecVia
};
const EXEC_OPTIONS: Array<[ExecVia, string]> = [['auto', t('servers.exec.auto')], ['ssh', t('servers.exec.ssh')], ['agent', t('servers.exec.agent')]];

const fromServer = (s: Server) => ({ ...EMPTY, name: s.name, host: s.host, port: s.port, username: s.username, key_path: s.key_path, services: s.services, notes: s.notes, use_sudo: s.use_sudo, playground: s.playground, exec_via: s.exec_via });

function ServerForm({ editing, onDone }: { editing: Server | null; onDone: () => void }) {
  const { values, bind, bindCheck, reset, set } = useForm(editing ? fromServer(editing) : EMPTY);
  const { showText, confirm } = useDialogs(), fileRef = useRef<HTMLInputElement>(null), [generate, setGenerate] = useState(false);
  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    const text = (await file.text()).replace(/\r\n/g, '\n').trim();
    if (file.size > 16_000 || !/^-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text)) { toast(t('servers.form.notKey'), true); return; }
    set('ssh_key', text); setGenerate(false); toast(t('servers.form.keyRead'));
  };
  const save = useAction(
    async () => {
      const body = { ...values, port: Number(values.port), ssh_key: generate ? undefined : String(values.ssh_key).trim() || undefined, ssh_password: String(values.ssh_password) || undefined, ...(generate ? { generate_key: true } : {}) } as unknown as ServerInput;
      return editing ? put(`/api/servers/${editing.id}`, body) : post('/api/servers', body);
    },
    {
      success: t('servers.form.saved'), invalidate: [['servers'], ['overview']],
      onSuccess: (saved) => { reset(EMPTY); setGenerate(false); onDone(); const pub = (saved as { ssh_pub?: string } | undefined)?.ssh_pub; if (pub) showText(t('servers.form.pubTitle'), installHelp(String(values.username)), installCommand(pub, String(values.username))); }
    }
  );
  const readyToSave = String(values.name).trim() !== '' && String(values.host).trim() !== '' && String(values.username).trim() !== '';
  const hasKey = generate || String(values.ssh_key).trim() !== '' || String(values.key_path).trim() !== '' || String(values.ssh_password) !== '' || !!editing?.has_ssh_key || !!editing?.has_ssh_password;   // butuh kunci SSH atau password
  const keyPlaceholder = editing?.has_ssh_key ? t('servers.form.keyStored') : '-----BEGIN OPENSSH PRIVATE KEY-----';
  return (
    <form className="form" autoComplete="off" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <ModalTitle><IconPlus size={16} aria-hidden />{editing ? t('servers.form.edit', { name: editing.name }) : t('servers.form.add')}</ModalTitle>
      <div className="cols tight">
        <Field label={t('servers.form.name')}><input required maxLength={60} placeholder="srv-database" {...bind('name')} /></Field>
        <Field label={t('servers.form.host')}><input required className="mono" placeholder="10.0.0.5" {...bind('host')} /></Field>
      </div>
      <div className="cols tight">
        <Field label={t('servers.form.user')}><input required className="mono" placeholder="ops" {...bind('username')} /></Field>
        <Field label={t('servers.form.port')}><input type="number" min={1} max={65535} {...bind('port')} /></Field>
      </div>
      <Hint icon={IconBook}><span>{t('servers.form.guide1')}<Link to="/panduan?bagian=kunci">{t('servers.form.guideLink')}</Link>{t('servers.form.guide2')}</span></Hint>
      <Field label={t('servers.form.keyLabel')} hint={t('servers.form.keyHint')}>
        <textarea className="mono" style={{ minHeight: 90, fontSize: '.78rem' }} spellCheck={false} autoComplete="off" disabled={generate} placeholder={generate ? t('servers.form.keyAuto') : keyPlaceholder} {...bind('ssh_key')} />
      </Field>
      <div className="row">
        <input ref={fileRef} type="file" hidden aria-label={t('servers.form.keyFile')} onChange={(e) => { void pickFile(e.target.files?.[0]); e.target.value = ''; }} />
        <Button icon={IconFolder} onClick={() => fileRef.current?.click()}>{t('servers.form.pickFile')}</Button>
        <Button icon={IconKey} aria-pressed={generate} onClick={async () => { if (!generate && editing?.has_ssh_key && !(await confirm(t('servers.form.confirmReplace'), t('servers.form.replaceKey')))) return; setGenerate(!generate); if (!generate) set('ssh_key', ''); }}>{generate ? t('servers.form.cancelGen') : t('servers.form.gen')}</Button>
      </div>
      {generate && (
        <Hint icon={IconKey}>
          <div>
            <b>{t('servers.form.notCreated')}</b>{t('servers.form.notCreatedBody')}
            <div className="row" style={{ marginTop: 8 }}><Button primary icon={IconCheck} disabled={save.isPending || !readyToSave} onClick={() => save.mutateAsync()}>{t('servers.form.saveGen')}</Button></div>
            {!readyToSave && <div className="lbl" style={{ marginTop: 6 }}>{t('servers.form.btnHint')}</div>}
          </div>
        </Hint>
      )}
      <p className="lbl">{t('servers.form.twoWays1')}<code>aiops_key</code>{t('servers.form.twoWays2')}</p>
      <Field label={t('servers.form.pwLabel')} hint={editing?.has_ssh_password ? t('servers.form.pwHintSaved') : t('servers.form.pwHint')}>
        <input type="password" autoComplete="new-password" maxLength={256} placeholder={editing?.has_ssh_password ? t('servers.form.pwSaved') : t('servers.form.pwEmpty')} {...bind('ssh_password')} />
      </Field>
      <details>
        <summary className="lbl" style={{ cursor: 'pointer' }}>{t('servers.form.advanced')}</summary>
        <Field label={t('servers.form.pathLabel')} hint={t('servers.form.pathHint')}>
          <input className="mono" placeholder={t('servers.form.pathPh')} {...bind('key_path')} />
        </Field>
      </details>
      <Field label={t('servers.form.services')}><input className="mono" placeholder="mysql,nginx,php8.2-fpm" {...bind('services')} /></Field>
      <label className="checkline"><input type="checkbox" {...bindCheck('use_sudo')} /><span>{t('servers.form.sudo')}</span></label>
      <label className="checkline"><input type="checkbox" {...bindCheck('playground')} /><span><b>{t('servers.form.pgBold')}</b>{t('servers.form.pgBody')}</span></label>
      <Field label={t('servers.form.execLabel')} hint={t('servers.form.execHint')}>
        <select {...bind('exec_via')}>{EXEC_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
      </Field>
      <Field label={t('servers.form.notesLabel')} hint={t('servers.form.notesHint')}><textarea {...bind('notes')} /></Field>
      <div className="row actions">
        <button type="submit" className="primary" disabled={save.isPending || !hasKey} title={hasKey ? undefined : t('servers.form.needKey')}><IconCheck size={16} aria-hidden />{generate ? t('servers.form.saveGen') : t('servers.form.save')}</button>
        <Button icon={IconClose} onClick={() => { reset(EMPTY); onDone(); }}>{t('servers.form.cancel')}</Button>
      </div>
    </form>
  );
}

/** Aksi satu server, ringkas: ikon Uji koneksi yang sering dipakai, sisanya di menu titik tiga. */
function ServerActions({ s, onEdit }: { s: Server; onEdit: (s: Server) => void }) {
  const { confirm, showText } = useDialogs(), navigate = useNavigate();
  const refresh = [['servers'], ['overview']];
  const test = useAction(() => post<ConnectionTest>(`/api/servers/${s.id}/test`), {
    invalidate: refresh,
    onSuccess: async (r) => {
      if (r.ok) { toast(t('servers.act.connected', { info: r.info ?? '' })); return; }
      if (!r.hint) { toast(t('servers.act.failed', { error: r.error ?? '' }), true); return; }
      // galat yang dikenali: jelaskan penyebab dan langkah berikutnya, tawarkan panduan
      const open = await confirm(<div><p><b>{t('servers.act.connFailed', { name: s.name })}</b></p><p className="mono" style={{ wordBreak: 'break-word' }}>{r.error}</p><p>{r.hint}</p></div>, t('servers.act.openGuide'));
      if (open) navigate('/panduan?bagian=server');
    }
  });
  const check = useAction(() => post<{ ok: boolean; created: unknown[] }>(`/api/servers/${s.id}/check`), {
    invalidate: refresh, onSuccess: (r) => toast(r.ok ? (r.created.length ? t('servers.act.checkDoneNew', { n: r.created.length }) : t('servers.act.checkDone')) : t('servers.act.unreachable'), !r.ok)
  });
  const remove = useAction(() => del(`/api/servers/${s.id}`), { invalidate: refresh });
  const busy = test.isPending || check.isPending;
  return (
    <div className="acts">
      <button type="button" className="icon-btn" aria-label={t('servers.act.test')} title={t('servers.act.test')} disabled={busy} onClick={() => test.mutateAsync()}>{busy ? <IconRefresh size={15} className="spin" aria-hidden /> : <IconBolt size={15} aria-hidden />}</button>
      <Menu label={t('servers.act.more', { name: s.name })} items={[
        { label: t('servers.act.checkNow'), icon: IconRefresh, onSelect: () => check.mutateAsync() },
        { label: t('servers.act.agent'), icon: IconCpu, onSelect: () => navigate(`/agen/${s.id}`) },
        { label: t('servers.act.creds'), icon: IconKey, onSelect: () => navigate(`/server?tab=kredensial&q=${encodeURIComponent(s.name)}`) },
        { label: t('servers.act.pubkey'), icon: IconKey, hidden: !s.ssh_pub, onSelect: () => showText(t('servers.act.pubTitle', { name: s.name }), installHelp(s.username), installCommand(s.ssh_pub!, s.username)) },
        { label: t('servers.act.edit'), icon: IconWrench, onSelect: () => onEdit(s) },
        { label: t('servers.act.delete'), icon: IconTrash, danger: true, onSelect: async () => { if (await confirm(t('servers.act.confirmDel', { name: s.name }), t('servers.act.delete'))) await remove.mutateAsync(); } }
      ]} />
    </div>
  );
}

/** "Linux 6.8.0-106-generic x86_64 | Ubuntu 24.04.4 LTS | cpu=2 | ram_mb=3915 | up ..." diringkas jadi nama sistem + baris kecil. Bentuk lain ditampilkan apa adanya. */
export function systemSummary(info: string): { name: string; detail: string } {
  const parts = info.split('|').map((p) => p.trim()), kernel = /^Linux\s+(\S+)/.exec(parts[0] ?? '')?.[1];
  if (!kernel || !parts[1]) return { name: info || '-', detail: '' };
  const cpu = /\bcpu=(\d+)/.exec(info)?.[1], ram = /\bram_mb=(\d+)/.exec(info)?.[1];
  return { name: parts[1], detail: [kernel, cpu && `${cpu} CPU`, ram && `${(Number(ram) / 1024).toFixed(1).replace('.', locale() === 'id-ID' ? ',' : '.')} GB`].filter(Boolean).join(' · ') };
}

const STATUS_RANK: Record<string, number> = { 'tidak terjangkau': 0, peringatan: 1, belum: 2, ok: 3 };
const STATUS_OPTIONS: Array<[string, string]> = [['', t('servers.status.all')], ['tidak terjangkau', t('servers.status.down')], ['peringatan', t('servers.status.warn')], ['ok', t('servers.status.ok')], ['belum', t('servers.status.unchecked')]];

function ServerList() {
  const query = useQuery(q.servers()), [search, setSearch] = useState(''), [status, setStatus] = useState(''), [kind, setKind] = useState('');
  const [dialog, setDialog] = useState<'baru' | Server | null>(null);   // null = tertutup, 'baru' = server baru, Server = ubah
  const close = () => setDialog(null), needle = search.trim().toLowerCase(), filtered = !!(needle || status || kind);
  const match = (s: Server) => (!needle || `${s.name} ${s.host} ${s.username} ${s.os_info}`.toLowerCase().includes(needle))
    && (!status || s.last_status === status) && (!kind || s.playground === (kind === 'playground'));
  const total = query.data?.length ?? 0, shown = query.data?.filter(match).length ?? 0;
  const columns = (onEdit: (s: Server) => void): Array<Column<Server>> => [
    { id: 'name', header: t('servers.col.server'), sort: (s) => s.name, cell: (s) => <><b>{s.name}</b> {s.playground && <Badge tone="acc">{t('servers.badge.playground')}</Badge>}<div className="lbl mono">{s.username}@{s.host}:{s.port}</div></> },
    { id: 'status', header: t('servers.col.status'), sort: (s) => STATUS_RANK[s.last_status] ?? 2, cell: (s) => <><ServerStatusBadge status={s.last_status} /><div className="lbl">{s.last_seen ? t('servers.lastSeen', { ago: ago(s.last_seen) }) : t('servers.neverSeen')}</div>{s.agent_down && <Badge tone="warn" to={`/agen/${s.id}`}>{t('servers.agentDown')}</Badge>}{s.agent_pending && <Badge tone="mute" to={`/agen/${s.id}`}>{t('servers.agentPending')}</Badge>}</> },
    { id: 'os', header: t('servers.col.system'), sort: (s) => systemSummary(s.os_info).name, cell: (s) => { const o = systemSummary(s.os_info); return <span title={s.os_info}>{o.name}{o.detail && <div className="lbl mono">{o.detail}</div>}</span>; } },
    { id: 'key', header: t('servers.col.access'), sort: (s) => (s.has_ssh_key ? t('servers.key.stored') : s.key_path || t('servers.key.none')), cell: (s) => <span className="lbl">{s.has_ssh_key ? t('servers.key.stored') : s.key_path ? t('servers.key.path', { path: s.key_path }) : t('servers.key.default')}</span> },
    { id: 'act', header: t('servers.col.actions'), className: 'act-col', cell: (s) => <ServerActions s={s} onEdit={onEdit} /> }
  ];
  return (
    <>
      {total > 0 && <div style={{ marginBottom: 16 }}><AgentFleet /></div>}
      <div className="datacard">
        <div className="databar">
          <h1>{t('servers.title')}{query.data && <span className="count">{filtered ? `${shown}/${total}` : total}</span>}</h1>
          <label className="searchbox"><IconSearch size={14} aria-hidden /><input type="search" aria-label={t('servers.search.aria')} placeholder={t('servers.search.ph')} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
          <select aria-label={t('servers.filter.status')} className={status ? 'on' : ''} value={status} onChange={(e) => setStatus(e.target.value)}>{STATUS_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
          <select aria-label={t('servers.filter.kind')} className={kind ? 'on' : ''} value={kind} onChange={(e) => setKind(e.target.value)}><option value="">{t('servers.filter.allKinds')}</option><option value="playground">{t('servers.filter.playground')}</option><option value="produksi">{t('servers.filter.nonPlayground')}</option></select>
          {filtered && <Button icon={IconClose} onClick={() => { setSearch(''); setStatus(''); setKind(''); }}>{t('servers.filter.reset')}</Button>}
          <div className="grow" />
          <Button primary icon={IconPlus} onClick={() => setDialog('baru')}>{t('servers.form.add')}</Button>
        </div>
        <Async query={query}>{(servers) => servers.length ? (
          <DataGrid label={t('servers.grid.label')} rows={servers.filter(match)} columns={columns(setDialog)} rowKey={(s) => s.id}
            storageKey="aiops.server.size" defaultSort={{ id: 'status', dir: 'asc' }} resetKey={`${needle}|${status}|${kind}`} empty={t('servers.grid.empty')} />
        ) : <Empty>{t('servers.empty1')}<Link to="/panduan?bagian=kunci">{t('servers.emptyLink')}</Link>{t('servers.empty2')}</Empty>}
        </Async>
      </div>
      <Modal open={dialog !== null} onClose={close}>
        <ServerForm key={dialog === 'baru' || dialog === null ? 'baru' : dialog.id} editing={dialog === 'baru' || dialog === null ? null : dialog} onDone={close} />
      </Modal>
    </>
  );
}

/** Halaman Server: daftar server, dan Vault kredensial (dengan pengingat rotasi) sebagai tab. */
export function ServersPage() {
  const [params, setParams] = useSearchParams(), tab = params.get('tab') === 'kredensial' ? 'kredensial' : 'server', rotation = useQuery(q.overview()).data?.rotationDue ?? 0;
  return (
    <>
      <Tabs value={tab} onChange={(id) => setParams(id === 'server' ? {} : { tab: id })} tabs={[{ id: 'server', label: t('servers.tab.servers') }, { id: 'kredensial', label: rotation ? t('servers.tab.credsDue', { n: rotation }) : t('servers.tab.creds') }]} />
      {tab === 'server' ? <ServerList /> : <VaultTab initialSearch={params.get('q') ?? ''} />}
    </>
  );
}
