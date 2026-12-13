// Formulir kredensial (baru/ubah) dengan pembuat password dan username otomatis.
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { q, useAction } from '@/api/queries';
import type { Credential, CredentialInput, CredentialKind, CredentialSaved, GeneratedSecret } from '@/api/types';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { Button } from '@/components/ui/Button';
import { Field, useForm } from '@/components/ui/Field';
import { Modal, ModalTitle } from '@/components/ui/Modal';
import { IconCheck, IconClose, IconKey, IconRefresh } from '@/components/icons';
import { post, put } from '@/lib/api';
import { dateInputToMs, dateStr } from '@/lib/format';
import { t } from '@/i18n';

const KINDS: Array<[CredentialKind, string]> = [['ssh', t('inventory.kind.ssh')], ['password', t('inventory.kind.password')], ['database', t('inventory.kind.database')], ['web', t('inventory.kind.web')], ['api_key', t('inventory.kind.api_key')], ['ssh_key', t('inventory.kind.ssh_key')], ['other', t('inventory.kind.other')]];

interface Props { open: boolean; onClose: () => void; serverId: number | null; credential?: Credential }

function Form({ serverId: fixedServerId, credential, onClose }: Omit<Props, 'open'>) {
  const pickable = fixedServerId === null && !credential, servers = useQuery({ ...q.servers(), enabled: pickable }), [picked, setPicked] = useState('');
  const serverId = fixedServerId ?? (picked ? Number(picked) : null);
  const { showSecret } = useDialogs();
  const { values, bind, bindCheck, set } = useForm({
    label: credential?.label ?? '', kind: credential?.kind ?? 'ssh', username: credential?.username ?? '', secret: '', url: credential?.url ?? '', port: credential?.port ?? '',
    notes: credential?.notes ?? '', rot: credential?.rotate_every_days ?? '', exp: credential?.expires_at ? dateStr(credential.expires_at) : '',
    length: 24, symbols: true, avoidAmbiguous: true
  });
  const [revealText, setRevealText] = useState(false);
  const generator = { length: Number(values.length), symbols: Boolean(values.symbols), avoidAmbiguous: Boolean(values.avoidAmbiguous) };
  const invalidate = [['vault'], ['servers', serverId ?? 0, 'credentials'], ['inventory'], ['overview']];

  const generate = useAction(() => post<GeneratedSecret>('/api/vault/generate', generator), { onSuccess: (r) => { set('secret', r.password); setRevealText(true); } });
  const generateUser = useAction(() => post<GeneratedSecret>('/api/vault/generate', { username_prefix: values.label || 'svc' }), { onSuccess: (r) => set('username', r.username) });
  const save = useAction(async () => {
    const body: CredentialInput = {
      label: String(values.label), kind: values.kind as CredentialKind, username: String(values.username), url: String(values.url), port: values.port === '' ? null : Number(values.port), notes: String(values.notes),
      rotate_every_days: values.rot === '' ? null : Number(values.rot), expires_at: values.exp ? (dateInputToMs(String(values.exp), '23:59:59') ?? null) : null
    };
    if (values.secret) body.secret = String(values.secret); else if (!credential) body.generate = generator;
    if (credential) return put<CredentialSaved>(`/api/credentials/${credential.id}`, body);
    return post<CredentialSaved>(serverId ? `/api/servers/${serverId}/credentials` : '/api/vault', body);
  }, {
    success: (r) => (r.generated ? null : t('inventory.cred.saved')), invalidate,
    onSuccess: (r) => {
      onClose();
      if (r.generated) showSecret(t('inventory.cred.generatedTitle', { label: String(values.label) }), t('inventory.cred.generatedNote'), r.generated);
    }
  });

  return (
    <form className="form" autoComplete="off" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <ModalTitle><IconKey size={16} aria-hidden />{credential ? t('inventory.cred.edit') : t('inventory.cred.new')}</ModalTitle>
      {pickable && (
        <Field label={t('inventory.cred.serverOpt')}><select aria-label={t('inventory.cred.server')} value={picked} onChange={(e) => setPicked(e.target.value)}>
          <option value="">{t('inventory.cred.general')}</option>{servers.data?.map((sv) => <option key={sv.id} value={sv.id}>{sv.name} ({sv.host})</option>)}
        </select></Field>
      )}
      <Field label={t('inventory.cred.label')}><input required placeholder={t('inventory.cred.labelPh')} {...bind('label')} /></Field>
      <Field label={t('inventory.cred.kind')}><select {...bind('kind')}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <div className="cols tight" style={{ alignItems: 'end' }}>
        <Field label={t('inventory.cred.username')}><input autoComplete="off" {...bind('username')} /></Field>
        <Button icon={IconRefresh} onClick={() => generateUser.mutateAsync()}>{t('inventory.cred.genUser')}</Button>
      </div>
      <Field label={credential ? t('inventory.cred.newPw') : t('inventory.cred.pw')}>
        <input type={revealText ? 'text' : 'password'} autoComplete="new-password" spellCheck={false} placeholder={credential ? t('inventory.cred.pwKeep') : t('inventory.cred.pwPh')} {...bind('secret')} />
      </Field>
      <div className="row">
        <Button icon={IconKey} onClick={() => generate.mutateAsync()}>{t('inventory.cred.genPw')}</Button>
        <label className="checkline"><input type="number" min={8} max={128} className="input-md" aria-label={t('inventory.cred.pwLen')} {...bind('length')} /><span>{t('inventory.cred.chars')}</span></label>
        <label className="checkline"><input type="checkbox" {...bindCheck('symbols')} /><span>{t('inventory.cred.symbols')}</span></label>
        <label className="checkline"><input type="checkbox" {...bindCheck('avoidAmbiguous')} /><span>{t('inventory.cred.ambiguous')}</span></label>
      </div>
      <div className="cols tight"><Field label={t('inventory.cred.url')}><input placeholder={t('inventory.cred.urlPh')} {...bind('url')} /></Field><Field label={t('inventory.cred.port')}><input type="number" min={1} max={65535} {...bind('port')} /></Field></div>
      <Field label={t('inventory.cred.notes')}><input {...bind('notes')} /></Field>
      <div className="cols tight">
        <Field label={t('inventory.cred.rotEvery')}><input type="number" min={1} max={3650} placeholder={t('inventory.cred.rotPh')} {...bind('rot')} /></Field>
        <Field label={t('inventory.cred.expires')}><input type="date" {...bind('exp')} /></Field>
      </div>
      <div className="row actions"><button type="submit" className="primary" disabled={save.isPending}><IconCheck size={16} aria-hidden />{t('inventory.cred.save')}</button><Button icon={IconClose} onClick={onClose}>{t('inventory.cred.cancel')}</Button></div>
    </form>
  );
}

export function CredentialDialog({ open, onClose, serverId, credential }: Props) {
  return <Modal open={open} onClose={onClose}><Form serverId={serverId} credential={credential} onClose={onClose} /></Modal>;
}
