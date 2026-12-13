import { useState, type ReactNode } from 'react';
import { t } from '@/i18n';

type Block = { kind: 'h'; text: string } | { kind: 'p'; text: string } | { kind: 'ul' | 'ol'; items: string[] };

/** Teks polos dari model dipecah jadi judul (huruf kapital), daftar (- atau 1.), dan paragraf. Tanpa HTML dari sumbernya. */
export function parseBlocks(text: string): Block[] {
  const out: Block[] = [];
  for (const raw of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trimEnd(); if (!line.trim()) { out.push({ kind: 'p', text: '' }); continue; }
    const bullet = /^\s*[-•*]\s+(.*)$/.exec(line), num = /^\s*\d+[.)]\s+(.*)$/.exec(line), last = out[out.length - 1];
    if (bullet || num) {
      const kind = bullet ? 'ul' : 'ol', item = (bullet ?? num)![1]!;
      if (last && last.kind === kind) last.items.push(item); else out.push({ kind, items: [item] });
    } else if (/^[A-Z0-9][A-Z0-9 ,&/()'.:-]{5,}$/.test(line.trim()) && !/[a-z]/.test(line)) out.push({ kind: 'h', text: line.trim().replace(/:$/, '') });
    else out.push({ kind: 'p', text: line.trim() });
  }
  const gap = (x?: Block) => x?.kind === 'p' && !x.text;
  return out.filter((b, i, a) => !(gap(b) && (i === 0 || gap(a[i - 1]))));
}

export function RichText({ text }: { text: string }) {
  return (
    <div className="rich">{parseBlocks(text).map((b, i): ReactNode => {
      if (b.kind === 'h') return <h3 key={i}>{b.text}</h3>;
      if (b.kind === 'ul') return <ul key={i}>{b.items.map((t, j) => <li key={j}>{t}</li>)}</ul>;
      if (b.kind === 'ol') return <ol key={i}>{b.items.map((t, j) => <li key={j}>{t}</li>)}</ol>;
      return b.kind === 'p' && b.text ? <p key={i}>{b.text}</p> : <div key={i} className="gap" />;
    })}</div>
  );
}

/** Isi panjang dipotong tingginya (memudar di bawah); tombol di bawahnya membuka semuanya. Isi pendek tampil utuh tanpa tombol. */
export function Collapsible({ children, long, label = t('shell.more.show'), height = '15em' }: { children: ReactNode; long: boolean; label?: string; height?: string }) {
  const [open, setOpen] = useState(false), cut = long && !open;
  return (
    <div className="collapsible">
      <div className={cut ? 'cbody cut' : 'cbody'} style={cut ? { maxHeight: height } : undefined}>{children}</div>
      {long && <button type="button" className="linklike" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t('shell.more.hide') : label}</button>}
    </div>
  );
}
