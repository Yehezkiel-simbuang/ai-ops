// Rencana patch satu server: ringkasan dampak (paket, CVE, layanan yang kemungkinan perlu restart), lalu langkah yang harus disetujui.
// Tidak ada yang dijalankan sebelum Anda menyetujui; restart layanan dan reboot dikerjakan terpisah.
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { q } from '@/api/queries';
import type { PatchPlan } from '@/api/types';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Fold } from '@/components/ui/Fold';
import { PageHead, Section } from '@/components/ui/Layout';
import { IconLayers } from '@/components/icons';
import { RecommendationView } from '@/features/incidents/RecommendationView';
import { t, type MessageKey } from '@/i18n';

const STATE_KEYS = ['proposed', 'approved', 'executing', 'done', 'failed', 'rejected', 'superseded'];
const stateText = (s: string): string => (STATE_KEYS.includes(s) ? t(`inventory.plan.${s}` as MessageKey) : '');

function Impact({ p }: { p: PatchPlan }) {
  const m = p.meta, tot = m.totals;
  return (
    <Section title={t('inventory.plan.impact')}>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <Badge>{t('inventory.plan.pkgs', { n: tot.packages })}</Badge>
        {tot.security > 0 && <Badge tone="warn">{t('inventory.plan.sec', { n: tot.security })}</Badge>}
        {tot.cves > 0 && <Badge>{t('inventory.plan.cves', { n: tot.cves })}</Badge>}
        {tot.exploited > 0 && <Badge tone="bad">{t('inventory.plan.exploited', { n: tot.exploited })}</Badge>}
        {tot.thirdParty > 0 && <Badge tone="mute">{t('inventory.plan.third', { n: tot.thirdParty })}</Badge>}
        {m.restarts.length > 0 && <Badge tone="warn">{t('inventory.plan.restart', { list: m.restarts.join(', ') })}</Badge>}
        {m.reboot && <Badge tone="warn">{t('inventory.plan.reboot')}</Badge>}
      </div>
      <p className="lbl" style={{ marginTop: 8 }}>{t('inventory.plan.estimate')}</p>
      <Fold title={t('inventory.plan.foldTitle')} hint={t('inventory.plan.foldHint', { n: m.packages.length })} open={m.packages.length <= 8}>
        <div className="tbl-wrap"><table className="tbl cards" aria-label={t('inventory.plan.tblAria')}>
          <thead><tr><th>{t('inventory.plan.thPkg')}</th><th>{t('inventory.plan.thVer')}</th><th>{t('inventory.plan.thCve')}</th><th>{t('inventory.plan.thImpact')}</th></tr></thead>
          <tbody>{m.packages.map((x) => (
            <tr key={x.name}>
              <td data-label={t('inventory.plan.thPkg')}><strong>{x.name}</strong>{x.sec && <> <Badge tone="warn">{t('inventory.plan.secBadge')}</Badge></>}{!x.official && <div className="lbl">{t('inventory.plan.thirdParty')}</div>}</td>
              <td data-label={t('inventory.plan.thVer')}><span className="lbl">{t('inventory.plan.verRange', { old: x.old, new: x.new })}</span></td>
              <td data-label={t('inventory.plan.thCve')}>{x.cves.length ? x.cves.slice(0, 6).map((c) => <span key={c} style={{ marginRight: 6 }}><a href={`https://nvd.nist.gov/vuln/detail/${c}`} target="_blank" rel="noreferrer noopener">{c}</a>{x.exploited.includes(c) && <> <Badge tone="bad">{t('inventory.plan.exploitedBadge')}</Badge></>}</span>) : <span className="lbl">{x.official ? t('inventory.plan.noneRecorded') : t('inventory.plan.cantCheck')}</span>}</td>
              <td data-label={t('inventory.plan.thImpact')}><span className="lbl">{x.impact ?? '-'}</span></td>
            </tr>))}</tbody>
        </table></div>
      </Fold>
    </Section>
  );
}

export function PatchPlanPage() {
  const id = Number(useParams().id), query = useQuery(q.patchPlan(id));
  return (
    <>
      <PageHead title={query.data?.title ?? t('inventory.plan.pageTitle')} icon={IconLayers}>
        <Badge tone="acc" to="/pemeliharaan">{t('inventory.plan.back')}</Badge>
      </PageHead>
      <Async query={query}>{(p) => (
        <>
          <p className="lbl" role="status" style={{ margin: '0 0 8px' }}>{stateText(p.status)}</p>
          <Impact p={p} />
          <Section title={t('inventory.plan.steps')}>
            <RecommendationView key={p.id} incident={{ id: null, server_name: p.server_name }} rec={p} path={p.path} />
          </Section>
        </>
      )}</Async>
    </>
  );
}
