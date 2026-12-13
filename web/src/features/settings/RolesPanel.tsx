// Model per peran: tiap peran (Setup, Monitoring, Chat, Audit) bisa memakai penyedia dan model berbeda.
import { useState } from 'react';
import { useAction } from '@/api/queries';
import type { AppConfig, RoleTest } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { IconBolt, IconCheck, IconEye, IconShield, IconSpark, IconWrench, type IconType } from '@/components/icons';
import { post } from '@/lib/api';
import { t } from '@/i18n';

const ROLES: Array<{ id: string; label: string; icon: IconType; hint: string }> = [
  { id: 'setup', label: t('settings.role.setup'), icon: IconWrench, hint: t('settings.role.setup.hint') },
  { id: 'monitor', label: t('settings.role.monitor'), icon: IconEye, hint: t('settings.role.monitor.hint') },
  { id: 'chat', label: t('settings.role.chat'), icon: IconSpark, hint: t('settings.role.chat.hint') },
  { id: 'audit', label: t('settings.role.audit'), icon: IconShield, hint: t('settings.role.audit.hint') }
];

function RoleCard({ role, config }: { role: (typeof ROLES)[number]; config: AppConfig }) {
  const current = config.roles[role.id], providers = Object.entries(config.providers);
  const [provider, setProvider] = useState(current?.provider ?? ''), [model, setModel] = useState(current?.model ?? '');
  const [models, setModels] = useState<string[]>([]), [result, setResult] = useState('');
  const save = useAction(() => post('/api/role', { role: role.id, provider, model }), { success: t('settings.role.saved', { label: role.label }), invalidate: [['config'], ['overview']] });
  const fetchModels = useAction((id: string) => post<{ models: string[] }>('/api/models', { id }), { onSuccess: (r) => setModels(r.models) });
  const test = useAction(() => { setResult(t('settings.role.calling')); return post<RoleTest>('/api/test', { role: role.id }); }, {
    onSuccess: (r) => setResult(t('settings.role.reply', { text: r.text.trim(), in: r.usage.input, out: r.usage.output, ms: r.ms }))
  });
  const Icon = role.icon;
  return (
    <div className="panel">
      <div className="row" style={{ marginBottom: 8 }}><b><Icon size={16} aria-hidden /> {role.label}</b><span className="lbl">{role.hint}</span></div>
      <div className="cols tight">
        <Field label={t('settings.role.provider')}>
          <select aria-label={t('settings.role.providerAria', { label: role.label })} value={provider} onChange={(e) => { setProvider(e.target.value); if (e.target.value) fetchModels.mutate(e.target.value); }}>
            <option value="">{providers.length ? t('settings.role.choose') : t('settings.role.addFirst')}</option>
            {providers.map(([id, p]) => <option key={id} value={id}>{p.label}</option>)}
          </select>
        </Field>
        <Field label={t('settings.role.model')}>
          <input className="mono" value={model} onChange={(e) => setModel(e.target.value)} placeholder={t('settings.role.modelPh')} list={`models-${role.id}`} aria-label={t('settings.role.modelAria', { label: role.label })} />
          <datalist id={`models-${role.id}`}>{models.map((m) => <option key={m} value={m} />)}</datalist>
        </Field>
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <Button primary icon={IconCheck} onClick={() => save.mutateAsync()}>{t('settings.save')}</Button>
        <Button icon={IconBolt} onClick={() => test.mutateAsync()}>{t('settings.role.test')}</Button>
      </div>
      {result && <div className="note">{result}</div>}
    </div>
  );
}

export function RolesPanel({ config }: { config: AppConfig }) {
  return <div className="form">{ROLES.map((r) => <RoleCard key={r.id} role={r} config={config} />)}</div>;
}
