// Ilustrasi isometrik 3D untuk diagram Belajar. SVG murni, warna dari token tema (terbaca di mode terang dan gelap).
// Setiap ikon digambar di sekitar titik (0,0) = pusat alas; tinggi ke arah y negatif.
import type { ReactNode } from 'react';
import type { IconName } from './topics';

const pts = (p: Array<[number, number]>): string => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

interface BoxProps { x?: number; y?: number; w: number; d: number; h: number; ribs?: number; lines?: number; led?: boolean }
/** Balok isometrik: alas berpusat di (x,y). w = lebar (sumbu kanan-bawah), d = kedalaman (kiri-bawah), h = tinggi. */
function Box({ x = 0, y = 0, w, d, h, ribs = 0, lines = 0, led = false }: BoxProps) {
  const a = 0.866 * w, b = 0.5 * w, c = 0.866 * d, e = 0.5 * d;
  const back: [number, number] = [x - (a - c) / 2, y - (b + e) / 2], right: [number, number] = [x + (a + c) / 2, y + (b - e) / 2];
  const front: [number, number] = [x + (a - c) / 2, y + (b + e) / 2], left: [number, number] = [x - (a + c) / 2, y + (e - b) / 2];
  const up = (p: [number, number]): [number, number] => [p[0], p[1] - h];
  const lerp = (p: [number, number], q: [number, number], t: number): [number, number] => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const marks: ReactNode[] = [];
  for (let i = 1; i <= ribs; i++) {   // rusuk tegak pada sisi kiri dan kanan (kesan peti kemas)
    const t = i / (ribs + 1), l0 = lerp(up(left), up(front), t), l1 = lerp(left, front, t), r0 = lerp(up(front), up(right), t), r1 = lerp(front, right, t);
    marks.push(<line key={`l${i}`} x1={l0[0]} y1={l0[1]} x2={l1[0]} y2={l1[1]} className="iso-m" />, <line key={`r${i}`} x1={r0[0]} y1={r0[1]} x2={r1[0]} y2={r1[1]} className="iso-m" />);
  }
  for (let i = 1; i <= lines; i++) {   // garis teks pada sisi kiri (kesan berkas)
    const dy = 7 + i * 7, p = lerp(up(left), up(front), 0.14), q = lerp(up(left), up(front), i % 2 ? 0.86 : 0.62);
    marks.push(<line key={`t${i}`} x1={p[0]} y1={p[1] + dy} x2={q[0]} y2={q[1] + dy} className="iso-m" />);
  }
  if (led) {   // lampu kecil di sisi kiri (kesan server)
    const p = lerp(up(left), up(front), 0.2); marks.push(<circle key="led1" cx={p[0]} cy={p[1] + h / 2} r={1.6} className="iso-led" />, <circle key="led2" cx={p[0] + 6} cy={p[1] + h / 2 + 3} r={1.6} className="iso-led" />);
  }
  return (
    <g>
      <polygon className="iso-l" points={pts([up(left), up(front), front, left])} />
      <polygon className="iso-r" points={pts([up(front), up(right), right, front])} />
      <polygon className="iso-t" points={pts([up(back), up(right), up(front), up(left)])} />
      {marks}
    </g>
  );
}

function Cylinder({ rx = 24, ry = 11, h = 26, rings = 0 }: { rx?: number; ry?: number; h?: number; rings?: number }) {
  return (
    <g>
      <path className="iso-l" d={`M${-rx},${-h} V0 A${rx},${ry} 0 0 0 ${rx},0 V${-h} Z`} />
      {Array.from({ length: rings }, (_, i) => { const yy = -h + ((i + 1) * h) / (rings + 1); return <path key={i} className="iso-m" fill="none" d={`M${-rx},${yy} A${rx},${ry} 0 0 0 ${rx},${yy}`} />; })}
      <ellipse className="iso-t" cx={0} cy={-h} rx={rx} ry={ry} />
    </g>
  );
}

function Cloud() {
  return (
    <g transform="translate(0 6)">
      <path className="iso-t" d="M-34,-8 C-46,-8 -48,-28 -32,-30 C-32,-46 -8,-50 0,-38 C10,-50 34,-44 32,-28 C48,-28 48,-8 34,-8 Z" />
      <ellipse className="iso-m" fill="none" cx={0} cy={-26} rx={13} ry={13} /><ellipse className="iso-m" fill="none" cx={0} cy={-26} rx={6} ry={13} /><line className="iso-m" x1={-13} y1={-26} x2={13} y2={-26} />
    </g>
  );
}

const ICONS: Record<IconName, () => ReactNode> = {
  server: () => <g><Box y={0} w={46} d={34} h={11} led /><Box y={-12} w={46} d={34} h={11} led /><Box y={-24} w={46} d={34} h={11} led /></g>,
  laptop: () => <g><Box x={16} y={-8} w={50} d={3} h={30} /><Box y={0} w={50} d={36} h={4} /></g>,
  terminal: () => <g><Box x={16} y={-8} w={50} d={3} h={30} lines={2} /><Box y={0} w={50} d={36} h={4} /></g>,
  router: () => <g><line className="iso-m" x1={8} y1={-14} x2={8} y2={-40} strokeWidth={2.5} /><circle className="iso-led" cx={8} cy={-41} r={3} /><Box y={0} w={56} d={38} h={14} led /></g>,
  disk: () => <Cylinder rings={1} />,
  database: () => <Cylinder h={32} rings={2} />,
  cache: () => <g><Cylinder rx={22} ry={10} h={24} /><polygon className="iso-bolt" points="3,-22 -7,-8 -1,-8 -4,4 7,-12 1,-12" /></g>,
  container: () => <Box y={0} w={52} d={36} h={30} ribs={3} />,
  layers: () => <g><Box y={0} w={48} d={34} h={6} /><Box y={-9} w={48} d={34} h={6} /><Box y={-18} w={48} d={34} h={6} /></g>,
  package: () => <Box y={0} w={42} d={42} h={34} />,
  file: () => <Box y={0} w={38} d={6} h={46} lines={4} />,
  engine: () => <g><Box y={0} w={48} d={34} h={16} /><ellipse className="iso-m" fill="none" cx={0} cy={-16} rx={13} ry={6.5} strokeWidth={2.5} /><ellipse className="iso-led" cx={0} cy={-16} rx={4} ry={2} /></g>,
  cloud: () => <Cloud />
};

export function NodeIcon({ name }: { name: IconName }) { return <g className="iso" transform="scale(1.4)">{ICONS[name]()}</g>; }
