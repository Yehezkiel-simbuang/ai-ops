import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { q } from '@/api/queries';
import type { UsageBucket, UsageSummary } from '@/api/types';
import { Async } from '@/components/ui/Async';
import { DataTable } from '@/components/ui/DataTable';
import { DayBars, Key } from '@/components/ui/Charts';
import { PageHead, Tile, Tiles } from '@/components/ui/Layout';
import { IconChart, IconCpu, IconPulse, IconScale, IconTimer } from '@/components/icons';
import { dateTime, fmt, usd } from '@/lib/format';
import { t } from '@/i18n';

const PERIODS: Array<[number, string]> = [[1, t('tokens.p.24h')], [7, t('tokens.p.7d')], [30, t('tokens.p.30d')], [90, t('tokens.p.90d')]];
const ROLE_NAMES: Record<string, string> = { setup: t('tokens.role.setup'), monitor: t('tokens.role.monitor') };
const SUMMARY_HEADS = ['', t('tokens.h.in'), t('tokens.h.out'), t('tokens.h.calls'), t('tokens.h.cost')];
const bucketRow = (name: string, b: UsageBucket) => [name, fmt(b.input), fmt(b.output), fmt(b.calls), usd(b.cost, b.costKnown)];

/** Hari-hari terakhir (maks. 30) dalam urutan naik, memakai tanggal UTC seperti di server. */
function lastDays(u: UsageSummary) {
  const out = [];
  for (let i = Math.min(u.days, 30) - 1; i >= 0; i--) {
    const day = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), o = u.byDay[day];
    out.push({ day, input: o?.input ?? 0, output: o?.output ?? 0 });
  }
  return out;
}

function Usage({ u }: { u: UsageSummary }) {
  const tot = u.total;
  return (
    <>
      <Tiles>
        <Tile value={fmt(tot.input)} label={t('tokens.tile.in')} />
        <Tile value={fmt(tot.output)} label={t('tokens.tile.out')} />
        <Tile value={fmt(tot.calls)} label={t('tokens.tile.calls')} />
        <Tile value={tot.calls ? usd(tot.cost, tot.costKnown) : '-'} label={tot.costKnown || !tot.calls ? t('tokens.tile.cost') : t('tokens.tile.costNoPrice')} />
      </Tiles>
      <div className="cols sec">
        <div className="panel"><h2><IconScale size={16} aria-hidden />{t('tokens.perRole')}</h2><DataTable heads={SUMMARY_HEADS} rows={Object.entries(u.byRole).map(([k, b]) => bucketRow(ROLE_NAMES[k] ?? k, b))} empty={t('tokens.noCalls')} /></div>
        <div className="panel"><h2><IconCpu size={16} aria-hidden />{t('tokens.perModel')}</h2><DataTable heads={SUMMARY_HEADS} rows={Object.entries(u.byModel).map(([k, b]) => bucketRow(k, b))} empty={t('tokens.noCalls')} /></div>
      </div>
      <div className="panel sec">
        <h2><IconTimer size={16} aria-hidden />{t('tokens.perDay')}</h2>
        <DayBars days={lastDays(u)} label={t('tokens.perDayAria')} />
        <div className="row lbl" style={{ marginTop: 8 }}><Key color="var(--c-in)">{t('tokens.h.in')}</Key><Key color="var(--c-out)">{t('tokens.h.out')}</Key></div>
      </div>
      <div className="panel sec">
        <h2><IconPulse size={16} aria-hidden />{t('tokens.recent')}</h2>
        <DataTable textCols={3} heads={[t('tokens.h.time'), t('tokens.h.role'), t('tokens.h.model'), t('tokens.h.in'), t('tokens.h.out'), t('tokens.h.cost')]} empty={t('tokens.noCalls')}
          rows={u.recent.map((r) => [dateTime(r.ts), ROLE_NAMES[r.role] ?? r.role, `${r.provider}/${r.model}`, fmt(r.input), fmt(r.output), r.cost == null ? '-' : usd(r.cost, true)])} />
      </div>
    </>
  );
}

export function TokensPage() {
  const [days, setDays] = useState(30), query = useQuery(q.usage(days));
  return (
    <>
      <PageHead title={t('tokens.title')} icon={IconChart}>
        <select aria-label={t('tokens.period')} value={days} onChange={(e) => setDays(Number(e.target.value))}>{PERIODS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>
      </PageHead>
      <Async query={query}>{(u) => <Usage u={u} />}</Async>
    </>
  );
}
