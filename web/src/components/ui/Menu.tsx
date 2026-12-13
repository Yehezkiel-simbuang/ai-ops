import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import type { IconType } from '../icons';
import { IconMore } from '../icons';
import { t } from '@/i18n';

export interface MenuItem { label: string; icon?: IconType; danger?: boolean; hidden?: boolean; onSelect: () => unknown }

/** Tombol "aksi lain": membuka daftar aksi yang jarang dipakai. Tutup dengan Esc, klik di luar, atau memilih satu aksi. */
export function Menu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false), [place, setPlace] = useState<CSSProperties>({}), box = useRef<HTMLDivElement>(null), id = useId(), shown = items.filter((i) => !i.hidden);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const shut = () => setOpen(false);   // daftar berposisi tetap: tutup bila halaman digulir atau ukurannya berubah
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc); window.addEventListener('scroll', shut, true); window.addEventListener('resize', shut);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); window.removeEventListener('scroll', shut, true); window.removeEventListener('resize', shut); };
  }, [open]);
  if (!shown.length) return null;
  const toggle = () => {
    const r = box.current!.getBoundingClientRect(), height = shown.length * 34 + 10, up = r.bottom + height > window.innerHeight && r.top > height;
    setPlace({ position: 'fixed', right: Math.max(8, window.innerWidth - r.right), ...(up ? { bottom: window.innerHeight - r.top + 4, top: 'auto' } : { top: r.bottom + 4 }) });
    setOpen((o) => !o);
  };
  return (
    <div className="menu" ref={box}>
      <button type="button" aria-label={label} title={t('shell.menu.more')} aria-haspopup="menu" aria-expanded={open} aria-controls={id} className="icon-btn" onClick={toggle}><IconMore size={16} aria-hidden /></button>
      {open && (
        <div className="menu-list" role="menu" id={id} style={place}>
          {shown.map((i) => (
            <button type="button" role="menuitem" key={i.label} className={i.danger ? 'danger' : undefined} onClick={() => { setOpen(false); void i.onSelect(); }}>
              {i.icon && <i.icon size={16} aria-hidden />}{i.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
