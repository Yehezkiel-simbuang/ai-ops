// Agen kecil di server: status, kunci HMAC, panduan pemasangan (rahasia hanya tampil sekali).
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { q, useAction } from '@/api/queries';
import type { AgentGuide, AgentStatus, ExecPath } from '@/api/types';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { Async } from '@/components/ui/Async';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Empty, Hint, Item, List, PageHead } from '@/components/ui/Layout';
import { IconAlert, IconBook, IconCopy, IconKey, IconPulse, IconShield, IconTerminal, IconTrash } from '@/components/icons';
import { del, post } from '@/lib/api';
import { ago } from '@/lib/format';
import { copyText } from '@/lib/clipboard';
import { toast } from '@/lib/toast';
import { EXEC_PATHS } from '@/features/incidents/RecommendationView';
import { t } from '@/i18n';

function StatusList({ a, path }: { a: AgentStatus; path: ExecPath }) {
  return (
    <List>
      <Item title={a.online ? t('agent.online') : t('agent.offline')} sub={[`${t('agent.lastSeen', { ago: ago(a.last_seen) })}${a.version ? ` | ${t('agent.version', { v: a.version })}` : ''}${a.hostname ? ` | ${a.hostname}` : ''}`]}>
        <Badge tone={a.online ? 'ok' : 'bad'}>{a.online ? t('agent.bOnline') : t('agent.bOffline')}</Badge>
      </Item>
      <Item title={t('agent.execTitle')} sub={[a.exec_enabled ? t('agent.execOn') : t('agent.execOff')]}>
        <Badge tone={a.exec_enabled ? 'warn' : 'mute'}>{a.exec_enabled ? t('agent.bExecOn') : t('agent.bExecOff')}</Badge>
      </Item>
      <Item title={t('agent.pathTitle')} sub={[EXEC_PATHS[path]]} />
      <Item title={t('agent.openCrit')} sub={[a.open_keys?.length ? a.open_keys.join(', ') : t('agent.none')]} />
    </List>
  );
}

function InstallGuide({ guide }: { guide: AgentGuide }) {
  const copy = async () => { if (await copyText(guide.script)) toast(t('agent.copied')); else toast(t('agent.copyFail'), true); };
  return (
    <section className="sec">
      <h2><IconTerminal size={16} aria-hidden />{t('agent.guideTitle')}</h2>
      {(guide.warnings ?? []).map((w) => <Hint key={w} icon={IconAlert}>{w}</Hint>)}
      <Hint icon={IconAlert}>{t('agent.secretOnce')}</Hint>
      <textarea className="mono" readOnly value={guide.script} aria-label={t('agent.scriptAria')} style={{ minHeight: 340, width: '100%', fontSize: '.76rem' }} onFocus={(e) => e.currentTarget.select()} />
      <div className="row" style={{ marginTop: 8 }}><Button icon={IconCopy} onClick={copy}>{t('agent.copy')}</Button></div>
    </section>
  );
}

export function AgentPage() {
  const id = Number(useParams().id), { confirm } = useDialogs();
  const servers = useQuery(q.servers()), overview = useQuery(q.agent(id));
  const server = servers.data?.find((s) => s.id === id);
  const [exec, setExec] = useState(false), [guide, setGuide] = useState<AgentGuide | null>(null);
  const invalidate = [['servers', id, 'agent'], ['servers']];
  const issue = useAction(() => post<AgentGuide>(`/api/servers/${id}/agent`, { exec }), { invalidate, onSuccess: setGuide });
  const remove = useAction(() => del(`/api/servers/${id}/agent`), { invalidate, onSuccess: () => setGuide(null) });

  if (servers.data && !server) return <><PageHead title={t('agent.title')} icon={IconShield} /><Empty>{t('agent.pickServer')}</Empty></>;
  return (
    <>
      <PageHead title={t('agent.titleFor', { name: server?.name ?? '' })} icon={IconShield}><Badge tone="acc" to="/server">{t('agent.serverBadge')}</Badge></PageHead>
      <Hint icon={IconBook}><span>{t('agent.hintA')}<b>HTTPS</b>{t('agent.hintB')}<Link to="/panduan?bagian=agen">{t('agent.hintLink')}</Link>.</span></Hint>
      <Async query={overview}>{(d) => {
        const a = d.agent;
        const create = async () => {
          if (a && !(await confirm(t('agent.confirmRotate'), t('agent.rotate')))) return;
          await issue.mutateAsync();
        };
        const removeAgent = async () => { if (await confirm(t('agent.confirmRemove'), t('agent.delete'))) await remove.mutateAsync(); };
        return (
          <>
            <div className="cols">
              <div><h2><IconPulse size={16} aria-hidden />{t('agent.status')}</h2>{a ? <StatusList a={a} path={d.path} /> : <Empty>{t('agent.notInstalled')}</Empty>}</div>
              <div>
                <h2><IconKey size={16} aria-hidden />{a ? t('agent.keyTitle') : t('agent.installTitle')}</h2>
                <label className="checkline" style={{ marginBottom: 10 }}><input type="checkbox" checked={exec} onChange={(e) => setExec(e.target.checked)} /><span>{t('agent.allowExec')}</span></label>
                <div className="row">
                  <Button primary icon={IconKey} onClick={create}>{a ? t('agent.rotateReprint') : t('agent.createKey')}</Button>
                  {a && <Button icon={IconTrash} onClick={removeAgent}>{t('agent.remove')}</Button>}
                </div>
                <p className="lbl" style={{ marginTop: 10 }}>{t('agent.sends')}</p>
              </div>
            </div>
            {guide && <InstallGuide guide={guide} />}
          </>
        );
      }}</Async>
    </>
  );
}
