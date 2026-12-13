// Pemilih topik yang tetap rapi walau topiknya puluhan: tombol berisi topik sekarang, daftar berkelompok dengan pencarian, dan tombol sebelumnya/berikutnya.
import { useEffect, useMemo, useRef, useState } from 'react';
import { IconChevronDown } from '@/components/icons';
import { t } from '@/i18n';
import type { Topic } from './topics';

interface Props { topics: Topic[]; currentId: string; onPick: (id: string) => void }

export function TopicPicker({ topics, currentId, onPick }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const idx = Math.max(0, topics.findIndex((t) => t.id === currentId)), cur = topics[idx]!;

  useEffect(() => {
    if (!open) return undefined;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', key); };
  }, [open]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase(), m = new Map<string, Topic[]>();
    for (const t of topics) {
      if (q && !`${t.title} ${t.sub} ${t.category}`.toLowerCase().includes(q)) continue;
      m.set(t.category, [...(m.get(t.category) ?? []), t]);
    }
    return [...m.entries()];
  }, [topics, query]);

  const pick = (id: string) => { onPick(id); setOpen(false); setQuery(''); };
  return (
    <div className="learn-picker" ref={box}>
      <button type="button" className="learn-step-btn" aria-label={t('learn.pick.prev')} disabled={idx === 0} onClick={() => pick(topics[idx - 1]!.id)}>&lsaquo;</button>
      <button type="button" className="learn-picker-btn" aria-haspopup="dialog" aria-expanded={open} aria-label={t('learn.pick.aria', { title: cur.title })} onClick={() => setOpen(!open)}>
        <span className="cat">{cur.category}</span><b>{cur.title}</b><span className="pos">{t('learn.pick.pos', { n: idx + 1, total: topics.length })}</span><IconChevronDown size={16} aria-hidden />
      </button>
      <button type="button" className="learn-step-btn" aria-label={t('learn.pick.next')} disabled={idx === topics.length - 1} onClick={() => pick(topics[idx + 1]!.id)}>&rsaquo;</button>
      {open && (
        <div className="learn-pop" role="dialog" aria-label={t('learn.pick.list')}>
          <input type="search" autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('learn.pick.placeholder')} aria-label={t('learn.pick.search')} />
          <div className="learn-pop-list">
            {groups.length === 0 && <p className="lbl">{t('learn.pick.none')}</p>}
            {groups.map(([cat, list]) => (
              <section key={cat}>
                <h3>{cat} <em>{list.length}</em></h3>
                {list.map((t) => (
                  <button key={t.id} type="button" aria-label={t.title} aria-current={t.id === currentId ? 'true' : undefined} className={`learn-pop-item${t.id === currentId ? ' active' : ''}`} onClick={() => pick(t.id)}>
                    <b>{t.title}</b><span>{t.sub}</span>
                  </button>
                ))}
              </section>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
