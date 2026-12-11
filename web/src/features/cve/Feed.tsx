// CVE terbaru: server mana yang perlu di-patch, dan pemberitahuan keamanan Ubuntu terbaru. Data diperbarui server tiap 6 jam.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction } from '@/api/queries';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Empty, Item, List, Note, Section } from '@/components/ui/Layout';
import { IconAlert, IconBell, IconRefresh, IconServer } from '@/components/icons';
import { post } from '@/lib/api';
import { ago, dateStr } from '@/lib/format';
import { cveQ } from './queries';
import type { CveFeed, FeedServer } from './types';

function ServerCard({ s }: { s: FeedServer }) {
  const [tone, text] = s.exploited.length ? (['bad', 'Patch segera'] as const) : s.notices ? (['warn', 'Perlu patch'] as const) : s.checked ? (['ok', 'Tidak ada yang tertunda'] as const) : (['mute', 'Belum bisa dinilai'] as const);
  const pkgs = s.packages.slice(0, 4).map((p) => `${p.name}: ${p.installed} -> ${p.fixed}`);
  const sub = [
    `${s.host}${s.release ? ` | ${s.release}` : ''}${s.checked ? ` | diperiksa ${ago(s.checked)}` : ''}`,
    ...(s.notices ? [`${s.packages.length} paket, ${s.cves} CVE${s.reboot ? ' | butuh reboot (kernel)' : ''}`] : []),
    ...pkgs, ...(s.packages.length > pkgs.length ? [`+${s.packages.length - pkgs.length} paket lain`] : []),
    ...(s.exploited.length ? [`Sedang dieksploitasi: ${s.exploited.slice(0, 4).join(', ')}`] : []), ...(s.note ? [s.note] : [])
  ];
  return (
    <Item title={s.name} sub={sub} accent={s.exploited.length ? 'critical' : s.notices ? 'major' : undefined}>
      <Badge tone={tone}>{text}</Badge>
      {s.notices > 0 && <Badge tone="acc" to={`/patch/${s.server_id}`}>Buka halaman patch</Badge>}
    </Item>
  );
}

function Notices({ d }: { d: CveFeed }) {
  const mine = d.notices.filter((n) => n.affected.length);
  const [only, setOnly] = useState(mine.length > 0);
  const list = only ? mine : d.notices;
  return (
    <>
      <div className="chips" style={{ marginBottom: 10 }}>
        <button type="button" aria-pressed={only} onClick={() => setOnly(true)}>Menimpa server saya ({mine.length})</button>
        <button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>Semua terbaru ({d.notices.length})</button>
      </div>
      {list.length ? (
        <div className="tbl-wrap"><table className="tbl" aria-label="Pemberitahuan keamanan terbaru">
          <thead><tr><th>Terbit</th><th>Pemberitahuan</th><th>CVE</th><th>Server terdampak</th></tr></thead>
          <tbody>{list.slice(0, 50).map((n) => (
            <tr key={`${n.id}-${n.release}`}>
              <td className="mono" style={{ whiteSpace: 'nowrap' }}>{dateStr(n.published)}</td>
              <td><a href={`https://ubuntu.com/security/notices/${n.id}`} target="_blank" rel="noreferrer">{n.id}</a> {n.title}<div className="lbl">{n.release}</div></td>
              <td>
                {n.cves.slice(0, 3).map((c) => <div key={c} className="mono"><Link to={`/cve/${c}`}>{c}</Link></div>)}
                {n.cveTotal > 3 && <div className="lbl">+{n.cveTotal - 3} lagi</div>}
                {n.exploited.length > 0 && <Badge tone="bad" icon={IconAlert}>dieksploitasi</Badge>}
              </td>
              <td>{n.affected.length ? n.affected.map((a) => <div key={a.server_id}><Link to={`/patch/${a.server_id}`}>{a.name}</Link></div>) : <span className="lbl">tidak ada</span>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : <Empty>Belum ada pemberitahuan.</Empty>}
    </>
  );
}

export function Feed() {
  const client = useQueryClient();
  const feed = useQuery({ ...cveQ.feed(), refetchInterval: (query) => (query.state.data?.running ? 3000 : false) });
  const update = useAction(() => post('/api/cve-feed/refresh'), { success: 'Pembaruan berjalan; halaman ini terisi sendiri', onSuccess: () => { void client.invalidateQueries({ queryKey: ['cve', 'feed'] }); } });
  return (
    <Async query={feed}>{(d) => (
      <>
        <Section title="Server yang perlu di-patch" icon={IconServer}>
          <div className="row" style={{ marginBottom: 10 }}>
            <span className="lbl">{d.running ? 'Sedang mengambil data (pertama kali bisa 1-2 menit)...' : d.synced ? `Data Ubuntu diperbarui ${ago(d.synced)}` : 'Data belum pernah diambil'}</span>
            <div className="grow" />
            <Button icon={IconRefresh} onClick={() => update.mutateAsync()} disabled={d.running || update.isPending}>Perbarui sekarang</Button>
          </div>
          {d.error && <p className="err" role="alert">Sebagian data tidak terambil ({d.error}). Yang ditampilkan bisa jadi belum lengkap.</p>}
          {d.servers.length ? <List>{d.servers.map((s) => <ServerCard key={s.server_id} s={s} />)}</List> : <Empty>Belum ada server terdaftar.</Empty>}
          <Note>Yang dihitung: pemberitahuan keamanan Ubuntu {d.since ? `sejak ${dateStr(d.since)}` : 'terbaru'} yang perbaikannya sudah tersedia. Tambalan yang tertinggal dari sebelum tanggal itu terlihat di halaman patch tiap server (butuh agen), dan CVE yang belum ada perbaikannya dipantau lewat kotak Cek di atas.</Note>
        </Section>
        <Section title="Pemberitahuan keamanan terbaru" icon={IconBell}><Notices key={d.synced ?? 0} d={d} /></Section>
      </>
    )}</Async>
  );
}
