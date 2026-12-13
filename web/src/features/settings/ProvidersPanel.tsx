// Penyedia model + API key (dienkripsi di server; key lengkap tidak pernah ditampilkan).
import { useState } from 'react';
import { useAction } from '@/api/queries';
import type { AppConfig, Provider } from '@/api/types';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field, useForm } from '@/components/ui/Field';
import { Empty, Item, List } from '@/components/ui/Layout';
import { Modal, ModalTitle } from '@/components/ui/Modal';
import { IconCheck, IconClose, IconList, IconOk, IconPlus, IconTrash, IconWrench } from '@/components/icons';
import { del, post } from '@/lib/api';
import { toast } from '@/lib/toast';
import { t } from '@/i18n';

const BLANK = { id: '', label: '', type: 'openai', baseUrl: '', apiKey: '' };
const API_TYPES: Array<[string, string]> = [['openai', t('settings.pv.apiOpenai')], ['anthropic', 'Anthropic'], ['google', 'Google Gemini']];

function ProviderForm({ config, editing, onDone }: { config: AppConfig; editing: (Provider & { id: string }) | null; onDone: () => void }) {
  const { values, bind, set, reset } = useForm(editing ? { id: editing.id, label: editing.label, type: editing.type, baseUrl: editing.baseUrl, apiKey: '' } : BLANK);
  const preset = config.presets.find((p) => p.id === values.id);
  const save = useAction(
    () => post('/api/provider', { ...values, id: String(values.id).trim(), keyless: preset?.keyless ?? false }),
    { success: t('settings.pv.saved'), invalidate: [['config']], onSuccess: () => { reset(BLANK); onDone(); } }
  );
  const applyPreset = (id: string) => {
    const p = config.presets.find((x) => x.id === id);
    if (!p) return;
    set('id', p.id); set('label', p.label); set('type', p.type); set('baseUrl', p.baseUrl);
  };
  return (
    <form className="form" autoComplete="off" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <ModalTitle><IconPlus size={16} aria-hidden />{editing ? t('settings.pv.edit', { name: editing.label }) : t('settings.pv.add')}</ModalTitle>
      <Field label={t('settings.pv.preset')}>
        <select aria-label={t('settings.pv.presetAria')} value="" onChange={(e) => applyPreset(e.target.value)}>
          <option value="">{t('settings.pv.custom')}</option>{config.presets.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </Field>
      <div className="cols tight">
        <Field label="ID"><input required maxLength={32} readOnly={!!editing} {...bind('id')} /></Field>
        <Field label={t('settings.pv.display')}><input {...bind('label')} /></Field>
      </div>
      <div className="cols tight">
        <Field label={t('settings.pv.apiType')}><select {...bind('type')}>{API_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Base URL"><input className="mono" {...bind('baseUrl')} /></Field>
      </div>
      <Field label={<>API key {editing?.hasKey && <em style={{ fontStyle: 'normal' }}>{t('settings.pv.keepKey', { hint: editing.keyHint })}</em>}</>}>
        <input type="password" autoComplete="new-password" spellCheck={false} {...bind('apiKey')} />
      </Field>
      <div className="row actions">
        <button type="submit" className="primary" disabled={save.isPending}><IconCheck size={16} aria-hidden />{t('settings.save')}</button>
        <Button icon={IconClose} onClick={() => { reset(BLANK); onDone(); }}>{t('settings.cancel')}</Button>
      </div>
    </form>
  );
}

function ProviderRow({ id, p, onEdit }: { id: string; p: Provider; onEdit: () => void }) {
  const { confirm } = useDialogs();
  const models = useAction(() => post<{ models: string[] }>('/api/models', { id }), { onSuccess: (r) => toast(t('settings.pv.connected', { name: p.label, n: r.models.length })) });
  const remove = useAction(() => del(`/api/provider/${id}`), { invalidate: [['config']] });
  return (
    <Item title={p.label} sub={[`${id} | ${p.type} | ${p.baseUrl}`]}>
      {p.keyless ? <Badge tone="mute">{t('settings.pv.keyless')}</Badge> : p.hasKey ? <Badge tone="ok" icon={IconOk}>{p.keyHint}</Badge> : <Badge tone="warn">{t('settings.pv.keyEmpty')}</Badge>}
      <Button icon={IconList} title={t('settings.pv.testTitle')} onClick={() => models.mutateAsync()}>{t('settings.pv.models')}</Button>
      <Button icon={IconWrench} aria-label={t('settings.pv.edit', { name: p.label })} onClick={onEdit} />
      <Button icon={IconTrash} aria-label={t('settings.ch.deleteAria', { name: p.label })} onClick={async () => { if (await confirm(t('settings.pv.deleteConfirm', { name: p.label }), t('settings.delete'))) await remove.mutateAsync(); }} />
    </Item>
  );
}

/** Formulir ada di modal: `dialog` null = tertutup, '' = penyedia baru, selain itu = id yang diubah. */
export function ProvidersPanel({ config }: { config: AppConfig }) {
  const [dialog, setDialog] = useState<string | null>(null);
  const entries = Object.entries(config.providers), current = dialog ? config.providers[dialog] : undefined;
  return (
    <>
      <div className="row" style={{ marginBottom: 10 }}><Button primary icon={IconPlus} onClick={() => setDialog('')}>{t('settings.pv.add')}</Button></div>
      {entries.length ? <List>{entries.map(([id, p]) => <ProviderRow key={id} id={id} p={p} onEdit={() => setDialog(id)} />)}</List> : <Empty>{t('settings.pv.empty')}</Empty>}
      <Modal open={dialog !== null} onClose={() => setDialog(null)}>
        <ProviderForm key={dialog || 'baru'} config={config} editing={dialog && current ? { ...current, id: dialog } : null} onDone={() => setDialog(null)} />
      </Modal>
      <p className="lbl" style={{ marginTop: 10 }}>{t('settings.pv.encNote')}</p>
    </>
  );
}
