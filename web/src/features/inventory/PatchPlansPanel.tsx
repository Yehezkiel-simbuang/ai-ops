// Semua rencana patch dengan statusnya: Draf (belum disetujui), Berjalan, Selesai, Gagal, Ditolak, Digantikan.
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { q } from '@/api/queries';
import type { PatchPlanItem } from '@/api/types';
import { PlanStatusBadge } from '@/components/StatusBadges';
import { DataGrid, type Column } from '@/components/ui/DataGrid';
import { Fold } from '@/components/ui/Fold';
import { ago } from '@/lib/format';
import { t } from '@/i18n';

const ORDER: Record<string, number> = { executing: 0, approved: 0, proposed: 1, failed: 2, done: 3, rejected: 4, superseded: 5 };
const progress = (p: PatchPlanItem): string => (p.status === 'proposed' || p.status === 'superseded' || p.status === 'rejected' ? '-' : t('inventory.plans.progress', { done: p.steps_done, total: p.steps_total }));

const columns: Array<Column<PatchPlanItem>> = [
  { id: 'status', header: t('inventory.plans.cStatus'), sort: (p) => ORDER[p.status] ?? 9, cell: (p) => <PlanStatusBadge status={p.status} /> },
  { id: 'plan', header: t('inventory.plans.cPlan'), sort: (p) => p.id, cell: (p) => <><Link to={`/patch/${p.id}`}><strong>#{p.id} {p.title}</strong></Link>{p.summary && <div className="lbl">{p.summary}</div>}</> },
  { id: 'server', header: t('inventory.plans.cServer'), sort: (p) => p.server_name, cell: (p) => p.server_name },
  { id: 'pkg', header: t('inventory.plans.cPkg'), sort: (p) => p.packages ?? -1, cell: (p) => (p.packages == null ? '-' : p.security ? t('inventory.plans.pkgSec', { n: p.packages, s: p.security }) : `${p.packages}`) },
  { id: 'prog', header: t('inventory.plans.cProg'), cell: (p) => <span className="lbl">{progress(p)}</span> },
  { id: 'when', header: t('inventory.plans.cWhen'), sort: (p) => p.updated, cell: (p) => <span className="lbl">{ago(p.updated)}{p.approved_by ? t('inventory.plans.approvedBy', { who: p.approved_by }) : ''}</span> }
];

export function PatchPlansPanel() {
  const query = useQuery(q.patchPlans());
  if (!query.data?.length) return null;   // belum pernah ada rencana: bagian ini tidak perlu tampil
  const plans = query.data, count = (...s: string[]) => plans.filter((p) => s.includes(p.status)).length;
  const draft = count('proposed'), running = count('approved', 'executing'), failed = count('failed');
  const hint = [running ? t('inventory.plans.running', { n: running }) : '', draft ? t('inventory.plans.draft', { n: draft }) : '', failed ? t('inventory.plans.failedN', { n: failed }) : '', t('inventory.plans.doneN', { n: count('done') })].filter(Boolean).join(', ');
  return (
    <Fold title={t('inventory.plans.title')} hint={hint} open={running > 0 || draft > 0 || failed > 0}>
      <DataGrid label={t('inventory.plans.title')} rows={plans} columns={columns} rowKey={(p) => p.id} defaultSort={{ id: 'status', dir: 'asc' }} storageKey="aiops.patchplans.size" empty="" />
      <p className="lbl" style={{ marginTop: 8 }}>
        <b>{t('inventory.plans.dDraft')}</b>{t('inventory.plans.dDraftBody')}<b>{t('inventory.plans.dRunning')}</b>{t('inventory.plans.dRunningBody')}<b>{t('inventory.plans.dDone')}</b>, <b>{t('inventory.plans.dFailed')}</b>{t('inventory.plans.dFailedBody')}<b>{t('inventory.plans.dRejected')}</b>, {t('inventory.plans.and')} <b>{t('inventory.plans.dSuperseded')}</b>{t('inventory.plans.dSupersededBody')}
      </p>
    </Fold>
  );
}
