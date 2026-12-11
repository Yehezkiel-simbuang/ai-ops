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

const METHOD: Record<RepoMethod, string> = { native: 'Langsung di server (tanpa Docker)', compose: 'Docker Compose milik repositori', docker: 'Docker (Dockerfile milik repositori)' };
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
        <Badge tone={a.repo.isPrivate ? 'warn' : 'ok'} icon={a.repo.isPrivate ? IconLock : undefined}>{a.repo.isPrivate ? 'privat' : 'publik'}</Badge>
        <Badge tone="acc">{d.label}</Badge><span className="lbl">cabang {a.repo.branch}</span>
        {a.repo.isPrivate && a.tokenSaved && <Button icon={IconTrash} onClick={onForget}>Hapus token tersimpan</Button>}
      </div>
      {d.facts.length > 0 && <ul className="lbl" style={{ margin: 0, paddingLeft: 18 }}>{d.facts.map((f) => <li key={f}>{f}</li>)}</ul>}

      <section className="setup-block" aria-label="Yang perlu dipasang">
        <h3>Yang akan dikerjakan</h3>
        {d.methods.length > 1 && (
          <Field label="Cara menjalankan"><select aria-label="Cara menjalankan" value={method} onChange={(e) => { setMethod(e.target.value as RepoMethod); setSkip([]); }}>{d.methods.map((m) => <option key={m} value={m}>{METHOD[m]}</option>)}</select></Field>
        )}
        <div className="stack" role="group" aria-label="Daftar kebutuhan">
          {needs.map((n) => (
            <label key={n.id} className="row" style={{ alignItems: 'flex-start', gap: 8, opacity: off(n.id) ? 0.55 : 1 }}>
              <input type="checkbox" checked={!off(n.id)} disabled={!n.optional || n.id === 'tls' && !domain.trim() || scope === 'ready' && (n.id === 'nginx' || n.id === 'tls')} onChange={() => toggle(n.id)} aria-label={n.title} />
              <span><b>{n.title}</b>{!n.optional && <span className="lbl"> (wajib)</span>}<br /><span className="lbl">{n.detail}</span></span>
            </label>
          ))}
        </div>
        <p className="lbl" style={{ margin: 0 }}>Rincian di atas memakai isian bawaan; isian Anda di bawah yang dipakai saat proses dibuat.</p>
      </section>

      <section className="setup-block" aria-label="Isian">
        <h3>Isi sebelum dibuat</h3>
        {servers.length
          ? <Field label="Server tujuan"><select aria-label="Server tujuan" value={serverId} onChange={(e) => setServerId(Number(e.target.value))}>{servers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.host})</option>)}</select></Field>
          : <Hint><Link to="/server">Tambahkan server dulu</Link></Hint>}
        <div className="cols tight">
          <Field label="Folder di server" hint="Di bawah /opt, /srv, /var/www, atau /home/pengguna."><input className="mono" aria-label="Folder di server" value={dir} onChange={(e) => setDir(e.target.value)} /></Field>
          <Field label="Port aplikasi" hint={a.defaults.port ? 'Terdeteksi dari repositori.' : 'Tidak dipakai untuk jenis ini.'}><input aria-label="Port aplikasi" inputMode="numeric" value={port} disabled={!a.defaults.port} onChange={(e) => setPort(e.target.value)} /></Field>
        </div>
        <Field label="Domain (opsional)" hint="Kosong: diakses lewat alamat IP tanpa HTTPS. Bila diisi, DNS harus sudah mengarah ke server."><input aria-label="Domain" placeholder="app.contoh.com" value={domain} onChange={(e) => setDomain(e.target.value)} /></Field>
        <Field label="Sejauh mana"><select aria-label="Sejauh mana" value={scope} onChange={(e) => setScope(e.target.value as 'all' | 'ready')}>
          <option value="all">Sampai aplikasi jalan lewat Nginx dan HTTPS</option><option value="ready">Sampai aplikasi siap saja (tanpa Nginx dan HTTPS)</option></select></Field>
      </section>

      <div className="row actions">
        <button type="button" className="primary" disabled={create.isPending || !servers.length} onClick={() => create.mutate()}><IconPlus size={16} aria-hidden />Buat proses</button>
        <Button icon={IconClose} onClick={onClose}>Batal</Button>
      </div>
      <p className="lbl">Membuat proses tidak menjalankan apa pun. Agen baru bekerja setelah Anda menekan Mulai, dan setiap perubahan tetap menunggu persetujuan Anda.</p>
    </div>
  );
}

export function RepoSetupForm({ servers, onClose }: { servers: Server[]; onClose: () => void }) {
  const [url, setUrl] = useState(''), [branch, setBranch] = useState(''), [token, setToken] = useState(''), [a, setA] = useState<RepoAnalysis | null>(null);
  const check = useAction(
    () => post<RepoAnalysis>('/api/repo/analyze', { url: url.trim(), branch: branch.trim() || undefined, token: token.trim() || undefined }),
    { onSuccess: (r) => { setA(r); if (r.state === 'ready') setToken(''); } }   // token tidak tinggal di layar setelah dipakai
  );
  const forget = useAction(() => post('/api/repo/forget', { url: url.trim() }), { success: 'Token dihapus', onSuccess: () => setA(null) });
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); if (url.trim()) check.mutate(); }}>
      <ModalTitle><IconSearch size={16} aria-hidden />Setup dari GitHub</ModalTitle>
      <Hint icon={IconKey}><span>Tempel link repositori. AI Ops memeriksanya (hanya baca), menentukan jenis proyek dan apa yang perlu dipasang, lalu Anda tinjau sebelum apa pun dibuat. Repositori privat butuh token baca-saja.</span></Hint>
      <div className="cols tight">
        <Field label="Link repositori"><input aria-label="Link repositori" className="mono" placeholder="https://github.com/pemilik/repositori" value={url} onChange={(e) => { setUrl(e.target.value); setA(null); }} /></Field>
        <Field label="Cabang (opsional)" hint="Kosong: cabang bawaan repositori."><input aria-label="Cabang" placeholder="main" value={branch} onChange={(e) => { setBranch(e.target.value); setA(null); }} /></Field>
      </div>
      {a?.state === 'needs_token' && (
        <div className="stack">
          <Hint icon={IconLock}><span>{a.message} Buat di GitHub: Settings, Developer settings, Fine-grained tokens, pilih hanya repo ini, izin <b>Contents: Read-only</b>. Token disimpan terenkripsi dan tidak pernah ditampilkan lagi.</span></Hint>
          <Field label="Token baca-saja"><input type="password" autoComplete="off" aria-label="Token baca-saja" placeholder="github_pat_..." value={token} onChange={(e) => setToken(e.target.value)} /></Field>
        </div>
      )}
      {(!a || a.state === 'needs_token') && (
        <div className="row actions">
          <button type="submit" className="primary" disabled={check.isPending || !url.trim() || (a?.state === 'needs_token' && !token.trim())}><IconSearch size={16} aria-hidden />{check.isPending ? 'Memeriksa...' : 'Periksa repositori'}</button>
          <Button icon={IconClose} onClick={onClose}>Batal</Button>
        </div>
      )}
      {a?.state === 'ready' && <Plan key={`${a.repo.full}@${a.repo.branch}`} a={a} servers={servers} onClose={onClose} onForget={() => forget.mutate()} />}
    </form>
  );
}
