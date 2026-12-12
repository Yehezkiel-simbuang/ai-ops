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
import { toast } from '@/lib/toast';
import { installCommand, installHelp } from './pubkey';

const EMPTY = {
  name: '', host: '', port: 22, username: '', key_path: '', ssh_key: '', ssh_password: '', services: '', notes: '', use_sudo: false, playground: false, exec_via: 'auto' as ExecVia
};
const EXEC_OPTIONS: Array<[ExecVia, string]> = [['auto', 'Otomatis (SSH bila ada kunci, jika tidak lewat agen)'], ['ssh', 'Selalu SSH'], ['agent', 'Selalu lewat agen di server']];

const fromServer = (s: Server) => ({ ...EMPTY, name: s.name, host: s.host, port: s.port, username: s.username, key_path: s.key_path, services: s.services, notes: s.notes, use_sudo: s.use_sudo, playground: s.playground, exec_via: s.exec_via });

function ServerForm({ editing, onDone }: { editing: Server | null; onDone: () => void }) {
  const { values, bind, bindCheck, reset, set } = useForm(editing ? fromServer(editing) : EMPTY);
  const { showText, confirm } = useDialogs(), fileRef = useRef<HTMLInputElement>(null), [generate, setGenerate] = useState(false);
  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    const text = (await file.text()).replace(/\r\n/g, '\n').trim();
    if (file.size > 16_000 || !/^-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text)) { toast('Berkas itu bukan kunci privat SSH. Pilih berkas aiops_key (yang tanpa .pub).', true); return; }
    set('ssh_key', text); setGenerate(false); toast('Kunci terbaca dari berkas. Tekan Simpan untuk menyimpannya.');
  };
  const save = useAction(
    async () => {
      const body = { ...values, port: Number(values.port), ssh_key: generate ? undefined : String(values.ssh_key).trim() || undefined, ssh_password: String(values.ssh_password) || undefined, ...(generate ? { generate_key: true } : {}) } as unknown as ServerInput;
      return editing ? put(`/api/servers/${editing.id}`, body) : post('/api/servers', body);
    },
    {
      success: 'Server disimpan', invalidate: [['servers'], ['overview']],
      onSuccess: (saved) => { reset(EMPTY); setGenerate(false); onDone(); const pub = (saved as { ssh_pub?: string } | undefined)?.ssh_pub; if (pub) showText('Pasang kunci publik di server', installHelp(String(values.username)), installCommand(pub, String(values.username))); }
    }
  );
  const readyToSave = String(values.name).trim() !== '' && String(values.host).trim() !== '' && String(values.username).trim() !== '';
  const hasKey = generate || String(values.ssh_key).trim() !== '' || String(values.key_path).trim() !== '' || String(values.ssh_password) !== '' || !!editing?.has_ssh_key || !!editing?.has_ssh_password;   // butuh kunci SSH atau password
  const keyPlaceholder = editing?.has_ssh_key ? '(kunci tersimpan terenkripsi; tempel kunci baru untuk menggantinya)' : '-----BEGIN OPENSSH PRIVATE KEY-----';
  return (
    <form className="form" autoComplete="off" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <ModalTitle><IconPlus size={16} aria-hidden />{editing ? `Ubah ${editing.name}` : 'Tambah server'}</ModalTitle>
      <div className="cols tight">
        <Field label="Nama"><input required maxLength={60} placeholder="srv-database" {...bind('name')} /></Field>
        <Field label="Host / IP"><input required className="mono" placeholder="10.0.0.5" {...bind('host')} /></Field>
      </div>
      <div className="cols tight">
        <Field label="Pengguna SSH"><input required className="mono" placeholder="ops" {...bind('username')} /></Field>
        <Field label="Port"><input type="number" min={1} max={65535} {...bind('port')} /></Field>
      </div>
      <Hint icon={IconBook}><span>Belum punya kunci SSH atau belum tahu apa yang dilakukan di server? Ikuti <Link to="/panduan?bagian=kunci">panduan langkah demi langkah</Link> (Windows, macOS, Linux).</span></Hint>
      <Field label="Kunci privat SSH (disimpan terenkripsi)" hint="Tempel isi berkas kunci tanpa passphrase. Tidak pernah ditampilkan kembali. Kosongkan bila memakai berkas di bawah, atau bila server hanya dijangkau dengan password.">
        <textarea className="mono" style={{ minHeight: 90, fontSize: '.78rem' }} spellCheck={false} autoComplete="off" disabled={generate} placeholder={generate ? 'Kunci akan dibuat otomatis saat Simpan. Kunci publiknya lalu ditampilkan untuk dipasang di server.' : keyPlaceholder} {...bind('ssh_key')} />
      </Field>
      <div className="row">
        <input ref={fileRef} type="file" hidden aria-label="Berkas kunci privat" onChange={(e) => { void pickFile(e.target.files?.[0]); e.target.value = ''; }} />
        <Button icon={IconFolder} onClick={() => fileRef.current?.click()}>Pilih berkas kunci</Button>
        <Button icon={IconKey} aria-pressed={generate} onClick={async () => { if (!generate && editing?.has_ssh_key && !(await confirm('Server ini sudah punya kunci. Membuat kunci baru menggantinya, dan server tidak bisa dijangkau sampai kunci publik yang baru dipasang di server. Lanjutkan?', 'Ganti kunci'))) return; setGenerate(!generate); if (!generate) set('ssh_key', ''); }}>{generate ? 'Batal buat otomatis' : 'Buat kunci otomatis'}</Button>
      </div>
      {generate && (
        <Hint icon={IconKey}>
          <div>
            <b>Kunci belum dibuat.</b> Isi nama, host, dan pengguna SSH di atas, lalu tekan tombol di bawah. Kunci publik akan muncul di jendela baru untuk Anda salin dan pasang di server.
            <div className="row" style={{ marginTop: 8 }}><Button primary icon={IconCheck} disabled={save.isPending || !readyToSave} onClick={() => save.mutateAsync()}>Simpan dan buat kunci</Button></div>
            {!readyToSave && <div className="lbl" style={{ marginTop: 6 }}>Tombol aktif setelah nama, host, dan pengguna SSH terisi.</div>}
          </div>
        </Hint>
      )}
      <p className="lbl">Dua cara mudah: pilih berkas <code>aiops_key</code> dari komputer Anda (dibaca di browser lalu disimpan terenkripsi), atau minta aplikasi membuatkan pasangan kunci sehingga Anda hanya perlu memasang kunci publiknya di server.</p>
      <Field label="Password SSH (alternatif bila belum ada kunci)" hint={editing?.has_ssh_password ? 'Password tersimpan terenkripsi; isi untuk menggantinya. Kunci SSH, bila ada, didahulukan. Pakai kunci SSH untuk server penting.' : 'Disimpan terenkripsi dan tidak pernah ditampilkan kembali. Kunci SSH, bila ada, didahulukan. Pakai kunci SSH untuk server penting.'}>
        <input type="password" autoComplete="new-password" maxLength={256} placeholder={editing?.has_ssh_password ? '(password tersimpan)' : 'kosongkan bila memakai kunci'} {...bind('ssh_password')} />
      </Field>
      <details>
        <summary className="lbl" style={{ cursor: 'pointer' }}>Opsi lanjutan: pakai berkas kunci di dalam kontainer (jarang dipakai)</summary>
        <Field label="Path berkas kunci di dalam kontainer aplikasi" hint="Hanya bila kunci Anda sengaja dipasang sebagai berkas di kontainer (mis. docker secret). Path ini ada di dalam kontainer, bukan di komputer Anda, dan berkasnya harus ada di sana. Kunci yang sudah tersimpan di atas didahulukan.">
          <input className="mono" placeholder="/run/secrets/ssh_key (alternatif dari menempel kunci)" {...bind('key_path')} />
        </Field>
      </details>
      <Field label="Layanan yang dipantau (pisah koma)"><input className="mono" placeholder="mysql,nginx,php8.2-fpm" {...bind('services')} /></Field>
      <label className="checkline"><input type="checkbox" {...bindCheck('use_sudo')} /><span>Pengguna ini punya sudo tanpa password (agen boleh memakai "sudo -n")</span></label>
      <label className="checkline"><input type="checkbox" {...bindCheck('playground')} /><span><b>Server playground</b>: khusus uji. Susunan Docker Compose boleh dipasang dan dicopot di sini (halaman Playground). Jangan centang untuk server produksi.</span></label>
      <Field label="Jalur eksekusi perbaikan" hint="Perbaikan yang Anda setujui dijalankan lewat jalur ini.">
        <select {...bind('exec_via')}>{EXEC_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
      </Field>
      <Field label="Catatan untuk agen" hint="Mis. peran server, hal yang tidak boleh disentuh, jam sibuk."><textarea {...bind('notes')} /></Field>
      <div className="row actions">
        <button type="submit" className="primary" disabled={save.isPending || !hasKey} title={hasKey ? undefined : 'Isi kunci privat SSH, path berkas kunci, atau password'}><IconCheck size={16} aria-hidden />{generate ? 'Simpan dan buat kunci' : 'Simpan'}</button>
        <Button icon={IconClose} onClick={() => { reset(EMPTY); onDone(); }}>Batal</Button>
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
      if (r.ok) { toast(`Terhubung: ${r.info}`); return; }
      if (!r.hint) { toast(`Gagal: ${r.error}`, true); return; }
      // galat yang dikenali: jelaskan penyebab dan langkah berikutnya, tawarkan panduan
      const open = await confirm(<div><p><b>Koneksi ke {s.name} gagal.</b></p><p className="mono" style={{ wordBreak: 'break-word' }}>{r.error}</p><p>{r.hint}</p></div>, 'Buka panduan');
      if (open) navigate('/panduan?bagian=server');
    }
  });
  const check = useAction(() => post<{ ok: boolean; created: unknown[] }>(`/api/servers/${s.id}/check`), {
    invalidate: refresh, onSuccess: (r) => toast(r.ok ? `Pemeriksaan selesai${r.created.length ? `, ${r.created.length} peringatan baru` : ''}` : 'Server tidak terjangkau', !r.ok)
  });
  const remove = useAction(() => del(`/api/servers/${s.id}`), { invalidate: refresh });
  const busy = test.isPending || check.isPending;
  return (
    <div className="acts">
      <button type="button" className="icon-btn" aria-label="Uji koneksi" title="Uji koneksi" disabled={busy} onClick={() => test.mutateAsync()}>{busy ? <IconRefresh size={15} className="spin" aria-hidden /> : <IconBolt size={15} aria-hidden />}</button>
      <Menu label={`Aksi lain ${s.name}`} items={[
        { label: 'Periksa sekarang', icon: IconRefresh, onSelect: () => check.mutateAsync() },
        { label: 'Agen', icon: IconCpu, onSelect: () => navigate(`/agen/${s.id}`) },
        { label: 'Kredensial', icon: IconKey, onSelect: () => navigate(`/server?tab=kredensial&q=${encodeURIComponent(s.name)}`) },
        { label: 'Kunci publik', icon: IconKey, hidden: !s.ssh_pub, onSelect: () => showText(`Pasang kunci publik: ${s.name}`, installHelp(s.username), installCommand(s.ssh_pub!, s.username)) },
        { label: 'Ubah', icon: IconWrench, onSelect: () => onEdit(s) },
        { label: 'Hapus', icon: IconTrash, danger: true, onSelect: async () => { if (await confirm(`Hapus server ${s.name} beserta metrik dan peringatannya?`, 'Hapus')) await remove.mutateAsync(); } }
      ]} />
    </div>
  );
}

/** "Linux 6.8.0-106-generic x86_64 | Ubuntu 24.04.4 LTS | cpu=2 | ram_mb=3915 | up ..." diringkas jadi nama sistem + baris kecil. Bentuk lain ditampilkan apa adanya. */
export function systemSummary(info: string): { name: string; detail: string } {
  const parts = info.split('|').map((p) => p.trim()), kernel = /^Linux\s+(\S+)/.exec(parts[0] ?? '')?.[1];
  if (!kernel || !parts[1]) return { name: info || '-', detail: '' };
  const cpu = /\bcpu=(\d+)/.exec(info)?.[1], ram = /\bram_mb=(\d+)/.exec(info)?.[1];
  return { name: parts[1], detail: [kernel, cpu && `${cpu} CPU`, ram && `${(Number(ram) / 1024).toFixed(1).replace('.', ',')} GB`].filter(Boolean).join(' · ') };
}

const STATUS_RANK: Record<string, number> = { 'tidak terjangkau': 0, peringatan: 1, belum: 2, ok: 3 };
const STATUS_OPTIONS: Array<[string, string]> = [['', 'Semua status'], ['tidak terjangkau', 'Tidak terjangkau'], ['peringatan', 'Peringatan'], ['ok', 'Sehat'], ['belum', 'Belum diperiksa']];

function ServerList() {
  const query = useQuery(q.servers()), [search, setSearch] = useState(''), [status, setStatus] = useState(''), [kind, setKind] = useState('');
  const [dialog, setDialog] = useState<'baru' | Server | null>(null);   // null = tertutup, 'baru' = server baru, Server = ubah
  const close = () => setDialog(null), needle = search.trim().toLowerCase(), filtered = !!(needle || status || kind);
  const match = (s: Server) => (!needle || `${s.name} ${s.host} ${s.username} ${s.os_info}`.toLowerCase().includes(needle))
    && (!status || s.last_status === status) && (!kind || s.playground === (kind === 'playground'));
  const total = query.data?.length ?? 0, shown = query.data?.filter(match).length ?? 0;
  const columns = (onEdit: (s: Server) => void): Array<Column<Server>> => [
    { id: 'name', header: 'Server', sort: (s) => s.name, cell: (s) => <><b>{s.name}</b> {s.playground && <Badge tone="acc">playground</Badge>}<div className="lbl mono">{s.username}@{s.host}:{s.port}</div></> },
    { id: 'status', header: 'Status', sort: (s) => STATUS_RANK[s.last_status] ?? 2, cell: (s) => <><ServerStatusBadge status={s.last_status} /><div className="lbl">{s.last_seen ? `terakhir terlihat ${ago(s.last_seen)}` : 'belum pernah terlihat'}</div>{s.agent_down && <Badge tone="warn" to={`/agen/${s.id}`}>agen mati</Badge>}{s.agent_pending && <Badge tone="mute" to={`/agen/${s.id}`}>agen belum terpasang</Badge>}</> },
    { id: 'os', header: 'Sistem', sort: (s) => systemSummary(s.os_info).name, cell: (s) => { const o = systemSummary(s.os_info); return <span title={s.os_info}>{o.name}{o.detail && <div className="lbl mono">{o.detail}</div>}</span>; } },
    { id: 'key', header: 'Akses', sort: (s) => (s.has_ssh_key ? 'kunci tersimpan' : s.key_path || 'tanpa kunci'), cell: (s) => <span className="lbl">{s.has_ssh_key ? 'kunci tersimpan' : s.key_path ? `kunci: ${s.key_path}` : 'tanpa kunci (ssh bawaan)'}</span> },
    { id: 'act', header: 'Aksi', className: 'act-col', cell: (s) => <ServerActions s={s} onEdit={onEdit} /> }
  ];
  return (
    <>
      {total > 0 && <div style={{ marginBottom: 16 }}><AgentFleet /></div>}
      <div className="datacard">
        <div className="databar">
          <h1>Server{query.data && <span className="count">{filtered ? `${shown}/${total}` : total}</span>}</h1>
          <label className="searchbox"><IconSearch size={14} aria-hidden /><input type="search" aria-label="Cari server" placeholder="Cari nama, alamat, atau sistem..." value={search} onChange={(e) => setSearch(e.target.value)} /></label>
          <select aria-label="Filter status" className={status ? 'on' : ''} value={status} onChange={(e) => setStatus(e.target.value)}>{STATUS_OPTIONS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
          <select aria-label="Filter jenis" className={kind ? 'on' : ''} value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Semua jenis</option><option value="playground">Playground</option><option value="produksi">Bukan playground</option></select>
          {filtered && <Button icon={IconClose} onClick={() => { setSearch(''); setStatus(''); setKind(''); }}>Reset</Button>}
          <div className="grow" />
          <Button primary icon={IconPlus} onClick={() => setDialog('baru')}>Tambah server</Button>
        </div>
        <Async query={query}>{(servers) => servers.length ? (
          <DataGrid label="Daftar server" rows={servers.filter(match)} columns={columns(setDialog)} rowKey={(s) => s.id}
            storageKey="aiops.server.size" defaultSort={{ id: 'status', dir: 'asc' }} resetKey={`${needle}|${status}|${kind}`} empty="Tidak ada server yang cocok dengan pencarian atau filter." />
        ) : <Empty>Belum ada server. Tekan "Tambah server" di kanan atas. Belum punya kunci SSH? Buka <Link to="/panduan?bagian=kunci">panduan menambah server</Link>.</Empty>}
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
      <Tabs value={tab} onChange={(t) => setParams(t === 'server' ? {} : { tab: t })} tabs={[{ id: 'server', label: 'Server' }, { id: 'kredensial', label: rotation ? `Kredensial (${rotation} perlu diganti)` : 'Kredensial' }]} />
      {tab === 'server' ? <ServerList /> : <VaultTab initialSearch={params.get('q') ?? ''} />}
    </>
  );
}
