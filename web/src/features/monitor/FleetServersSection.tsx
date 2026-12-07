// Bagian "Status server terdaftar": pencarian, saringan "perlu dilihat", pilihan Kartu atau Kotak, dan daftar yang bisa dilipat.
import { useState } from 'react';
import type { FleetItem } from '@/api/types';
import { IconGrid } from '@/components/icons';
import { ServerGrid } from './FleetServers';
import { needsLook, type Scope } from './fleetLogic';

export function FleetServers({ servers, scope, onPick, onAll }: { servers: FleetItem[]; scope: Scope; onPick: (id: number) => void; onAll: () => void }) {
  const [text, setText] = useState(''), [onlyBad, setOnlyBad] = useState(false), [view, setView] = useState<'kartu' | 'kotak'>('kartu'), [open, setOpen] = useState(true);
  const shown = servers.filter((r) => (!onlyBad || needsLook(r)) && (!text.trim() || `${r.name} ${r.host} ${r.environment} ${r.location} ${r.purpose} ${r.tags.join(' ')}`.toLowerCase().includes(text.trim().toLowerCase())));
  return (
    <section className="gsec" aria-label="Status semua server">
      <div className="gsec-hd">
        <h2><IconGrid size={16} aria-hidden />Status server terdaftar ({servers.length}) <span className="ghint">Klik kartu server untuk filter</span></h2>
        <div className="row">
          {scope !== 'ALL' && <button type="button" className="glink" onClick={onAll}>Tampilkan semua server</button>}
          <button type="button" className="gbtn sm" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Sembunyikan grid server' : `Tampilkan grid server (${servers.length})`}</button>
        </div>
      </div>
      {open && (
        <>
          <div className="gtools">
            <input type="search" aria-label="Cari server" placeholder="Cari nama, alamat, lingkungan, atau peran" value={text} onChange={(e) => setText(e.target.value)} />
            <label className="gcheck"><input type="checkbox" checked={onlyBad} onChange={(e) => setOnlyBad(e.target.checked)} /> Hanya yang perlu dilihat</label>
            <span className="grow" />
            <span className="gseg" role="group" aria-label="Tampilan server">
              <button type="button" aria-pressed={view === 'kartu'} onClick={() => setView('kartu')}>Kartu</button>
              <button type="button" aria-pressed={view === 'kotak'} onClick={() => setView('kotak')}>Kotak</button>
            </span>
            <span className="lbl">{shown.length} dari {servers.length} server</span>
          </div>
          <ServerGrid servers={shown} view={view} scope={scope} onPick={onPick} />
          {view === 'kotak' && shown.length > 0 && <p className="lbl glegend-cells"><span className="gcell sm t-ok" /> sehat <span className="gcell sm t-minor" /> perlu dilihat <span className="gcell sm t-crit" /> bermasalah atau mati <span className="gcell sm t-none" /> belum diperiksa. Tanda ! atau ? berarti bukan sehat.</p>}
        </>
      )}
    </section>
  );
}
