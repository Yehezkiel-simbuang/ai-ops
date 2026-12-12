// Chat per server: satu sesi per server, dijaga model audit. Perintah baca berjalan otomatis, perubahan menunggu persetujuan,
// dan sesi yang dihentikan penjaga terkunci (mulai sesi baru untuk lanjut).
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { q, useAction } from '@/api/queries';
import type { ChatCommand, ChatDetail, Server } from '@/api/types';
import { Async } from '@/components/ui/Async';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Empty, Hint, Item, List, PageHead } from '@/components/ui/Layout';
import { IconBack, IconBad, IconBan, IconCheck, IconEye, IconHistory, IconLock, IconReset, IconSearch, IconSend, IconShield, IconSpark, IconStop, IconWrench, type IconType } from '@/components/icons';
import { post } from '@/lib/api';
import { dateTime, fmt } from '@/lib/format';
import { CommandExplain } from '@/components/CommandExplain';

const CLASS_BADGE: Record<string, [Tone, IconType, string]> = { read: ['mute', IconEye, 'baca'], change: ['warn', IconWrench, 'ubah'] };
const STATUS: Record<string, [Tone, string]> = { done: ['ok', 'selesai'], failed: ['bad', 'gagal'], running: ['acc', 'berjalan'], rejected: ['mute', 'ditolak'], denied: ['warn', 'ditahan penjaga'], halted: ['bad', 'menghentikan sesi'], approved: ['acc', 'disetujui'], pending_approval: ['warn', 'menunggu persetujuan'] };

function CommandCard({ c, readOnly = false }: { c: ChatCommand; readOnly?: boolean }) {
  const [reason, setReason] = useState('');
  const invalidate = [['chat']];
  const [sure, setSure] = useState(false), risky = c.audit_verdict === 'warn';
  const approve = useAction(() => post(`/api/chat-commands/${c.id}/approve`, risky ? { acknowledged: true } : undefined), { success: 'Perintah dijalankan', invalidate });
  const reject = useAction(() => post(`/api/chat-commands/${c.id}/reject`, { reason }), { success: 'Perintah ditolak', invalidate });
  const [cTone, CIcon, cLabel] = CLASS_BADGE[c.class] ?? ['bad', IconBan, 'diblokir'] as [Tone, IconType, string];
  const [sTone, sLabel] = STATUS[c.status] ?? ['mute', c.status];
  const waiting = c.status === 'pending_approval' && !readOnly;
  return (
    <div className={`card${waiting ? ' wait' : ''}${c.status === 'halted' || (risky && waiting) ? ' halt' : ''}`}>
      <div className="hd">
        <Badge tone={cTone} icon={CIcon}>{cLabel}</Badge>
        <Badge tone={sTone} icon={waiting ? IconLock : undefined}>{sLabel}</Badge>
        {c.audit_verdict && <Badge tone={c.audit_verdict === 'allow' ? 'ok' : c.audit_verdict === 'deny' ? 'warn' : 'bad'} icon={IconShield}>audit: {c.audit_verdict === 'warn' ? 'peringatan keras' : c.audit_verdict}</Badge>}
        <span className="lbl">#{c.id}</span>
      </div>
      <div className="bd">
        {c.purpose && <div className="thought">{c.purpose}</div>}
        <pre className="cmd">{c.command}</pre>
        <CommandExplain explain={c.explain} open={waiting} />
        {c.audit_reason && c.audit_verdict !== 'allow' && !(risky && waiting) && <div className="lbl">Penjaga: {c.audit_reason}</div>}
        {waiting && risky && (
          <div className="lbl" role="alert" style={{ color: 'var(--bad)' }}>
            <b>Peringatan:</b> penjaga audit menilai perintah ini berbahaya atau di luar permintaan Anda{c.audit_reason ? ` (${c.audit_reason})` : ''}. Bila memang ini kebutuhan Anda, Anda boleh melanjutkan, tetapi dampaknya bisa permanen dan tidak bisa dibatalkan dari sini. Pastikan sudah ada cadangan.
            <label className="checkline"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} aria-label="Saya paham risikonya" /><span>Saya paham risikonya dan ini memang yang saya inginkan.</span></label>
          </div>
        )}
        {waiting && (
          <div className="row">
            <Button primary icon={IconCheck} disabled={risky && !sure} onClick={() => approve.mutateAsync()}>{risky ? 'Setujui meski berisiko' : 'Setujui dan jalankan'}</Button>
            <Button icon={IconBan} onClick={() => reject.mutateAsync()}>Tolak</Button>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="alasan bila ditolak (opsional)" aria-label="Alasan penolakan" style={{ flex: '1 1 200px', minWidth: 0 }} />
          </div>
        )}
        {(c.stdout || c.stderr) && <details><summary>Keluaran{c.exit_code != null ? ` (exit ${c.exit_code})` : ''}</summary><pre className="out">{(c.stdout || '') + (c.stderr ? `\n[stderr]\n${c.stderr}` : '')}</pre></details>}
      </div>
    </div>
  );
}

/** Pesan dan perintah digabung berurutan menurut waktu. */
export function timeline(d: Pick<ChatDetail, 'messages' | 'commands'>) {
  return [
    ...d.messages.map((m) => ({ ts: m.ts, key: `m${m.id}`, message: m })),
    ...d.commands.map((c) => ({ ts: c.ts, key: `c${c.id}`, command: c }))
  ].sort((a, b) => a.ts - b.ts);
}

function ChatBody({ serverId, d }: { serverId: number; d: ChatDetail }) {
  const s = d.session, halted = s.status === 'halted', busy = s.status === 'running', waiting = s.status === 'waiting_approval';
  const [text, setText] = useState(''), end = useRef<HTMLDivElement>(null);
  const invalidate = [['chat']];
  const send = useAction((content: string) => post(`/api/chats/${s.id}/messages`, { content }), { invalidate, onSuccess: () => setText('') });
  const stop = useAction(() => post(`/api/chats/${s.id}/stop`), { invalidate });
  const fresh = useAction(() => post(`/api/servers/${serverId}/chat/new`), { success: 'Sesi baru dimulai', invalidate });
  const resume = useAction(() => post(`/api/chats/${s.id}/resume`), { success: 'Sesi dilanjutkan; perintahnya menunggu keputusan Anda', invalidate });
  const items = timeline(d);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'end' }); }, [items.length, s.status]);
  const missing = !d.roles.chat || !d.roles.audit;
  const submit = () => { const t = text.trim(); if (t && !send.isPending) send.mutate(t); };
  return (
    <div className="chat">
      {missing && <Hint icon={IconBad}><span>Peran {!d.roles.chat && 'Chat'}{!d.roles.chat && !d.roles.audit && ' dan '}{!d.roles.audit && 'Audit'} belum diatur. <Link to="/pengaturan">Atur di Pengaturan</Link>. Chat tidak berjalan tanpa penjaga audit.</span></Hint>}
      {halted && <Hint icon={IconBad}><span><b>Sesi dihentikan penjaga audit.</b> {s.halt_reason} Sesi ini terkunci; mulai sesi baru untuk melanjutkan.</span></Hint>}
      {halted && d.resumable && (
        <div className="row">
          <Button icon={IconCheck} onClick={() => resume.mutateAsync()}>Lanjutkan sebagai peringatan keras</Button>
          <span className="lbl">Penilaian penjaga ini dari model, bukan aturan pasti. Perintahnya tidak langsung jalan: Anda tetap harus menegaskan risikonya.</span>
        </div>
      )}
      <div className="log" aria-live="polite">
        {items.length ? items.map((e) => ('message' in e
          ? <div key={e.key} className={`msg ${e.message.role}${e.message.text.startsWith('Sesi dihentikan oleh') ? ' sys' : ''}`}>{e.message.text}</div>
          : <CommandCard key={e.key} c={e.command!} />))
          : <Empty>Tanya apa saja tentang server ini. Saya membaca langsung dari server bila perlu.</Empty>}
        {busy && <div className="lbl">Asisten sedang bekerja...</div>}
        <div ref={end} />
      </div>
      <div className="compose">
        <textarea value={text} disabled={halted || busy || waiting || missing} onChange={(e) => setText(e.target.value)} aria-label="Pesan"
          placeholder={halted ? 'Sesi terkunci' : waiting ? 'Putuskan perintah yang menunggu persetujuan dulu' : 'Tulis pertanyaan; Enter untuk kirim, Shift+Enter baris baru'}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }} />
        <Button primary icon={IconSend} disabled={halted || busy || waiting || missing || !text.trim()} onClick={submit}>Kirim</Button>
        {(busy || waiting) && <Button icon={IconStop} onClick={() => stop.mutateAsync()}>Hentikan</Button>}
        <Button icon={IconReset} onClick={() => fresh.mutateAsync()}>Sesi baru</Button>
      </div>
      <div className="lbl">Token terpakai sesi ini {fmt(s.tokens)} | perintah ditahan penjaga {s.denies} dari 3</div>
    </div>
  );
}

const SESSION_BADGE: Record<string, [Tone, string]> = { halted: ['bad', 'terkunci penjaga'], closed: ['mute', 'ditutup'], idle: ['ok', 'aktif'], running: ['acc', 'berjalan'], waiting_approval: ['warn', 'menunggu persetujuan'] };

/** Satu sesi lama dibaca apa adanya (hanya baca): percakapan, perintah, vonis audit, dan alasan penguncian. */
function Past({ sid, onBack, onContinued }: { sid: string; onBack: () => void; onContinued: () => void }) {
  const query = useQuery(q.chatSession(sid));
  const carry = useAction(() => post(`/api/chats/${sid}/continue`), { success: 'Sesi baru dimulai dengan ringkasan', invalidate: [['chat']], onSuccess: onContinued });
  return (
    <Async query={query}>{(d) => {
      const [tone, label] = SESSION_BADGE[d.session.status] ?? ['mute', d.session.status];
      return (
        <div className="chat">
          <div className="row"><Button icon={IconBack} onClick={onBack}>Kembali ke riwayat</Button><Button primary icon={IconReset} disabled={carry.isPending} onClick={() => carry.mutateAsync()}>Sesi baru dengan ringkasan</Button><Badge tone={tone}>{label}</Badge><span className="lbl">{dateTime(d.session.created)} | token {fmt(d.session.tokens)}</span></div>
          {d.session.status === 'halted' && <Hint icon={IconBad}><span><b>Sesi ini dihentikan penjaga audit.</b> {d.session.halt_reason} Sesi terkunci tidak bisa dilanjutkan; <b>Sesi baru dengan ringkasan</b> membuka sesi baru berisi ringkasan percakapan ini, tanpa perintah yang diblokir.</span></Hint>}
          <div className="log">
            {timeline(d).map((e) => ('message' in e
              ? <div key={e.key} className={`msg ${e.message.role}${e.message.text.startsWith('Sesi dihentikan oleh') ? ' sys' : ''}`}>{e.message.text}</div>
              : <CommandCard key={e.key} c={e.command!} readOnly />))}
          </div>
        </div>
      );
    }}</Async>
  );
}

/** Daftar sesi lama satu server, terbaru dulu. */
function History({ serverId, onOpen }: { serverId: number; onOpen: (sid: string) => void }) {
  const query = useQuery(q.chatHistory(serverId));
  return (
    <Async query={query}>{(list) => list.length
      ? <List>{list.map((s) => {
        const [tone, label] = SESSION_BADGE[s.status] ?? ['mute', s.status];
        return (
          <Item key={s.id} title={s.preview || '(tanpa pesan)'} accent={s.status === 'halted' ? 'bad' : undefined}
            sub={[`${dateTime(s.created)} | ${s.messages} pesan, ${s.commands} perintah | token ${fmt(s.tokens)}`, s.status === 'halted' ? `Alasan: ${s.halt_reason}` : '']}>
            <Badge tone={tone} icon={s.status === 'halted' ? IconLock : undefined}>{label}</Badge>
            <Button icon={IconEye} onClick={() => onOpen(s.id)}>Buka</Button>
          </Item>
        );
      })}</List>
      : <Empty>Belum ada sesi lama untuk server ini.</Empty>}</Async>
  );
}

function Detail({ id }: { id: number }) {
  const query = useQuery(q.chat(id)), servers = useQuery(q.servers());
  const [riwayat, setRiwayat] = useState(false), [past, setPast] = useState<string | null>(null);
  const name = servers.data?.find((x) => x.id === id)?.name ?? `server ${id}`;
  return (
    <>
      <div className="chat-head">
        <h1><IconSpark size={18} aria-hidden />{`Chat: ${name}`}</h1>
        <div className="grow" />
        <Button icon={IconHistory} aria-pressed={riwayat} onClick={() => { setRiwayat(!riwayat); setPast(null); }}>{riwayat ? 'Kembali ke chat' : 'Riwayat'}</Button>
        <Link to="/chat" className="chat-back">Semua server</Link>
      </div>
      {!riwayat ? <Async query={query}>{(d) => <ChatBody serverId={id} d={d} />}</Async>
        : past ? <Past sid={past} onBack={() => setPast(null)} onContinued={() => { setPast(null); setRiwayat(false); }} />
        : <History serverId={id} onOpen={setPast} />}
    </>
  );
}

const RECENT_KEY = 'aiops.chat.recent';
const readRecent = (): number[] => { try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x) => Number.isInteger(x)) : []; } catch { return []; } };
const DOT: Record<string, string> = { ok: 'ok', peringatan: 'warn', 'tidak terjangkau': 'bad', belum: 'mute' };

/** Daftar server di kiri: cari, titik status, dan yang terakhir dibuka di atas. */
function ServerPicker({ servers, current }: { servers: Server[]; current: number | null }) {
  const [search, setSearch] = useState(''), [recent, setRecent] = useState<number[]>(readRecent);
  useEffect(() => {
    if (current === null) return;
    const next = [current, ...readRecent().filter((x) => x !== current)].slice(0, 20); setRecent(next);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)); } catch { /* tanpa penyimpanan: urutan tidak diingat */ }
  }, [current]);
  const rank = (id: number) => { const i = recent.indexOf(id); return i < 0 ? 99 : i; };
  const needle = search.trim().toLowerCase();
  const list = servers.filter((s) => !needle || `${s.name} ${s.host}`.toLowerCase().includes(needle)).sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name));
  return (
    <aside className="chat-side" aria-label="Daftar server">
      <label className="searchbox"><IconSearch size={14} aria-hidden /><input type="search" aria-label="Cari server" placeholder="Cari server..." value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <nav>
        {list.map((s) => (
          <Link key={s.id} to={`/chat/${s.id}`} className={s.id === current ? 'on' : ''} aria-current={s.id === current ? 'page' : undefined}>
            <span className={`dot ${DOT[s.last_status] ?? 'mute'}`} aria-hidden /><span className="nm"><b>{s.name}</b><small>{s.username}@{s.host}</small></span>
          </Link>
        ))}
        {!list.length && <div className="lbl" style={{ padding: 10 }}>Tidak ada server yang cocok.</div>}
      </nav>
    </aside>
  );
}

export function ChatPage() {
  const param = useParams().id, servers = useQuery(q.servers()), current = param ? Number(param) : null;
  return (
    <div className={`chatshell${current !== null ? ' has-sel' : ''}`}>
      <Async query={servers}>{(list) => list.length ? <ServerPicker servers={list} current={current} /> : <Empty>Belum ada server. Tambahkan di menu Server.</Empty>}</Async>
      <main className="chat-main">
        {current !== null ? <Detail key={current} id={current} /> : (
          <>
            <PageHead title="Chat per server" icon={IconSpark} />
            <Hint icon={IconShield}><span>Pilih server di sebelah kiri untuk mulai. Tiap server punya sesi chat sendiri. Setiap perintah yang diusulkan asisten dinilai dulu oleh model audit; yang berbahaya atau keluar konteks langsung menghentikan sesi.</span></Hint>
          </>
        )}
      </main>
    </div>
  );
}
