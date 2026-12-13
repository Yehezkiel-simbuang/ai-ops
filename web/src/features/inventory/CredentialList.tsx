// Daftar kredensial (dipakai di Vault global dan di halaman server): ungkap, rotasi, riwayat versi, ubah, hapus.
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useAction } from '@/api/queries';
import type { Credential, CredentialVersion, Revealed } from '@/api/types';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Empty, Item, List } from '@/components/ui/Layout';
import { Modal, ModalTitle } from '@/components/ui/Modal';
import { IconEye, IconHistory, IconRefresh, IconTrash, IconWrench } from '@/components/icons';
import { del, get, post } from '@/lib/api';
import { ago, dateStr } from '@/lib/format';
import { t } from '@/i18n';
import { CredentialDialog } from './CredentialDialog';

const REVEAL_NOTE = t('inventory.cred.auditNote');

function VersionsDialog({ credential, onClose }: { credential: Credential; onClose: () => void }) {
  const { askPassword, showSecret } = useDialogs();
  const versions = useQuery({ queryKey: ['credentials', credential.id, 'versions'], queryFn: () => get<CredentialVersion[]>(`/api/credentials/${credential.id}/versions`) });
  const view = async (v: CredentialVersion) => {
    const password = await askPassword(t('inventory.cred.confirmOld'));
    if (!password) return;
    const r = await post<Revealed>(`/api/credential-versions/${v.id}/reveal`, { password });
    showSecret(t('inventory.cred.versionTitle', { date: dateStr(r.changed_at) }), t('inventory.cred.oldPwOf', { label: credential.label }), r.secret);
  };
  return (
    <>
      <ModalTitle><IconHistory size={16} aria-hidden />{t('inventory.cred.history', { label: credential.label })}</ModalTitle>
      {versions.data?.length
        ? <List>{versions.data.map((v, i) => <Item key={v.id} title={`${i === 0 ? t('inventory.cred.current') : ''}${dateStr(v.changed_at)}`} sub={[t('inventory.cred.changedBy', { who: v.changed_by ?? '-' })]}><Button icon={IconEye} onClick={() => view(v)}>{t('inventory.cred.view')}</Button></Item>)}</List>
        : <Empty>{versions.isPending ? t('inventory.cred.loading') : t('inventory.cred.none')}</Empty>}
      <div className="row actions" style={{ marginTop: 12 }}><Button onClick={onClose}>{t('inventory.cred.close')}</Button></div>
    </>
  );
}

/** Tombol aksi satu kredensial beserta dialognya; dipakai di daftar (halaman server) dan di tabel Vault. */
export function CredentialActions({ c }: { c: Credential }) {
  const { confirm, askPassword, showSecret } = useDialogs();
  const [editing, setEditing] = useState(false), [showVersions, setShowVersions] = useState(false);
  const invalidate = [['vault'], ['servers', c.server_id ?? 0, 'credentials'], ['inventory'], ['overview']];

  const reveal = useAction(async () => {
    const password = await askPassword(t('inventory.cred.askReveal', { label: c.label, note: REVEAL_NOTE }));
    if (!password) return null;
    return post<Revealed>(`/api/credentials/${c.id}/reveal`, { password });
  }, { invalidate, onSuccess: (r) => { if (r) showSecret(c.label, r.username ? t('inventory.cred.userLine', { user: r.username }) : undefined, r.secret); } });
  const rotate = useAction(async () => {
    if (!(await confirm(t('inventory.cred.confirmRotate', { label: c.label }), t('inventory.cred.newPwBtn')))) return null;
    return post<Revealed>(`/api/credentials/${c.id}/rotate`, { length: 28 });
  }, { invalidate, onSuccess: (r) => { if (r) showSecret(t('inventory.cred.newPwTitle', { label: c.label }), t('inventory.cred.newPwNote'), r.secret); } });
  const remove = useAction(async () => { if (await confirm(t('inventory.cred.confirmDel', { label: c.label }), t('inventory.cred.delete'))) await del(`/api/credentials/${c.id}`); }, { invalidate });

  return (
    <>
      {c.has_secret && <Button icon={IconEye} title={t('inventory.cred.revealTitle')} onClick={() => reveal.mutateAsync()}>{t('inventory.cred.reveal')}</Button>}
      <Button icon={IconRefresh} title={t('inventory.cred.newPwBtn')} onClick={() => rotate.mutateAsync()}>{t('inventory.cred.rotate')}</Button>
      {c.versions > 1 && <Button icon={IconHistory} onClick={() => setShowVersions(true)}>{t('inventory.cred.historyBtn')}</Button>}
      <Button icon={IconWrench} aria-label={t('inventory.cred.editLabel', { label: c.label })} onClick={() => setEditing(true)} />
      <Button icon={IconTrash} aria-label={t('inventory.cred.deleteLabel', { label: c.label })} onClick={() => remove.mutateAsync()} />
      <CredentialDialog open={editing} onClose={() => setEditing(false)} serverId={c.server_id} credential={c} />
      <Modal open={showVersions} onClose={() => setShowVersions(false)}><VersionsDialog credential={c} onClose={() => setShowVersions(false)} /></Modal>
    </>
  );
}

export const credentialBadges = (c: Credential) => (
  <>
    {c.rotation_overdue ? <Badge tone="bad">{t('inventory.cred.rotOverdue')}</Badge> : c.rotation_due_at ? <Badge>{t('inventory.cred.rotDue', { date: dateStr(c.rotation_due_at) })}</Badge> : null}
    {c.expired ? <Badge tone="bad">{t('inventory.cred.expired')}</Badge> : c.expires_at ? <Badge tone="warn">{t('inventory.cred.validUntil', { date: dateStr(c.expires_at) })}</Badge> : null}
  </>
);

function CredentialRow({ c, withServer }: { c: Credential; withServer: boolean }) {
  const title = `${withServer && c.server_name ? `${c.server_name} | ` : ''}${c.label}`;
  return (
    <Item top title={title} sub={[
      <><Badge>{c.kind}</Badge>{' '}{c.username ? <span className="mono">{c.username}</span> : <span className="lbl">{t('inventory.cred.noUser')}</span>}{c.url ? ` | ${c.url}` : ''}{c.port ? `:${c.port}` : ''}</>,
      c.notes,
      `${t('inventory.cred.rotatedLine', { date: dateStr(c.rotated_at), age: c.age_days })}${c.last_revealed ? t('inventory.cred.lastViewed', { ago: ago(c.last_revealed) }) : ''}`
    ]}>
      {credentialBadges(c)}
      <CredentialActions c={c} />
    </Item>
  );
}

export function CredentialList({ credentials, withServer = false, empty }: { credentials: Credential[]; withServer?: boolean; empty: string }) {
  if (!credentials.length) return <Empty>{empty}</Empty>;
  return <List>{credentials.map((c) => <CredentialRow key={c.id} c={c} withServer={withServer} />)}</List>;
}
