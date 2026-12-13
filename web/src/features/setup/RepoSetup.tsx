// Setup dari link GitHub: tempel link, AI Ops memeriksa dan mengklasifikasi repositori (hanya baca), lalu menampilkan apa yang perlu dipasang
// sebagai daftar centang. Server tujuan, folder, port, dan domain diisi di sini; membuat proses tidak menjalankan apa pun.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAction } from '@/api/queries';
import type { RepoAnalysis, RepoMethod, Server } from '@/api/types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Hint } from '@/components/ui/Layout';
import { IconClose, IconKey, IconLock, IconPlus, IconSearch, IconTrash } from '@/components/icons';
import { post } from '@/lib/api';
import { ModalTitle } from '@/components/ui/Modal';
import { t } from '@/i18n';

const METHOD: Record<RepoMethod, string> = { native: t('setup.repo.native'), compose: t('setup.repo.compose'), docker: t('setup.repo.docker') };
type Ready = Extract<RepoAnalysis, { state: 'ready' }>;

function Plan({ a, servers, onClose, onForget }: { a: Ready; servers: Server[]; onClose: () => void; onForget: () => void }) {
  const navigate = useNavigate(), d = a.detection;
  const [serverId, setServerId] = useState(servers[0]?.id ?? 0), [method, setMethod] = useState<RepoMethod>(d.method);
  const [dir, setDir] = useState(a.defaults.dir), [port, setPort] = useState(a.defaults.port ? String(a.defaults.port) : ''), [domain, setDomain] = useState('');
  const [skip, setSkip] = useState<string[]>([]), [scope, setScope] = useState<'all' | 'ready'>('all');
  const needs = a.plans[method] ?? [];
  const toggle = (id: string) => setSkip((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const create = useAction(
    () => post<{ id: string }>('/api/repo/runs', { url: `https://github.com/${a.repo.full}`, branch: a.repo.branch, serverId, method, dir, port: port ? Number(port) : null, domain: domain.trim(), skip, scope }),
    { invalidate: [['runs'], ['overview']], onSuccess: (r) => navigate(`/setup/${r.id}`) }
  );
  const off = (id: string) => skip.includes(id) || (scope === 'ready' && (id === 'nginx' || id === 'tls')) || (id === 'tls' && !domain.trim());
  return (
    <div className="stack">
      <div className="row">
        <b>{a.repo.full}</b>
        <Badge tone={a.repo.isPrivate ? 'warn' : 'ok'} icon={a.repo.isPrivate ? IconLock : undefined}>{a.repo.isPrivate ? t('setup.repo.private') : t('setup.repo.public')}</Badge>
        <Badge tone="acc">{d.label}</Badge><span className="lbl">{t('setup.repo.branch', { branch: a.repo.branch })}</span>
        {a.repo.isPrivate && a.tokenSaved && <Button icon={IconTrash} onClick={onForget}>{t('setup.repo.forgetToken')}</Button>}
      </div>
      {d.facts.length > 0 && <ul className="lbl" style={{ margin: 0, paddingLeft: 18 }}>{d.facts.map((f) => <li key={f}>{f}</li>)}</ul>}

      <section className="setup-block" aria-label={t('setup.repo.needsAria')}>
        <h3>{t('setup.repo.willDo')}</h3>
        {d.methods.length > 1 && (
          <Field label={t('setup.repo.method')}><select aria-label={t('setup.repo.method')} value={method} onChange={(e) => { setMethod(e.target.value as RepoMethod); setSkip([]); }}>{d.methods.map((m) => <option key={m} value={m}>{METHOD[m]}</option>)}</select></Field>
        )}
        <div className="stack" role="group" aria-label={t('setup.repo.needsList')}>
          {needs.map((n) => (
            <label key={n.id} className="row" style={{ alignItems: 'flex-start', gap: 8, opacity: off(n.id) ? 0.55 : 1 }}>
              <input type="checkbox" checked={!off(n.id)} disabled={!n.optional || n.id === 'tls' && !domain.trim() || scope === 'ready' && (n.id === 'nginx' || n.id === 'tls')} onChange={() => toggle(n.id)} aria-label={n.title} />
              <span><b>{n.title}</b>{!n.optional && <span className="lbl">{t('setup.repo.required')}</span>}<br /><span className="lbl">{n.detail}</span></span>
            </label>
          ))}
        </div>
        <p className="lbl" style={{ margin: 0 }}>{t('setup.repo.defaultsNote')}</p>
      </section>

      <section className="setup-block" aria-label={t('setup.repo.fieldsAria')}>
        <h3>{t('setup.repo.fillTitle')}</h3>
        {servers.length
          ? <Field label={t('setup.targetServer')}><select aria-label={t('setup.targetServer')} value={serverId} onChange={(e) => setServerId(Number(e.target.value))}>{servers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.host})</option>)}</select></Field>
          : <Hint><Link to="/server">{t('setup.addServerFirst')}</Link></Hint>}
        <div className="cols tight">
          <Field label={t('setup.repo.dir')} hint={t('setup.repo.dirHint')}><input className="mono" aria-label={t('setup.repo.dir')} value={dir} onChange={(e) => setDir(e.target.value)} /></Field>
          <Field label={t('setup.repo.port')} hint={a.defaults.port ? t('setup.repo.portDetected') : t('setup.repo.portNone')}><input aria-label={t('setup.repo.port')} inputMode="numeric" value={port} disabled={!a.defaults.port} onChange={(e) => setPort(e.target.value)} /></Field>
        </div>
        <Field label={t('setup.repo.domain')} hint={t('setup.repo.domainHint')}><input aria-label={t('setup.repo.domainAria')} placeholder={t('setup.repo.domainPh')} value={domain} onChange={(e) => setDomain(e.target.value)} /></Field>
        <Field label={t('setup.repo.scope')}><select aria-label={t('setup.repo.scope')} value={scope} onChange={(e) => setScope(e.target.value as 'all' | 'ready')}>
          <option value="all">{t('setup.repo.scopeAll')}</option><option value="ready">{t('setup.repo.scopeReady')}</option></select></Field>
      </section>

      <div className="row actions">
        <button type="button" className="primary" disabled={create.isPending || !servers.length} onClick={() => create.mutate()}><IconPlus size={16} aria-hidden />{t('setup.create')}</button>
        <Button icon={IconClose} onClick={onClose}>{t('setup.cancel')}</Button>
      </div>
      <p className="lbl">{t('setup.createNote')}</p>
    </div>
  );
}

export function RepoSetupForm({ servers, onClose }: { servers: Server[]; onClose: () => void }) {
  const [url, setUrl] = useState(''), [branch, setBranch] = useState(''), [token, setToken] = useState(''), [a, setA] = useState<RepoAnalysis | null>(null);
  const check = useAction(
    () => post<RepoAnalysis>('/api/repo/analyze', { url: url.trim(), branch: branch.trim() || undefined, token: token.trim() || undefined }),
    { onSuccess: (r) => { setA(r); if (r.state === 'ready') setToken(''); } }   // token tidak tinggal di layar setelah dipakai
  );
  const forget = useAction(() => post('/api/repo/forget', { url: url.trim() }), { success: t('setup.repo.tokenDeleted'), onSuccess: () => setA(null) });
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (url.trim()) check.mutate(); }}>
      <ModalTitle><IconSearch size={16} aria-hidden />{t('setup.repo.title')}</ModalTitle>
      <Hint icon={IconKey}><span>{t('setup.repo.intro')}</span></Hint>
      <div className="cols tight">
        <Field label={t('setup.repo.url')}><input aria-label={t('setup.repo.url')} className="mono" placeholder={t('setup.repo.urlPh')} value={url} onChange={(e) => { setUrl(e.target.value); setA(null); }} /></Field>
        <Field label={t('setup.repo.branchLabel')} hint={t('setup.repo.branchHint')}><input aria-label={t('setup.repo.branchAria')} placeholder="main" value={branch} onChange={(e) => { setBranch(e.target.value); setA(null); }} /></Field>
      </div>
      {a?.state === 'needs_token' && (
        <div className="stack">
          <Hint icon={IconLock}><span>{a.message} {t('setup.repo.tokenHintA')}<b>Contents: Read-only</b>{t('setup.repo.tokenHintB')}</span></Hint>
          <Field label={t('setup.repo.token')}><input type="password" autoComplete="off" aria-label={t('setup.repo.token')} placeholder="github_pat_..." value={token} onChange={(e) => setToken(e.target.value)} /></Field>
        </div>
      )}
      {(!a || a.state === 'needs_token') && (
        <div className="row actions">
          <button type="submit" className="primary" disabled={check.isPending || !url.trim() || (a?.state === 'needs_token' && !token.trim())}><IconSearch size={16} aria-hidden />{check.isPending ? t('setup.repo.checking') : t('setup.repo.check')}</button>
          <Button icon={IconClose} onClick={onClose}>{t('setup.cancel')}</Button>
        </div>
      )}
      {a?.state === 'ready' && <Plan key={`${a.repo.full}@${a.repo.branch}`} a={a} servers={servers} onClose={onClose} onForget={() => forget.mutate()} />}
    </form>
  );
}
