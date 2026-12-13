// Cek CVE: ketik nomor CVE, lihat apakah server Anda terdampak, apakah patch sudah ada, dan apa yang bisa dilakukan sekarang.
// Yang resmi (teks mitigasi dari Ubuntu) dan yang umum (langkah wajar, bukan penawar khusus CVE itu) diberi label berbeda.
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAction } from '@/api/queries';
import { Async } from '@/components/ui/Async';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Empty, Hint, Item, List, Note, PageHead, Section } from '@/components/ui/Layout';
import { IconAlert, IconCheck, IconEye, IconList, IconServer, IconShield, IconTrash } from '@/components/icons';
import { del, post } from '@/lib/api';
import { ago } from '@/lib/format';
import { toast } from '@/lib/toast';
import { Feed } from './Feed';
import { CVE_RE, cveQ } from './queries';
import type { Advice, CveLookup, ServerVerdict, Verdict } from './types';
import { t } from '@/i18n';

export const VERDICT: Record<Verdict, [Tone, string]> = {
  rentan_tanpa_patch: ['bad', t('cve.vVulnNoPatch')], rentan_patch_tersedia: ['warn', t('cve.vVulnPatch')], tidak_diketahui: ['mute', t('cve.unrated')], aman: ['ok', t('cve.vSafe')], tidak_terdampak: ['ok', t('cve.vNotAffected')]
};
const statusTone = (s: string): Tone => (s === 'released' ? 'ok' : s === 'pending' ? 'warn' : s === 'not-affected' || s === 'DNE' ? 'mute' : 'bad');
const statusText = (s: string, fixed: string): string => (s === 'released' ? t('cve.released', { fixed }) : s === 'pending' ? t('cve.pending', { fixed }) : s === 'not-affected' ? t('cve.notAffected') : s === 'DNE' ? t('cve.doesNotExist') : s === 'needed' ? t('cve.needed') : s);

function ServerRow({ s }: { s: ServerVerdict }) {
  const [tone, text] = VERDICT[s.verdict];
  const sub = [`${s.host}${s.os ? ` | ${s.os}` : ''}${s.kernel ? ` | ${t('cve.kernel', { k: s.kernel })}` : ''}`, ...s.packages.filter((p) => p.verdict !== 'tidak_terdampak').slice(0, 3).map((p) => `${p.name}: ${p.text}`), ...(s.note ? [s.note] : [])];
  return <Item to="/server" title={s.name} sub={sub}><Badge tone={tone}>{text}</Badge></Item>;
}

function AdviceRow({ a }: { a: Advice }) {
  return (
    <li className="finding">
      <div className="row"><Badge tone={a.kind === 'resmi' ? 'info' : 'mute'}>{a.kind === 'resmi' ? t('cve.kindOfficial') : a.kind === 'umum' ? t('cve.kindGeneral') : a.kind}</Badge> <b>{a.title}</b></div>
      <div className="lbl">{a.text}</div>
      {a.link && <Badge tone="acc" to={a.link}>{t('cve.openPatch')}</Badge>}
    </li>
  );
}

function Result({ d }: { d: CveLookup }) {
  const watch = useAction(() => (d.watching ? del(`/api/cve/${d.id}/watch`) : post(`/api/cve/${d.id}/watch`)), {
    success: d.watching ? t('cve.unwatched') : t('cve.watched'), invalidate: [['cve']]
  });
  if (!d.found) return <Empty>{t('cve.notFound', { id: d.id, ubuntu: d.sources.ubuntu, osv: d.sources.osv })}</Empty>;
  return (
    <div className="stack">
      <div className="panel stack">
        <div className="row">
          <h2 style={{ margin: 0 }}>{d.id}</h2>
          {d.priority && <Badge tone={d.priority === 'critical' || d.priority === 'high' ? 'bad' : 'warn'}>{t('cve.priority', { p: d.priority })}</Badge>}
          {d.cvss != null && <Badge tone={d.cvss >= 9 ? 'bad' : d.cvss >= 7 ? 'warn' : 'mute'}>CVSS {d.cvss.toFixed(1)}</Badge>}
          {d.kev === true ? <Badge tone="bad" icon={IconAlert}>{t('cve.exploited')}</Badge> : <Badge tone="mute">{d.kev === false ? t('cve.notKev') : t('cve.kevNotLoaded')}</Badge>}
          <Button icon={d.watching ? IconTrash : IconEye} onClick={() => watch.mutateAsync()} disabled={watch.isPending}>{d.watching ? t('cve.unwatch') : t('cve.watch')}</Button>
        </div>
        <p>{d.summary}</p>
        <div className="lbl">
          {d.published ? t('cve.published', { date: d.published.slice(0, 10) }) : ''}{d.updated ? ` | ${t('cve.updated', { date: d.updated.slice(0, 10) })}` : ''} | {t('cve.sources', { ubuntu: d.sources.ubuntu, osv: d.sources.osv })}
          {d.references.slice(0, 3).map((u) => <span key={u}> | <a href={u} target="_blank" rel="noreferrer">{u.replace(/^https?:\/\//, '').slice(0, 48)}</a></span>)}
        </div>
      </div>

      <Section title={t('cve.yourServers')} icon={IconServer}>
        {d.servers.length ? <List>{d.servers.map((s) => <ServerRow key={s.server_id} s={s} />)}</List> : <Empty>{t('cve.noServers')}</Empty>}
      </Section>

      {d.advice.length > 0 && (
        <Section title={t('cve.whatToDo')} icon={IconCheck}>
          <ul className="plain stack">{d.advice.map((a, i) => <AdviceRow key={`${a.title}-${i}`} a={a} />)}</ul>
          <Note>{t('cve.noteA')}<b>{t('cve.kindOfficial')}</b>{t('cve.noteB')}<b>{t('cve.kindGeneral')}</b>{t('cve.noteC')}</Note>
        </Section>
      )}

      {d.matrix.length > 0 && (
        <Section title={t('cve.matrixTitle')} icon={IconList}>
          <div className="tbl-wrap"><table className="tbl" aria-label={t('cve.matrixAria')}>
            <thead><tr><th>{t('cve.package')}</th>{d.matrixReleases.map((r) => <th key={r}>{d.releaseLabels[r] ?? r}</th>)}</tr></thead>
            <tbody>{d.matrix.map((p) => (
              <tr key={p.name}><td><code>{p.name}</code></td>{d.matrixReleases.map((r) => { const st = p.statuses[r]; return <td key={r}>{st ? <Badge tone={statusTone(st.status)}>{statusText(st.status, st.fixed)}</Badge> : '-'}</td>; })}</tr>
            ))}</tbody>
          </table></div>
          {d.matrixTotal > d.matrix.length && <p className="lbl">{t('cve.showing', { n: d.matrix.length, total: d.matrixTotal })}</p>}
        </Section>
      )}
      {d.description && <details><summary>{t('cve.fullDesc')}</summary><pre className="out">{d.description}</pre></details>}
    </div>
  );
}

export function CvePage() {
  const { id = '' } = useParams(), navigate = useNavigate(), [text, setText] = useState(id);
  useEffect(() => { setText(id); }, [id]);
  const valid = CVE_RE.test(id), result = useQuery({ ...cveQ.lookup(id), enabled: valid }), watches = useQuery(cveQ.watches());
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = text.trim().toUpperCase(); if (!CVE_RE.test(v)) { toast(t('cve.badFormat'), true); return; }
    navigate(`/cve/${v}`);
  };
  return (
    <>
      <PageHead title={t('cve.pageTitle')} icon={IconShield} />
      <Note>{t('cve.intro')}</Note>
      <form className="row" onSubmit={submit} style={{ margin: '12px 0' }}>
        <input id="cve-id" aria-label={t('cve.numberAria')} placeholder="CVE-2026-98432" value={text} onChange={(e) => setText(e.target.value)} style={{ maxWidth: 260 }} />
        <Button primary type="submit" icon={IconShield} disabled={result.isFetching}>{t('cve.check')}</Button>
      </form>
      {id && !valid && <Hint icon={IconAlert}>{t('cve.invalid', { id })}</Hint>}
      {valid && <Async query={result}>{(d) => <Result d={d} />}</Async>}
      {!id && <Feed />}
      <Section title={t('cve.watchedTitle')} icon={IconEye}>
        <Async query={watches}>{(rows) => rows.length ? (
          <List>{rows.map((w) => <Item key={w.cve} to={`/cve/${w.cve}`} title={w.cve} sub={[`${w.state.map((s) => `${s.key}: ${s.value}`).join(', ') || t('cve.noData')} | ${t('cve.checked', { ago: ago(w.last_check) })}${w.notified ? ` | ${t('cve.lastNotified', { ago: ago(w.notified) })}` : ''}`]} />)}</List>
        ) : <Empty>{t('cve.noWatches')}</Empty>}</Async>
      </Section>
    </>
  );
}
