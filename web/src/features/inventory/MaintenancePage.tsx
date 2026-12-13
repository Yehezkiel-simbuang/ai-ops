// Pemeliharaan: tugas berulang yang harus dikerjakan (jadwal, pembaruan sistem, rencana patch). Dipakai sebagai halaman sendiri dan sebagai tab Inventaris.
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { q } from '@/api/queries';
import { Async } from '@/components/ui/Async';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Empty, Note, PageHead, Tile, Tiles } from '@/components/ui/Layout';
import { Modal, ModalTitle } from '@/components/ui/Modal';
import { IconPlus, IconTimer } from '@/components/icons';
import { MaintenanceGrid } from './InventoryGrids';
import { TaskForm, TemplatePicker } from './MaintenanceList';
import { PatchingPanel } from './PatchingPanel';
import { PatchPlansPanel } from './PatchPlansPanel';
import { t } from '@/i18n';

/** Tugas baru dari mana saja: pilih server dulu, lalu isi tugas sendiri atau ambil dari templat standar. */
export function NewTaskAnywhere({ open, onClose }: { open: boolean; onClose: () => void }) {
  const servers = useQuery(q.servers()), [picked, setPicked] = useState(''), list = servers.data ?? [], serverId = Number(picked || list[0]?.id || 0);
  return (
    <Modal open={open} onClose={onClose}>
      {!serverId ? <Empty>{t('inventory.page.noServers')}</Empty> : (
        <div className="form">
          <ModalTitle><IconTimer size={16} aria-hidden />{t('inventory.task.newTitle')}</ModalTitle>
          <Field label={t('inventory.page.forServer')}><select value={serverId} onChange={(e) => setPicked(e.target.value)} aria-label={t('inventory.page.forServer')}>{list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
          <TaskForm key={serverId} serverId={serverId} onClose={onClose} bare />
          <TemplatePicker serverId={serverId} />
        </div>
      )}
    </Modal>
  );
}

export function MaintenanceBody({ search = '' }: { search?: string }) {
  const query = useQuery(q.maintenance()), needle = search.toLowerCase(), [creating, setCreating] = useState(false);
  return (
    <>
      <Async query={query}>{(all) => {
        const n = (s: string) => all.filter((x) => x.status === s).length;
        return (
          <>
            <Tiles><Tile value={n('terlambat')} label={t('inventory.page.late')} /><Tile value={n('segera')} label={t('inventory.page.soon')} /><Tile value={n('ok')} label={t('inventory.page.safe')} /></Tiles>
            <div className="row" style={{ margin: '10px 0' }}><Button primary icon={IconPlus} onClick={() => setCreating(true)}>{t('inventory.page.newTask')}</Button></div>
            {!all.length && <Empty>{t('inventory.page.empty1')}<b>{t('inventory.page.newTask')}</b>{t('inventory.page.empty2')}</Empty>}
          </>
        );
      }}</Async>
      <PatchingPanel />
      <PatchPlansPanel />
      <Async query={query}>{(rows) => rows.length ? <MaintenanceGrid rows={rows.filter((x) => !needle || `${x.title} ${x.server_name ?? ''}`.toLowerCase().includes(needle))} searching={!!needle} /> : null}</Async>
      <NewTaskAnywhere open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

export function MaintenancePage() {
  return (
    <>
      <PageHead title={t('inventory.page.title')} icon={IconTimer} />
      <Note>{t('inventory.page.note')}</Note>
      <MaintenanceBody />
    </>
  );
}
