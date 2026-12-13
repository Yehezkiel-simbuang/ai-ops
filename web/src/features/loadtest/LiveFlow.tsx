// Diagram langsung selama uji berjalan (dan putar ulang sesudahnya): garis bergerak antar komponen dan pemakaian CPU nyata tiap kontainer.
// Angka berasal dari sampel docker stats yang diambil server tiap ±5 detik, bukan simulasi. Kecepatan garis mengikuti jumlah pengguna virtual tahap
// yang sedang berjalan; laju request terukur (req/dtk) baru ada setelah tahap selesai dan dilaporkan runner, jadi tidak ditampilkan di sini.
import { Button } from '@/components/ui/Button';
import { IconPause, IconPlay, IconReset } from '@/components/icons';
import { SPEEDS, usePlayback } from './playback';
import { ArchitectureDiagram, Legend } from './ArchitectureView';
import type { Architecture, Live } from './types';
import { t } from '@/i18n';

const STALE_S = 20;   // sampel lebih tua dari ini: ada yang tertunda, beri tahu

export function LiveFlow({ arch, live, now = Date.now() }: { arch: Architecture; live: Live | null | undefined; now?: number }) {
  const age = live ? Math.max(0, Math.round((now - live.at) / 1000)) : null;
  return (
    <div className="stack">
      <p className="lbl" role="status">
        {live
          ? t('loadtest.live.stage', { n: live.stageIdx + 1, vus: live.vus != null ? t('loadtest.live.vus', { vus: live.vus, max: live.maxVus }) : '', age: age ?? '', stale: age != null && age > STALE_S ? t('loadtest.live.stale') : '' })
          : t('loadtest.live.waiting')}
      </p>
      <ArchitectureDiagram boxes={arch.current} edges={arch.edges} label={t('loadtest.live.label')} live={live ?? null} />
      {live?.host && <p className="lbl">{t('loadtest.live.host', { cpu: Math.round(live.host.cpu * 100), cores: live.host.cores, mem: live.host.mem != null ? t('loadtest.live.hostMem', { p: Math.round(live.host.mem * 100) }) : '' })}</p>}
      <Legend />
      <p className="lbl">{t('loadtest.live.note')}</p>
    </div>
  );
}

/** Putar ulang uji yang sudah selesai: bingkai dari sampel tersimpan (CPU nyata tiap kontainer), diputar dengan tombol, penggeser waktu, dan kecepatan. */
export function LiveReplay({ arch, frames }: { arch: Architecture; frames: Live[] }) {
  const pb = usePlayback(frames.length, `${frames.length}:${frames[0]?.at ?? 0}`);   // kunci stabil: data yang diambil ulang tidak mengulang dari awal
  const f = frames[pb.index], t0 = frames[0]?.at ?? 0;
  if (!f) return null;
  const sec = Math.round((f.at - t0) / 1000), total = Math.round(((frames[frames.length - 1]?.at ?? t0) - t0) / 1000);
  return (
    <div className="stack">
      <p className="lbl" role="status">{t('loadtest.replay.status', { n: f.stageIdx + 1, vus: f.vus != null ? t('loadtest.replay.vus', { vus: f.vus }) : '', sec, total })}</p>
      <ArchitectureDiagram boxes={arch.current} edges={arch.edges} label={t('loadtest.replay.label')} live={f} />
      <div className="playbar">
        <Button icon={pb.playing ? IconPause : IconPlay} aria-label={pb.playing ? t('loadtest.replay.pause') : t('loadtest.replay.play')} onClick={pb.toggle}>{pb.playing ? t('loadtest.replay.pause') : t('loadtest.replay.play')}</Button>
        <Button icon={IconReset} aria-label={t('loadtest.replay.restart')} onClick={pb.restart} />
        <input type="range" min={0} max={frames.length - 1} value={pb.index} aria-label={t('loadtest.replay.time')} onChange={(e) => pb.seek(Number(e.target.value))} />
        <span className="mono lbl" style={{ minWidth: 70 }}>{pb.index + 1}/{frames.length}</span>
        <select aria-label={t('loadtest.replay.speed')} value={pb.speed} onChange={(e) => pb.setSpeed(Number(e.target.value))}>{SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}</select>
      </div>
      <p className="lbl">{t('loadtest.replay.note')}</p>
    </div>
  );
}
