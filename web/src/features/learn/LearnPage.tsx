// Belajar: penjelasan interaktif cara kerja teknologi (Docker dulu). Pilihan topik di atas, diagram isometrik bergerak di kiri,
// panel Detail langkah / Ringkasan di kanan, dan tabel langkah dengan tombol Putar / Langkah di bawah. Statis: tidak memanggil server atau model.
import { useEffect, useId, useMemo, useState } from 'react';
import { PageHead } from '@/components/ui/Layout';
import { t } from '@/i18n';
import { parseRich } from '@/features/guide/rich';
import { IconBook } from '@/components/icons';
import { NodeIcon } from './icons3d';
import { TopicPicker } from './TopicPicker';
import { KIND_LABEL, TOPICS, type Topic } from './topics';

const RX = 68, RY = 58, OY = 34;   // jari-jari "tepi" ikon (garis dan paket berhenti di sini) dan pergeseran vertikal agar ikon tinggi tidak terpotong

/** Titik di tepi ikon `from` yang menghadap ke `to`. */
function edgePoint(from: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number } {
  const dx = to.x - from.x, cy = from.y - 24;   // pusat visual ikon (yang diperbesar) di atas titik alas
  const ddy = to.y - cy;
  if (!dx && !ddy) return from;
  const k = 1 / Math.sqrt((dx / RX) ** 2 + (ddy / RY) ** 2);
  return { x: from.x + dx * k, y: cy + ddy * k };
}

export function Diagram({ topic, cur }: { topic: Topic; cur: number }) {
  const gid = useId().replace(/:/g, '');
  const shown = Math.max(cur, 1);
  const placed = useMemo(() => topic.nodes.map((n) => ({ ...n, y: n.y + OY })), [topic]);
  const nodes = placed.filter((n) => (n.at ?? 1) <= shown);
  const byId = new Map(placed.map((n) => [n.id, n]));
  const visible = new Set(nodes.map((n) => n.id));
  const edges = useMemo(() => {
    const seen = new Set<string>();
    return topic.steps.flatMap((s, i) => { const k = [s.from, s.to].sort().join('|'); if (seen.has(k)) return []; seen.add(k); return [{ ...s, i }]; });
  }, [topic]);
  const step = cur > 0 ? topic.steps[cur - 1] : undefined;
  const dead = new Map<string, string>();   // simpul yang sudah mati atau bermasalah pada langkah ini -> tulisannya
  for (const s of topic.steps.slice(0, cur)) for (const id of s.down ?? []) dead.set(id, s.downLabel ?? t('learn.down'));
  const a0 = step ? byId.get(step.from) : undefined, b0 = step ? byId.get(step.to) : undefined;
  const a = a0 && b0 ? edgePoint(a0, b0) : undefined, b = a0 && b0 ? edgePoint(b0, a0) : undefined;
  return (
    <svg className="learn-stage" viewBox="0 0 800 400" role="img" aria-label={t('learn.diagramAria', { title: topic.title })}>
      <defs>
        <pattern id={`${gid}g`} width="48" height="24" patternUnits="userSpaceOnUse"><path d="M0 12 L24 0 M24 24 L48 12 M0 12 L24 24 M24 0 L48 12" className="learn-grid" /></pattern>
      </defs>
      <rect width="800" height="400" fill={`url(#${gid}g)`} />
      {edges.filter((e) => visible.has(e.from) && visible.has(e.to)).map((e) => {
        const p0 = byId.get(e.from)!, q0 = byId.get(e.to)!, p = edgePoint(p0, q0), q = edgePoint(q0, p0);
        const live = step && ((step.from === e.from && step.to === e.to) || (step.from === e.to && step.to === e.from));
        return <line key={`${e.from}-${e.to}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} className={`learn-edge${live ? ' live' : ''}`} />;
      })}
      {nodes.map((n) => {
        const on = step && (step.from === n.id || step.to === n.id);
        return (
          <g key={n.id} className={`learn-node${on ? ' on' : ''}${dead.has(n.id) ? ' dead' : ''}${(n.at ?? 1) === shown && (n.at ?? 1) > 1 ? ' new' : ''}`} transform={`translate(${n.x} ${n.y})`}>
            <NodeIcon name={n.icon} />
            <text y={48} textAnchor="middle" className="nl">{n.label}</text>
            {(n.sub || dead.has(n.id)) && <text y={63} textAnchor="middle" className="ns">{dead.get(n.id) ?? n.sub}</text>}
          </g>
        );
      })}
      {a && b && (
        <g key={cur} className={`learn-packet ${step!.kind}`} style={{ ['--x0' as string]: `${a.x}px`, ['--y0' as string]: `${a.y}px`, ['--x1' as string]: `${b.x}px`, ['--y1' as string]: `${b.y}px` }}>
          <circle r={9} />
        </g>
      )}
    </svg>
  );
}

function Intro({ topic }: { topic: Topic }) {
  if (!topic.problem) return null;
  return (
    <div className="learn-intro">
      <h2>{t('learn.problem')}</h2>
      <p>{topic.problem}</p>
      {topic.myths && topic.myths.length > 0 && (
        <details>
          <summary>{t('learn.myths', { n: topic.myths.length })}</summary>
          {topic.myths.map(([myth, fact]) => <div key={myth} className="learn-myth"><b>{myth}</b><span>{fact}</span></div>)}
        </details>
      )}
    </div>
  );
}

function Side({ topic, cur, showOverview, setShowOverview }: { topic: Topic; cur: number; showOverview: boolean; setShowOverview: (v: boolean) => void }) {
  const step = cur > 0 ? topic.steps[cur - 1] : undefined;
  const name = (id: string) => topic.nodes.find((x) => x.id === id)?.label ?? id;
  if (step && !showOverview) {
    return (
      <aside className="learn-side" aria-label={t('learn.stepAria')}>
        <div className="learn-side-hd"><h2>{t('learn.stepTitle')}</h2><button type="button" onClick={() => setShowOverview(true)}>{t('learn.toOverview')}</button></div>
        <div className="learn-stepno">{t('learn.stepNo', { cur, n: topic.steps.length })}</div>
        <h3>{step.title}</h3>
        <p>{step.note}</p>
        <div className={`learn-pkt ${step.kind}`}>
          <div className="top"><span className={`kind ${step.kind}`}>{KIND_LABEL[step.kind]}</span><span>{name(step.from)} → {name(step.to)}</span></div>
          <code>{step.info}</code>
          <small>{t('learn.packet', { cur, n: topic.steps.length })}{step.size ? ` · ${step.size}` : ''}</small>
        </div>
        <dl>{step.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {step.why && <section className="learn-sec"><h4>{t('learn.why')}</h4><p>{step.why}</p></section>}
        {step.real && <section className="learn-sec"><h4>{t('learn.real')}</h4><pre className="learn-real">{step.real}</pre></section>}
        {step.fail && step.fail.length > 0 && (
          <section className="learn-sec"><h4>{t('learn.fail')}</h4>
            {step.fail.map(([sign, cause]) => <div key={sign} className="learn-fail"><b>{sign}</b><span>{cause}</span></div>)}
          </section>
        )}
        {step.tryit && <section className="learn-sec"><h4>{t('learn.tryit')}</h4><pre className="learn-real">{step.tryit}</pre><small>{t('learn.tryitNote')}</small></section>}
      </aside>
    );
  }
  return (
    <aside className="learn-side" aria-label={t('learn.overviewAria')}>
      <div className="learn-side-hd"><h2>{t('learn.overview')}</h2>{step && <button type="button" onClick={() => setShowOverview(false)}>{t('learn.toStep')}</button>}</div>
      <h3>{topic.title}</h3>
      <p>{topic.overview}</p>
      <dl>{topic.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </aside>
  );
}

export function LearnPage() {
  const [tid, setTid] = useState(TOPICS[0]!.id);
  const [cur, setCur] = useState(0);            // 0 = belum mulai; n = langkah ke-n sedang tampil
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [showOverview, setShowOverview] = useState(false);
  const topic = TOPICS.find((t) => t.id === tid) ?? TOPICS[0]!;
  const n = topic.steps.length;

  useEffect(() => {
    if (!playing) return undefined;
    if (cur >= n) { setPlaying(false); return undefined; }
    const t = setTimeout(() => setCur((c) => c + 1), 2200 / speed);
    return () => clearTimeout(t);
  }, [playing, cur, n, speed]);

  const go = (c: number) => { setCur(c); setShowOverview(false); };   // berpindah langkah selalu membuka detail langkah itu
  const pick = (id: string) => { setTid(id); setCur(0); setPlaying(false); setShowOverview(false); };
  const play = () => { if (playing) { setPlaying(false); return; } if (cur >= n || cur === 0) go(1); setPlaying(true); };

  return (
    <>
      <PageHead title={t('learn.page.title')} icon={IconBook} />
      <TopicPicker topics={TOPICS} currentId={tid} onPick={pick} />
      <div className="learn">
        <section className="learn-main" aria-label={topic.title}>
          <Intro topic={topic} />
          <div className="learn-canvas"><Diagram topic={topic} cur={cur} /></div>
          {cur === 0 && <div className="learn-note" aria-live="polite">{parseRich(t('learn.hint', { sub: topic.sub.toLowerCase() }))}</div>}
          <div className="learn-flow">
            <div className="learn-ctl">
              <h2>{t('learn.flow')}</h2>
              <span className="grow" />
              <label>{t('learn.speed')} <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))} aria-label={t('learn.speed')}><option value={0.5}>0.5x</option><option value={1}>1x</option><option value={2}>2x</option></select></label>
              <button type="button" onClick={() => { setPlaying(false); go(Math.max(0, cur - 1)); }} disabled={cur === 0} aria-label={t('learn.back')}>&lt;</button>
              <button type="button" className="primary" onClick={play}>{playing ? t('learn.pause') : t('learn.play')}</button>
              <button type="button" onClick={() => { setPlaying(false); go(Math.min(n, cur + 1)); }} disabled={cur >= n}>{t('learn.step')}</button>
              <button type="button" onClick={() => { setPlaying(false); go(0); }} aria-label={t('learn.resetAria')}>{t('learn.reset')}</button>
            </div>
            <table className="learn-table">
              <thead><tr><th>{t('learn.col.no')}</th><th>{t('learn.col.kind')}</th><th>{t('learn.col.from')}</th><th>{t('learn.col.to')}</th><th>{t('learn.col.note')}</th><th>{t('learn.col.size')}</th></tr></thead>
              <tbody>
                {topic.steps.map((s, i) => (
                  <tr key={i} className={`${i + 1 === cur ? 'cur' : ''}${i + 1 > cur ? ' later' : ''}`} onClick={() => { setPlaying(false); go(i + 1); }}>
                    <td>{i + 1}</td><td><span className={`kind ${s.kind}`}>{KIND_LABEL[s.kind]}</span></td>
                    <td>{topic.nodes.find((x) => x.id === s.from)?.label}</td><td>{topic.nodes.find((x) => x.id === s.to)?.label}</td><td>{s.info}</td><td>{s.size ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <Side topic={topic} cur={cur} showOverview={showOverview} setShowOverview={setShowOverview} />
      </div>
    </>
  );
}
