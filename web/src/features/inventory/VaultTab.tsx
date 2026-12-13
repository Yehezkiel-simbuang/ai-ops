// Vault kredensial: semua kredensial dari semua server (dan yang umum), dengan pengingat rotasi. Tampil sebagai tab di halaman Server.
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { q } from '@/api/queries';
import { Async } from '@/components/ui/Async';
import { Button } from '@/components/ui/Button';
import { Note } from '@/components/ui/Layout';
import { IconPlus, IconSearch } from '@/components/icons';
import { useDebounced } from '@/lib/useDebounced';
import { t } from '@/i18n';
import { CredentialDialog } from './CredentialDialog';
import { VaultGrid } from './InventoryGrids';

export function VaultTab({ initialSearch = '' }: { initialSearch?: string }) {
  const [creating, setCreating] = useState(false), [search, setSearch] = useState(initialSearch), term = useDebounced(search), query = useQuery(q.vault(term));
  return (
    <>
      <div className="row" style={{ marginBottom: 10 }}>
        <label className="searchbox"><IconSearch size={14} aria-hidden /><input type="search" aria-label={t('inventory.vault.searchAria')} placeholder={t('inventory.vault.searchPh')} value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <div className="grow" />
        <Button primary icon={IconPlus} onClick={() => setCreating(true)}>{t('inventory.vault.new')}</Button>
      </div>
      <Note>{t('inventory.vault.note')}</Note>
      <div style={{ marginTop: 10 }}><Async query={query}>{(rows) => <VaultGrid rows={rows} searching={!!term} />}</Async></div>
      <CredentialDialog open={creating} onClose={() => setCreating(false)} serverId={null} />
    </>
  );
}
