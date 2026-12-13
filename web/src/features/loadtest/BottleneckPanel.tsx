// Di mana bottleneck-nya: kesimpulan, temuan berperingkat dengan bukti dan saran, dan pemakaian tiap komponen per tahap.
import { Badge, type Tone } from '@/components/ui/Badge';
import { Hint } from '@/components/ui/Layout';
import { IconAlert } from '@/components/icons';
import { ROLE_LABEL } from './ArchitectureView';
import { t } from '@/i18n';
import type { BottleneckReport, Confidence, UsageRow } from './types';

const CONF: Record<Confidence, [Tone, string]> = { terukur: ['bad', t('loadtest.conf.terukur')], kuat: ['warn', t('loadtest.conf.kuat')], dugaan: ['mute', t('loadtest.conf.dugaan')] };
const pct = (v: number | null): string => (v === null ? '-' : `${Math.round(v * 100)}%`);
const heat = (v: number | null): string => (v === null ? 'heat' : v >= 0.85 ? 'heat bad' : v >= 0.6 ? 'heat warn' : 'heat ok');
const roleName = (u: UsageRow): string => (u.role === 'host' ? t('loadtest.bn.host') : ROLE_LABEL[u.role]);

function UsageTable({ usage }: { usage: UsageRow[] }) {
  if (!usage.length) return null;
  const stages = usage[0]!.stages;
  return (
    <div className="tbl-wrap"><table className="tbl cards" aria-label={t('loadtest.bn.usageAria')}>
      <thead><tr><th>{t('loadtest.bn.component')}</th>{stages.map((s) => <th key={s.idx}>{t('loadtest.bn.stage', { n: s.idx + 1 })} <span className="lbl">({s.vus})</span></th>)}</tr></thead>
      <tbody>{usage.map((u) => (
        <tr key={u.service}>
          <td data-label={t('loadtest.bn.component')}><strong>{u.service === '_host' ? t('loadtest.bn.testServer') : u.service}</strong><div className="lbl">{roleName(u)}</div></td>
          {u.stages.map((s) => { const top = s.cpu === null && s.mem === null ? null : Math.max(s.cpu ?? 0, s.mem ?? 0); return (
            <td key={s.idx} data-label={t('loadtest.bn.stageUsers', { n: s.idx + 1, vus: s.vus })} className={heat(top)} title={t('loadtest.bn.cpuMem', { cpu: pct(s.cpu), mem: pct(s.mem) })}>{pct(top)}</td>); })}
        </tr>))}</tbody>
    </table></div>
  );
}

export function BottleneckPanel({ report }: { report: BottleneckReport }) {
  const worst = report.findings[0]?.confidence, tone = !report.findings.length ? 'ok' : worst === 'terukur' ? 'bad' : 'warn';
  return (
    <div className="stack">
      <div className={`verdict ${tone}`} role="status">
        <b>{report.headline}</b>
        <p><Badge tone={report.basis === 'terukur' ? 'ok' : 'mute'}>{report.basis === 'terukur' ? t('loadtest.bn.measured') : t('loadtest.bn.estimated')}</Badge>{report.stageIdx !== null && <span className="lbl">{t('loadtest.bn.analyzedAt', { n: report.stageIdx + 1 })}</span>}</p>
      </div>
      {report.cautions.map((c) => <Hint key={c} icon={IconAlert}><span>{c}</span></Hint>)}
      {report.findings.map((f, i) => { const [ctone, clabel] = CONF[f.confidence]; return (
        <article key={`${f.component}-${i}`} className="finding">
          <div className="row"><b>{i + 1}. {f.title}</b><Badge tone={ctone}>{clabel}</Badge>{f.role !== 'tidak diketahui' && f.role !== 'generator' && f.role !== 'host' && <Badge tone="mute">{ROLE_LABEL[f.role]}</Badge>}</div>
          <ul className="lbl">{f.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
          {f.advice.length > 0 && <div><span className="lbl">{t('loadtest.bn.todo')}</span><ul>{f.advice.map((a) => <li key={a}>{a}</li>)}</ul></div>}
        </article>); })}
      {report.usage.length > 0 && <><h3>{t('loadtest.bn.usageTitle')}</h3><p className="lbl" style={{ margin: 0 }}>{t('loadtest.bn.usageNote')}</p><UsageTable usage={report.usage} /></>}
      {report.basis === 'perkiraan' && <p className="lbl">{t('loadtest.bn.estNote')}</p>}
    </div>
  );
}
