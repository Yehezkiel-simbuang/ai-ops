// Tabel Vault kredensial dan Pemeliharaan pada Inventaris: urutkan per kolom, penomoran halaman, dan satu filter status.
import { useMemo, useState } from 'react';
import type { Credential, MaintenanceTask } from '@/api/types';
import { Badge } from '@/components/ui/Badge';
import { DataGrid, type Column } from '@/components/ui/DataGrid';
import { ago, dateStr } from '@/lib/format';
import { t, type MessageKey } from '@/i18n';
import { CredentialActions, credentialBadges } from './CredentialList';
import { TaskActions, taskBadges, taskWhen } from './MaintenanceList';

export type CredStatus = '' | 'ganti' | 'kedaluwarsa' | 'sehat';
export type TaskStatus = '' | MaintenanceTask['status'];

export const credStatus = (c: Credential): Exclude<CredStatus, ''> => (c.expired ? 'kedaluwarsa' : c.rotation_overdue ? 'ganti' : 'sehat');

function StatusFilter<T extends string>({ label, value, onChange, options, shown, total }: { label: string; value: T; onChange: (v: T) => void; options: Array<[T, string]>; shown: number; total: number }) {
  return (
    <div className="row" style={{ marginBottom: 8 }}>
      <label className="lbl">{label} <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)}><option value="">{t('inventory.grid.all')}</option>{options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      <span className="lbl" aria-live="polite">{t('inventory.grid.of', { shown, total })}</span>
    </div>
  );
}

export function VaultGrid({ rows, searching }: { rows: Credential[]; searching: boolean }) {
  const [status, setStatus] = useState<CredStatus>('');
  const shown = useMemo(() => rows.filter((c) => !status || credStatus(c) === status), [rows, status]);
  const columns: Array<Column<Credential>> = [
    { id: 'label', header: t('inventory.grid.cCred'), sort: (c) => `${c.server_name ?? ''} ${c.label}`, cell: (c) => <><strong>{c.label}</strong><div className="lbl">{c.server_name || t('inventory.grid.general')}</div>{c.notes && <div className="lbl">{c.notes}</div>}</> },
    { id: 'kind', header: t('inventory.grid.cKind'), sort: (c) => c.kind, cell: (c) => <Badge>{c.kind}</Badge> },
    { id: 'user', header: t('inventory.grid.cUser'), sort: (c) => c.username, cell: (c) => <>{c.username ? <span className="mono">{c.username}</span> : <span className="lbl">{t('inventory.cred.noUser')}</span>}<div className="lbl">{c.url}{c.port ? `:${c.port}` : ''}</div></> },
    { id: 'rotated', header: t('inventory.grid.cRotated'), sort: (c) => c.rotated_at, cell: (c) => <>{dateStr(c.rotated_at)}<div className="lbl">{t('inventory.grid.daysAgo', { n: c.age_days })}{c.last_revealed ? t('inventory.grid.viewed', { ago: ago(c.last_revealed) }) : ''}</div></> },
    { id: 'status', header: t('inventory.grid.cStatus'), sort: (c) => ({ kedaluwarsa: 0, ganti: 1, sehat: 2 })[credStatus(c)], cell: (c) => credentialBadges(c) },
    { id: 'act', header: t('inventory.grid.cActions'), cell: (c) => <div className="row"><CredentialActions c={c} /></div> }
  ];
  return (
    <>
      <StatusFilter label={t('inventory.grid.cStatus')} value={status} onChange={setStatus} total={rows.length} shown={shown.length}
        options={[['ganti', t('inventory.grid.needRotate')], ['kedaluwarsa', t('inventory.grid.expired')], ['sehat', t('inventory.grid.normal')]]} />
      <DataGrid label={t('inventory.grid.credList')} rows={shown} columns={columns} rowKey={(c) => c.id} storageKey="aiops.vault.size" defaultSort={{ id: 'label', dir: 'asc' }} resetKey={status + String(rows.length)}
        empty={searching || status ? t('inventory.grid.credNoMatch') : t('inventory.grid.credEmpty')} />
    </>
  );
}

const STATUS_ORDER: Record<MaintenanceTask['status'], number> = { terlambat: 0, segera: 1, ok: 2, nonaktif: 3 };

export function MaintenanceGrid({ rows, searching }: { rows: MaintenanceTask[]; searching: boolean }) {
  const [status, setStatus] = useState<TaskStatus>('');
  const shown = useMemo(() => rows.filter((x) => !status || x.status === status), [rows, status]);
  const columns: Array<Column<MaintenanceTask>> = [
    { id: 'title', header: t('inventory.grid.cTask'), sort: (x) => x.title, cell: (x) => <><strong>{x.title}</strong>{x.description && <div className="lbl">{x.description}</div>}</> },
    { id: 'server', header: t('inventory.grid.cServer'), sort: (x) => x.server_name, cell: (x) => x.server_name || '-' },
    { id: 'when', header: t('inventory.grid.cWhen'), sort: (x) => x.every_days ?? Number.MAX_SAFE_INTEGER, cell: (x) => <span className="lbl">{taskWhen(x)}</span> },
    { id: 'due', header: t('inventory.grid.cDue'), sort: (x) => x.due_at, cell: (x) => <>{taskBadges(x)}</> },
    { id: 'status', header: t('inventory.grid.cStatus'), sort: (x) => STATUS_ORDER[x.status] ?? 9, cell: (x) => t(`inventory.tstatus.${x.status}` as MessageKey) },
    { id: 'act', header: t('inventory.grid.cActions'), className: 'act-col', cell: (x) => <TaskActions task={x} /> }
  ];
  return (
    <>
      <StatusFilter label={t('inventory.grid.cStatus')} value={status} onChange={setStatus} total={rows.length} shown={shown.length}
        options={[['terlambat', t('inventory.grid.late')], ['segera', t('inventory.grid.soon')], ['ok', t('inventory.grid.safe')], ['nonaktif', t('inventory.grid.inactive')]]} />
      <DataGrid label={t('inventory.grid.taskList')} rows={shown} columns={columns} rowKey={(x) => x.id} storageKey="aiops.maint.size" defaultSort={{ id: 'due', dir: 'asc' }} resetKey={status + String(rows.length)}
        empty={searching || status ? t('inventory.grid.taskNoMatch') : t('inventory.grid.taskEmpty')} />
    </>
  );
}
