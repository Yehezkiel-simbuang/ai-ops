// Perakit susunan: pilih komponen (aplikasi, replika, load balancer, database, Redis, batas sumber daya) dan hasilkan docker-compose.yml.
import { useState } from 'react';
import { useAction } from '@/api/queries';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { IconWrench } from '@/components/icons';
import { post } from '@/lib/api';
import type { ComposeAnalysis } from './types';
import { t } from '@/i18n';

export interface BuilderForm {
  image: string; port: number; replicas: number; lb: 'nginx' | 'haproxy'; db: '' | 'postgres' | 'mysql'; redis: boolean;
  cpus: string; memory: string; dbMemory: string; healthPath: string; publishPort: number;
}
export const BUILDER_DEFAULT: BuilderForm = { image: '', port: 80, replicas: 1, lb: 'nginx', db: '', redis: false, cpus: '', memory: '', dbMemory: '', healthPath: '', publishPort: 8080 };

/** Muatan untuk POST /api/playground/build; kolom kosong tidak dikirim. */
export function builderPayload(f: BuilderForm) {
  const limits = (cpus: string, memory: string) => ({ ...(cpus.trim() ? { cpus: Number(cpus) } : {}), ...(memory.trim() ? { memory: memory.trim() } : {}) });
  return {
    app: { image: f.image.trim(), port: f.port, replicas: f.replicas, limits: limits(f.cpus, f.memory), healthPath: f.healthPath.trim() },
    db: f.db ? { kind: f.db, limits: limits('', f.dbMemory) } : null, redis: f.redis ? {} : null, lb: f.lb, publishPort: f.publishPort
  };
}

export function BuilderPanel({ onBuilt, onClose }: { onBuilt: (compose: string, healthPath: string) => void; onClose: () => void }) {
  const [f, setF] = useState<BuilderForm>(BUILDER_DEFAULT), set = (p: Partial<BuilderForm>) => setF((x) => ({ ...x, ...p }));
  const build = useAction(() => post<{ compose: string; analysis: ComposeAnalysis }>('/api/playground/build', builderPayload(f)), { onSuccess: (r) => { onBuilt(r.compose, f.healthPath.trim()); onClose(); } });
  const num = (k: 'port' | 'replicas' | 'publishPort') => (e: React.ChangeEvent<HTMLInputElement>) => set({ [k]: Number(e.target.value) } as Partial<BuilderForm>);
  return (
    <div className="panel form" aria-label={t('playground.builder.aria')}>
      <h3><IconWrench size={16} aria-hidden />{t('playground.builder.title')}</h3>
      <div className="cols tight">
        <Field label={t('playground.builder.image')}><input className="mono" placeholder={t('playground.builder.imagePh')} value={f.image} onChange={(e) => set({ image: e.target.value })} /></Field>
        <Field label={t('playground.builder.port')}><input type="number" min={1} max={65535} value={f.port} onChange={num('port')} /></Field>
      </div>
      <div className="cols tight">
        <Field label={t('playground.builder.replicas')}><input type="number" min={1} max={4} value={f.replicas} onChange={num('replicas')} /></Field>
        {f.replicas > 1 && <Field label={t('playground.builder.lb')}><select value={f.lb} onChange={(e) => set({ lb: e.target.value as BuilderForm['lb'] })}><option value="nginx">Nginx</option><option value="haproxy">HAProxy</option></select></Field>}
        <Field label={t('playground.builder.db')}><select aria-label={t('playground.builder.db')} value={f.db} onChange={(e) => set({ db: e.target.value as BuilderForm['db'] })}><option value="">{t('playground.builder.noDb')}</option><option value="postgres">PostgreSQL</option><option value="mysql">MySQL</option></select></Field>
      </div>
      <label className="checkline"><input type="checkbox" checked={f.redis} onChange={(e) => set({ redis: e.target.checked })} /><span>{t('playground.builder.redis')}</span></label>
      <div className="cols tight">
        <Field label={t('playground.builder.cpu')} hint={t('playground.builder.hintCpu')}><input className="mono" value={f.cpus} onChange={(e) => set({ cpus: e.target.value })} /></Field>
        <Field label={t('playground.builder.mem')} hint={t('playground.builder.hintMem')}><input className="mono" value={f.memory} onChange={(e) => set({ memory: e.target.value })} /></Field>
        {f.db && <Field label={t('playground.builder.dbMem')}><input className="mono" value={f.dbMemory} onChange={(e) => set({ dbMemory: e.target.value })} /></Field>}
      </div>
      <div className="cols tight">
        <Field label={t('playground.builder.health')}><input className="mono" placeholder="/health" value={f.healthPath} onChange={(e) => set({ healthPath: e.target.value })} /></Field>
        <Field label={t('playground.builder.publish')}><input type="number" min={1024} max={65535} value={f.publishPort} onChange={num('publishPort')} /></Field>
      </div>
      <p className="lbl">{t('playground.builder.note1')}<code>app/app</code>{t('playground.builder.note2')}</p>
      <div className="row"><Button primary disabled={!f.image.trim()} onClick={() => build.mutateAsync()}>{t('playground.builder.make')}</Button><Button onClick={onClose}>{t('playground.cancel')}</Button></div>
    </div>
  );
}
