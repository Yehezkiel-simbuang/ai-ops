import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { IconClose } from '../icons';
import { t } from '@/i18n';

/** Tempat judul di header modal; undefined = tidak sedang di dalam modal. */
const HeadSlot = createContext<HTMLElement | null | undefined>(undefined);

/** Judul isi modal. Dipindahkan ke header modal, di luar area gulir; di luar modal tampil sebagai judul biasa. */
export function ModalTitle({ children }: { children: ReactNode }) {
  const slot = useContext(HeadSlot);
  if (slot === undefined) return <h2>{children}</h2>;
  return slot && createPortal(<h2>{children}</h2>, slot);
}

/** Dialog modal memakai elemen <dialog> bawaan peramban (fokus terkunci, Esc menutup). Isi hanya dipasang saat terbuka sehingga formulir selalu segar.
 *  Header (judul dari ModalTitle + tombol tutup) diam; hanya isinya yang bergulir. */
export function Modal({ open, onClose, children, wide = false }: { open: boolean; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={wide ? 'dlg wide' : 'dlg'} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      {open && (
        <>
          <div className="dlg-body"><HeadSlot.Provider value={slot}>{children}</HeadSlot.Provider></div>
          {/* ditulis setelah isi (ditampilkan di atas lewat CSS), supaya fokus awal jatuh ke kolom atau tombol pertama, bukan ke tombol tutup */}
          <div className="dlg-head">
            <div className="dlg-title" ref={setSlot} />
            <button type="button" className="icon-btn" aria-label={t('shell.modal.close')} title={t('shell.modal.closeEsc')} onClick={onClose}><IconClose size={15} aria-hidden /></button>
          </div>
        </>
      )}
    </dialog>
  );
}
