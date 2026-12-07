// Panel kanan (tema gelap), bertumpuk: laporan analisis AI (korelasi antar-server), pemeriksaan layanan lintas server, lalu riwayat peringatan selesai
// dan arti tingkat yang bisa dilipat.
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { q, useAction } from '@/api/queries';
import type { FleetCheck } from '@/api/types';
import { Async } from '@/components/ui/Async';
import { Empty } from '@/components/ui/Layout';
import { IconSpark } from '@/components/icons';
import { post } from '@/lib/api';
import { ago } from '@/lib/format';
import { LEVELS, LEVEL_TEXT } from './fleetLogic';
import { GemLevel } from './fleetParts';
import { MEANING } from '@/lib/levels';

function Correlation({ openCount }: { openCount: number }) {
  const query = useQuery(q.fleetCorrelation());
  const run = useAction(() => post('/api/fleet/correlate'), { invalidate: [['fleet', 'correlation']], success: 'Korelasi diperbarui' });
  return (
    <section className="gai gpanel" aria-label="Laporan analisis AI">
      <div className="gai-hd">
        <h3><IconSpark size={16} aria-hidden />Laporan analisis AI (korelasi lintas server)</h3>
        <span className="gai-when">{query.data?.ts ? `Terakhir: ${ago(query.data.ts)}` : 'Belum pernah dibuat'}</span>
      </div>
      <Async query={query}>{(d) => {
        if (!d.report) return <Empty>Belum ada korelasi. Tekan <b>Buat korelasi</b> untuk meminta AI mencari apakah beberapa peringatan berasal dari satu sumber. Ini memakai token model.</Empty>;
        let n = 0;
        return (
          <>
            {d.report.summary && <p className="gai-lead">{d.report.summary}</p>}
            {d.report.chains.length > 0
              ? d.report.chains.map((c, i) => (
                <div key={i} className="gai-chain">
                  <div className="gai-item lv-critical"><h4>{++n}. Akar masalah <code>[{c.source}]</code></h4><p>{c.cause}</p></div>
                  {c.affected.map((a) => <div key={a.server} className="gai-item lv-major"><h4>{++n}. Dampak berantai <code>[{a.server}]</code></h4><p>{a.effect}</p></div>)}
                </div>))
              : <p className="lbl">Model tidak menemukan hubungan sebab-akibat antar-server dari peringatan yang ada.</p>}
            {d.report.steps.length > 0 && <><h4 className="gai-sub">Urutan pemulihan yang disarankan</h4><ol className="gsteps">{d.report.steps.map((s, i) => <li key={i}>{s}</li>)}</ol></>}
            <p className="lbl">Ini dugaan AI dari peringatan yang sedang aktif, bukan fakta. Periksa buktinya di tiap server sebelum bertindak.</p>
          </>
        );
      }}</Async>
      <button type="button" className="gbtn violet" disabled={run.isPending || openCount === 0} onClick={() => run.mutateAsync()} title={openCount === 0 ? 'Tidak ada peringatan aktif' : 'Memanggil model AI dan memakai token'}>{run.isPending ? 'Menganalisis...' : query.data?.report ? 'Perbarui' : 'Buat korelasi'}</button>
    </section>
  );
}

const CHECK_CLS: Record<string, [string, string]> = { crit: ['lv-critical', 'Critical'], warn: ['lv-major', 'Major'], minor: ['lv-minor', 'Minor'], ok: ['lv-ok', 'Normal'] };
const SHOW = 8;
function CheckRow({ c }: { c: FleetCheck }) {
  const [cls, label] = CHECK_CLS[c.status] ?? ['lv-none', 'Belum diperiksa'];
  return (
    <div className={`gsvc ${cls}`}>
      <div className="grow">
        <div className="gsvc-top"><b>{c.name}</b><Link to={`/monitor/${c.server_id}`} className="gsrv">— {c.server_name}</Link></div>
        {c.status !== 'ok' && c.detail && <p className="lbl">{c.detail}</p>}
      </div>
      <span className="gst">{label}</span>
    </div>
  );
}
function Services() {
  const query = useQuery(q.fleetChecks());
  const [all, setAll] = useState(false);
  return (
    <section className="gsvcs gpanel" aria-label="Pemeriksaan layanan">
      <Async query={query}>{({ checks }) => {
        const bad = checks.filter((c) => c.status !== 'ok');
        if (!checks.length) return <><h3>Pemeriksaan layanan di dalam server</h3><Empty>Belum ada pemeriksaan layanan. Tambahkan di halaman rinci sebuah server.</Empty></>;
        const rows = all ? checks : checks.slice(0, SHOW);
        return (
          <>
            <div className="gsvcs-hd">
              <div><h3>Pemeriksaan layanan di dalam server</h3><p className="lbl">Status terakhir dari pemeriksaan internal tiap server</p></div>
              <span className={`gsum${bad.length ? '' : ' ok'}`}>{checks.length} pemeriksaan • {bad.length ? `${bad.length} tidak normal` : 'semua normal'}</span>
            </div>
            {rows.map((c) => <CheckRow key={c.id} c={c} />)}
            {checks.length > SHOW && <button type="button" className="glink" onClick={() => setAll(!all)}>{all ? 'Ringkas daftar' : `Tampilkan semua (${checks.length})`}</button>}
            <p className="lbl">Batas peringatan diatur di <Link to="/standar">Standar pemantauan</Link> dan berlaku untuk semua server.</p>
          </>
        );
      }}</Async>
    </section>
  );
}

function History() {
  const query = useQuery(q.fleetAlerts('resolved'));
  return (
    <details className="gfold gpanel">
      <summary>Riwayat peringatan selesai</summary>
      <Async query={query}>{({ alerts }) => (
        <div className="gfold-body">
          <p className="lbl">{alerts.length ? `${alerts.length} peringatan terakhir yang sudah selesai. Waktu menunjukkan kapan pertama terdeteksi.` : ''}</p>
          {alerts.length ? alerts.map((a) => (
            <div key={a.id} className="gsvc lv-ok"><div className="grow"><div className="gsvc-top"><GemLevel level={a.level} /><Link to={`/monitor/${a.server_id}`} className="gsrv">{a.server_name}</Link></div><b>{a.title}</b><p className="lbl">terdeteksi {ago(a.ts)}</p></div><span className="gst">Selesai</span></div>
          )) : <Empty>Belum ada peringatan yang selesai.</Empty>}
        </div>
      )}</Async>
    </details>
  );
}

function Legend() {
  return (
    <details className="gfold gpanel">
      <summary>Arti tingkat</summary>
      <div className="gfold-body glegend">
        {LEVELS.map((l) => <p key={l}><GemLevel level={l} /> <span><b>{LEVEL_TEXT[l].tagline}.</b> {LEVEL_TEXT[l].hint}. <em>{MEANING[l]}</em></span></p>)}
        <p className="lbl plain"><Link to="/standar">Batas tiap tingkat diatur di Standar pemantauan</Link> dan berlaku untuk semua server.</p>
      </div>
    </details>
  );
}

export function FleetSide({ openCount }: { openCount: number }) {
  return (
    <aside className="gside" aria-label="Panel samping">
      <Correlation openCount={openCount} />
      <Services />
      <History />
      <Legend />
    </aside>
  );
}
