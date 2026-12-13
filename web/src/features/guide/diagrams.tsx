// Diagram untuk panduan. SVG murni (tanpa pustaka), warna dari token tema sehingga terbaca di mode terang dan gelap.
import { useId, type ReactNode } from 'react';
import { t } from '@/i18n';

type Tone = 'plain' | 'secret' | 'public' | 'accent';
const STROKE: Record<Tone, string> = { plain: 'var(--line-strong)', secret: 'var(--warn)', public: 'var(--ok)', accent: 'var(--accent)' };

interface BoxProps { x: number; y: number; w: number; h: number; title: string; lines?: string[]; tone?: Tone }
function Box({ x, y, w, h, title, lines = [], tone = 'plain' }: BoxProps) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={8} fill="var(--panel-2)" stroke={STROKE[tone]} strokeWidth={tone === 'plain' ? 1.5 : 2.5} />
      <text x={x + w / 2} y={y + 26} textAnchor="middle" fontSize={15} fontWeight={600} fill="var(--ink)">{title}</text>
      {lines.map((l, i) => <text key={l} x={x + w / 2} y={y + 48 + i * 18} textAnchor="middle" fontSize={12.5} fill="var(--muted)">{l}</text>)}
    </g>
  );
}

interface ArrowProps { from: [number, number]; to: [number, number]; marker: string; dashed?: boolean }
function Arrow({ from, to, marker, dashed }: ArrowProps) {
  return <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke="var(--accent)" strokeWidth={2.2} strokeDasharray={dashed ? '6 5' : undefined} markerEnd={`url(#${marker})`} />;
}

function Label({ x, y, children, anchor = 'middle' }: { x: number; y: number; children: ReactNode; anchor?: 'start' | 'middle' | 'end' }) {
  return <text x={x} y={y} textAnchor={anchor} fontSize={13} fontWeight={600} fill="var(--ink)" stroke="var(--bg)" strokeWidth={5} paintOrder="stroke">{children}</text>;
}

function Frame({ label, viewBox, children }: { label: string; viewBox: string; children: (marker: string) => ReactNode }) {
  const marker = `ah-${useId().replace(/:/g, '')}`;
  return (
    <figure className="diagram">
      <svg viewBox={viewBox} role="img" aria-label={label} style={{ width: '100%', height: 'auto', maxWidth: 720 }}>
        <defs><marker id={marker} viewBox="0 0 10 10" refX={9} refY={5} markerWidth={7} markerHeight={7} orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="var(--accent)" /></marker></defs>
        {children(marker)}
      </svg>
    </figure>
  );
}

/** Peta besar: tiga pihak dan apa yang dipegang masing-masing. */
export function KeyMap() {
  return (
    <Frame label={t('guide.d.keymap.aria')} viewBox="0 0 680 340">
      {(m) => (
        <>
          <Box x={240} y={8} w={200} h={84} title={t('guide.d.computer')} lines={[t('guide.d.makePair'), t('guide.d.openApp')]} />
          <Box x={20} y={230} w={240} h={94} title={t('guide.d.app')} lines={[t('guide.d.runsDocker'), t('guide.d.keepsPrivate')]} tone="secret" />
          <Box x={420} y={230} w={240} h={94} title={t('guide.d.monitored')} lines={[t('guide.d.sshLinux'), t('guide.d.keepsPublic')]} tone="public" />
          <Arrow from={[285, 92]} to={[165, 228]} marker={m} />
          <Arrow from={[395, 92]} to={[515, 228]} marker={m} />
          <Arrow from={[262, 277]} to={[418, 277]} marker={m} />
          <Label x={212} y={150} anchor="end">{t('guide.d.s1')}</Label>
          <Label x={468} y={150} anchor="start">{t('guide.d.s2')}</Label>
          <Label x={340} y={262}>{t('guide.d.s3')}</Label>
          <Label x={340} y={300}>{t('guide.d.withKey')}</Label>
        </>
      )}
    </Frame>
  );
}

/** Pasangan kunci: ke mana masing-masing berkas pergi. */
export function KeyPair() {
  return (
    <Frame label={t('guide.d.pair.aria')} viewBox="0 0 680 210">
      {(m) => (
        <>
          <Box x={10} y={14} w={230} h={74} title={t('guide.d.priv')} lines={[t('guide.d.secret')]} tone="secret" />
          <Box x={440} y={14} w={230} h={74} title={t('guide.d.serverMenu')} lines={[t('guide.d.pastedField')]} />
          <Arrow from={[242, 51]} to={[438, 51]} marker={m} />
          <Label x={340} y={42}>{t('guide.d.pasteContent')}</Label>
          <Box x={10} y={118} w={230} h={74} title={t('guide.d.pub')} lines={[t('guide.d.safe')]} tone="public" />
          <Box x={440} y={118} w={230} h={74} title={t('guide.d.monitored')} lines={[t('guide.d.authFile')]} />
          <Arrow from={[242, 155]} to={[438, 155]} marker={m} />
          <Label x={340} y={146}>{t('guide.d.installOnServer')}</Label>
        </>
      )}
    </Frame>
  );
}

/** Dua jalur komunikasi: SSH dari AI Ops, dan laporan HTTPS dari agen. */
export function AgentFlow() {
  return (
    <Frame label={t('guide.d.flow.aria')} viewBox="0 0 680 230">
      {(m) => (
        <>
          <Box x={10} y={64} w={220} h={100} title={t('guide.d.aiops')} lines={[t('guide.d.httpsAddr'), t('guide.d.keepsPrivateLower')]} tone="secret" />
          <Box x={450} y={64} w={220} h={100} title={t('guide.d.monitored')} lines={[t('guide.d.pubInstalled'), t('guide.d.agentOpt')]} tone="public" />
          <Arrow from={[232, 92]} to={[448, 92]} marker={m} />
          <Label x={340} y={80}>{t('guide.d.sshKey')}</Label>
          <Label x={340} y={58}>{t('guide.d.checkFix')}</Label>
          <Arrow from={[448, 140]} to={[232, 140]} marker={m} dashed />
          <Label x={340} y={166}>{t('guide.d.httpsReport')}</Label>
          <Label x={340} y={188}>{t('guide.d.dashed')}</Label>
        </>
      )}
    </Frame>
  );
}
