// Perbandingan 2-4 uji beban berdampingan: susunan yang diuji, tahap sehat terakhir, lutut, dan hasil per tahap.
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { DataTable } from '@/components/ui/DataTable';
import { Hint, Note, PageHead, Section } from '@/components/ui/Layout';
import { IconGauge, IconInfo } from '@/components/icons';
import { get } from '@/lib/api';
import type { Analysis } from './types';
import { t as tr } from '@/i18n';

export interface CompareItem {
  id: number; name: string; status: string; setup: { name: string; services: Array<{ name: string; image: string }>; limits: string[] } | null;
  criteria: { p95Ms: number; errPct: number }; healthy: Analysis['healthy']; knee: Analysis['knee']; verdict: Analysis['verdict'];
  stages: Array<{ vus: number; rps: number; p95: number; errPct: number; valid: boolean }>;
}

/** Selisih kapasitas sehat terhadap uji pertama (pembanding), dalam persen. null bila salah satunya belum punya tahap sehat. */
export function capacityDelta(base: CompareItem, other: CompareItem): number | null {
  if (!base.healthy || !other.healthy || base.healthy.rps <= 0) return null;
  return Math.round(((other.healthy.rps - base.healthy.rps) / base.healthy.rps) * 100);
}

export function ComparePage() {
  const ids = (useSearchParams()[0].get('ids') ?? '').split(',').filter(Boolean).join(',');
  const query = useQuery({ queryKey: ['loadtests', 'compare', ids], queryFn: () => get<CompareItem[]>(`/api/loadtests/compare?ids=${ids}`), enabled: ids.includes(',') });
  const maxStages = (list: CompareItem[]) => Math.max(...list.map((t) => t.stages.length));
  return (
    <>
      <PageHead title={tr('loadtest.cmp.title')} icon={IconGauge}><Badge tone="acc" to="/uji-beban">{tr('loadtest.cmp.all')}</Badge></PageHead>
      {!ids.includes(',') && <Hint icon={IconInfo}><span>{tr('loadtest.cmp.pick1')}<Link to="/uji-beban">{tr('loadtest.cmp.pick2')}</Link>{tr('loadtest.cmp.pick3')}</span></Hint>}
      {ids.includes(',') && <Async query={query}>{(list) => (
        <>
          <Section title={tr('loadtest.cmp.summary')} icon={IconGauge}>
            <DataTable textCols={2} heads={[tr('loadtest.cmp.h.test'), tr('loadtest.cmp.h.setup'), tr('loadtest.cmp.h.healthy'), tr('loadtest.cmp.h.knee'), tr('loadtest.cmp.h.delta')]} empty=""
              rows={list.map((t, i) => [
                t.name,
                t.setup ? `${t.setup.name}: ${t.setup.services.map((s) => s.name).join(', ')}${t.setup.limits.length ? ` (${t.setup.limits.join('; ')})` : ''}` : tr('loadtest.cmp.notRecorded'),
                t.healthy ? tr('loadtest.cmp.users', { n: t.healthy.vus, rps: t.healthy.rps.toFixed(1) }) : '-',
                t.knee ? tr('loadtest.cmp.kneeAt', { n: t.knee.vus, reason: t.knee.reason }) : t.healthy ? tr('loadtest.cmp.notReached') : '-',
                i === 0 ? tr('loadtest.cmp.baseline') : (() => { const d = capacityDelta(list[0]!, t); return d === null ? '-' : `${d > 0 ? '+' : ''}${d}%`; })()
              ])} />
            <Note>{tr('loadtest.cmp.note')}</Note>
          </Section>
          <Section title={tr('loadtest.cmp.perStage')} icon={IconGauge}>
            <DataTable textCols={1} heads={[tr('loadtest.cmp.stage'), ...list.map((t) => t.name)]} empty=""
              rows={Array.from({ length: maxStages(list) }, (_, i) => [String(i + 1), ...list.map((t) => { const s = t.stages[i]; return s ? `${tr('loadtest.cmp.stageCell', { vus: s.vus, p95: Math.round(s.p95), rps: s.rps.toFixed(1) })}${s.errPct > 0 ? tr('loadtest.cmp.err', { n: s.errPct.toFixed(1) }) : ''}${s.valid ? '' : tr('loadtest.cmp.impure')}` : '-'; })])} />
          </Section>
        </>
      )}</Async>}
    </>
  );
}
