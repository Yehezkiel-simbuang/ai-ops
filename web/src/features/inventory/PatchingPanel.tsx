// Server mana yang perlu dipelihara (patch, reboot, OS habis dukungan), dari fakta yang dilaporkan agen. Yang paling parah di atas.
// Klik satu baris untuk melihat paket yang akan naik dan kerentanan (CVE) yang ditutup, lalu pilih paket dan siapkan rencana patch
// (rencana hanya disusun; tidak ada yang dijalankan sebelum Anda menyetujuinya di halaman rencana).
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { q, useAction } from '@/api/queries';
import type { PatchDetail, PatchRow } from '@/api/types';
import { LevelBadge } from '@/components/StatusBadges';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { DataGrid, type Column } from '@/components/ui/DataGrid';
import { Fold } from '@/components/ui/Fold';
import { Hint } from '@/components/ui/Layout';
import { Modal, ModalTitle } from '@/components/ui/Modal';
import { IconInfo, IconTimer } from '@/components/icons';
import { post } from '@/lib/api';
import { RANK } from '@/lib/levels';
import { ago } from '@/lib/format';
import { t } from '@/i18n';

const eolText = (d: number | null): string => (d == null ? t('inventory.patching.notRated') : d < 0 ? t('inventory.patching.ended', { n: -d }) : t('inventory.patching.daysLeft', { n: d }));

const vulnCell = (r: PatchRow) => {
  if (r.cves == null) return <span className="lbl">-</span>;
  return <>{t('inventory.patching.cves', { n: r.cves })}{r.exploited > 0 && <> <Badge tone="bad">{t('inventory.patching.exploited', { n: r.exploited })}</Badge></>}{r.vuln_unknown > 0 && <div className="lbl">{t('inventory.patching.unknownPkgs', { n: r.vuln_unknown })}</div>}</>;
};

const columns: Array<Column<PatchRow>> = [
  { id: 'level', header: t('inventory.patching.cAttention'), sort: (r) => (r.level ? RANK[r.level] : 0), cell: (r) => (r.level ? <LevelBadge level={r.level} /> : <Badge tone="ok">{t('inventory.patching.safe')}</Badge>) },
  { id: 'server', header: t('inventory.patching.cServer'), sort: (r) => r.name, cell: (r) => <><strong>{r.name}</strong><div className="lbl">{r.os || t('inventory.patching.osUnread')}{t('inventory.patching.reported', { ago: ago(r.reported) })}{r.stale && t('inventory.patching.old')}</div>{r.patched_at && <div><Badge tone="warn">{t('inventory.patching.patchedStale')}</Badge></div>}</> },
  { id: 'why', header: t('inventory.patching.cTodo'), cell: (r) => (r.reasons.length ? <>{r.reasons.map((x) => <div key={x.text}>{x.text}</div>)}</> : <span className="lbl">{t('inventory.patching.nothing')}</span>) },
  { id: 'sec', header: t('inventory.patching.cSec'), sort: (r) => r.security ?? -1, cell: (r) => (r.security == null ? '-' : r.security) },
  { id: 'upd', header: t('inventory.patching.cUpd'), sort: (r) => r.updates ?? -1, cell: (r) => (r.updates == null ? '-' : r.updates) },
  { id: 'cve', header: t('inventory.patching.cVuln'), sort: (r) => (r.exploited || 0) * 10000 + (r.cves ?? -1), cell: vulnCell },
  { id: 'reboot', header: t('inventory.patching.cReboot'), sort: (r) => (r.reboot ? r.reboot_days ?? 0 : -1), cell: (r) => (r.reboot ? `${t('inventory.patching.rebootWaiting')}${r.reboot_days != null ? t('inventory.patching.rebootDays', { n: r.reboot_days }) : ''}` : t('inventory.patching.no')) },
  { id: 'eol', header: t('inventory.patching.cEol'), sort: (r) => r.eol_days ?? Number.MAX_SAFE_INTEGER, cell: (r) => eolText(r.eol_days) }
];

/** Bawaan: paket keamanan; bila tidak ada satu pun, semua paket. */
export const defaultPick = (d: PatchDetail): string[] => { const sec = d.packages.filter((p) => p.sec); return (sec.length ? sec : d.packages).map((p) => p.name); };

function PatchDetailView({ id, d, onClose }: { id: number; d: PatchDetail; onClose: () => void }) {
  const navigate = useNavigate(), [pick, setPick] = useState<Set<string>>(() => new Set(defaultPick(d)));
  const make = useAction(() => post<{ id: number }>(`/api/servers/${id}/patch-plan`, { packages: d.packages.filter((p) => pick.has(p.name)).map((p) => p.name) }), { onSuccess: (r) => navigate(`/patch/${r.id}`) });
  const refresh = useAction(() => post(`/api/servers/${id}/patch-refresh`), { success: t('inventory.patching.refreshed'), invalidate: [['servers', id, 'patching'], ['maintenance', 'patching']] });
  const toggle = (name: string, on: boolean) => setPick((s) => { const n = new Set(s); if (on) n.add(name); else n.delete(name); return n; });
  const canPlan = d.supported && d.total > 0, busy = d.plan?.status === 'approved' || d.plan?.status === 'executing';
  return (
    <div>
      <ModalTitle>{t('inventory.patching.detailTitle', { name: d.name })}</ModalTitle>
      <p className="lbl">{t('inventory.patching.detailLine', { os: d.os || t('inventory.patching.osUnread'), n: d.total })}{d.matched_at ? t('inventory.patching.matchedAt', { ago: ago(d.matched_at) }) : ''}</p>
      {d.patched_at && (
        <Hint icon={IconTimer}><span>{t('inventory.patching.staleHint', { patched: ago(d.patched_at), reported: ago(d.reported) })}</span></Hint>
      )}
      {d.plan && (
        <Hint icon={busy ? IconTimer : IconInfo}>
          <span>{busy ? t('inventory.patching.planBusy', { id: d.plan.id }) : d.plan.status === 'failed' ? t('inventory.patching.planFailed', { id: d.plan.id }) : t('inventory.patching.planPending', { id: d.plan.id })} <Link to={`/patch/${d.plan.id}`}>{t('inventory.patching.openPlan', { id: d.plan.id })}</Link></span>
        </Hint>
      )}
      {!d.supported && <p className="lbl">{t('inventory.patching.unsupported')}</p>}
      {d.supported && !d.matched_at && <p className="lbl">{t('inventory.patching.matching')}</p>}
      {d.total === 0 ? <p className="lbl">{t('inventory.patching.noPending')}</p> : (
        <div className="tbl-wrap"><table className="tbl cards" aria-label={t('inventory.patching.tblAria')}>
          <thead><tr><th>{canPlan ? t('inventory.patching.thPick') : ''}</th><th>{t('inventory.plan.thPkg')}</th><th>{t('inventory.plan.thVer')}</th><th>{t('inventory.plan.thCve')}</th></tr></thead>
          <tbody>{d.packages.map((p) => (
            <tr key={p.name}>
              <td data-label={t('inventory.patching.thPick')}>{canPlan && <input type="checkbox" aria-label={t('inventory.patching.pickLabel', { name: p.name })} checked={pick.has(p.name)} onChange={(e) => toggle(p.name, e.target.checked)} />}</td>
              <td data-label={t('inventory.plan.thPkg')}><strong>{p.name}</strong>{p.sec && <> <Badge tone="warn">{t('inventory.plan.secBadge')}</Badge></>}{p.source && p.source !== p.name && <div className="lbl">{t('inventory.patching.source', { name: p.source })}</div>}</td>
              <td data-label={t('inventory.plan.thVer')}><span className="lbl">{t('inventory.plan.verRange', { old: p.old, new: p.new })}</span></td>
              <td data-label={t('inventory.plan.thCve')}>{p.external ? <span className="lbl">{t('inventory.patching.external')}</span> : p.unknown ? <span className="lbl">{t('inventory.patching.unreachable')}</span> : p.cves.length || p.ids.length
                ? <>{p.cves.slice(0, 8).map((c) => <span key={c} style={{ marginRight: 6 }}><a href={`https://nvd.nist.gov/vuln/detail/${c}`} target="_blank" rel="noreferrer noopener">{c}</a>{p.exploited.includes(c) && <> <Badge tone="bad">{t('inventory.plan.exploitedBadge')}</Badge></>}</span>)}{p.cves.length > 8 && <span className="lbl">{t('inventory.patching.andMore', { n: p.cves.length - 8 })}</span>}{!p.cves.length && <span className="lbl">{p.ids.join(', ')}</span>}</>
                : <span className="lbl">{d.supported && d.matched_at ? t('inventory.plan.noneRecorded') : '-'}</span>}</td>
            </tr>))}</tbody>
        </table></div>
      )}
      <p className="lbl" style={{ marginTop: 8 }}>{t('inventory.patching.footnote')}</p>
      <div className="row actions" style={{ marginTop: 12 }}>
        {canPlan && <Button primary disabled={!pick.size || make.isPending || busy} onClick={() => make.mutateAsync()}>{make.isPending ? t('inventory.patching.making') : t('inventory.patching.makePlan', { n: pick.size })}</Button>}
        <Button disabled={refresh.isPending} onClick={() => refresh.mutateAsync()}>{t('inventory.patching.requestAgain')}</Button>
        <Button onClick={onClose}>{t('inventory.patching.close')}</Button>
      </div>
      {canPlan && <p className="lbl">{t('inventory.patching.planNote')}</p>}
    </div>
  );
}

function PatchDetailBody({ id, onClose }: { id: number; onClose: () => void }) {
  const query = useQuery(q.patchDetail(id));
  return <Async query={query}>{(d) => <PatchDetailView key={`${id}-${d.matched_at}`} id={id} d={d} onClose={onClose} />}</Async>;
}

export function PatchingPanel() {
  const query = useQuery(q.patching()), [open, setOpen] = useState<number | null>(null);
  if (!query.data) return null;   // belum ada data atau gagal dimuat: bagian ini tambahan, jangan menghalangi jadwal di bawahnya
  const { rows, without_agent } = query.data, urgent = rows.filter((r) => r.level && RANK[r.level] >= RANK.major).length, any = rows.filter((r) => r.level).length;
  const hint = rows.length ? (any ? `${t('inventory.patching.hintAttn', { n: any })}${urgent ? t('inventory.patching.hintUrgent', { n: urgent }) : ''}` : t('inventory.patching.hintSafe')) : t('inventory.patching.hintNone');
  return (
    <Fold title={t('inventory.patching.title')} hint={hint} open={urgent > 0}>
      {rows.length
        ? <DataGrid label={t('inventory.patching.gridLabel')} rows={rows} columns={columns} rowKey={(r) => r.server_id} onRowClick={(r) => setOpen(r.server_id)} defaultSort={{ id: 'level', dir: 'desc' }} storageKey="aiops.patching.size" empty="" />
        : <p className="lbl">{t('inventory.patching.noAgent')}</p>}
      <p className="lbl" style={{ marginTop: 8 }}>
        {without_agent > 0 && t('inventory.patching.withoutAgent', { n: without_agent })}
        {t('inventory.patching.foot1')}<Link to="/standar">{t('inventory.patching.standards')}</Link>{t('inventory.patching.foot2')}
      </p>
      <Modal open={open !== null} onClose={() => setOpen(null)}>{open !== null && <PatchDetailBody id={open} onClose={() => setOpen(null)} />}</Modal>
    </Fold>
  );
}
