// Buku solusi di halaman insiden: catatan penyebab dan penyelesaian, tutup manual, dan insiden serupa yang pernah terjadi.
import { useState } from 'react';
import { useAction } from '@/api/queries';
import type { Incident, SimilarIncident } from '@/api/types';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Hint, Item, List } from '@/components/ui/Layout';
import { IconBook, IconCheck, IconHistory, IconSave } from '@/components/icons';
import { post, put } from '@/lib/api';
import { ago } from '@/lib/format';
import { t } from '@/i18n';

export function NotesPanel({ inc }: { inc: Incident }) {
  const [cause, setCause] = useState(inc.cause ?? ''), [solution, setSolution] = useState(inc.solution ?? '');
  const save = useAction(() => put(`/api/incidents/${inc.id}/notes`, { cause, solution }), { invalidate: [['incidents']], success: t('incidents.notes.saved') });
  const dirty = cause !== (inc.cause ?? '') || solution !== (inc.solution ?? '');
  return (
    <section style={{ marginBottom: 16 }}>
      <h3 className="row"><IconBook size={18} aria-hidden /> {t('incidents.notes.title')}</h3>
      <Hint icon={IconBook}><span>{t('incidents.notes.hint')}</span></Hint>
      <Field label={t('incidents.notes.cause')}><textarea rows={2} maxLength={2000} value={cause} onChange={(e) => setCause(e.target.value)} placeholder={t('incidents.notes.causePh')} /></Field>
      <Field label={t('incidents.notes.solution')}><textarea rows={3} maxLength={4000} value={solution} onChange={(e) => setSolution(e.target.value)} placeholder={t('incidents.notes.solutionPh')} /></Field>
      <div className="row">
        <Button icon={IconSave} disabled={!dirty} onClick={() => save.mutateAsync()}>{t('incidents.notes.save')}</Button>
        {inc.noted_by && inc.noted_at && <span className="lbl">{t('incidents.notes.last', { by: inc.noted_by, ago: ago(inc.noted_at) })}</span>}
      </div>
    </section>
  );
}

export function CloseButton({ inc }: { inc: Incident }) {
  const { promptText } = useDialogs();
  const close = useAction((reason: string) => post(`/api/incidents/${inc.id}/close`, { reason }), { invalidate: [['incidents'], ['overview']], success: t('incidents.close.done') });
  if (inc.status !== 'open') return null;
  return <Button icon={IconCheck} title={t('incidents.close.title')} onClick={async () => { const reason = await promptText(t('incidents.close.prompt'), t('incidents.close.reason')); if (reason) await close.mutateAsync(reason); }}>{t('incidents.close.btn')}</Button>;
}

export function Similar({ items }: { items: SimilarIncident[] }) {
  if (!items.length) return null;
  return (
    <section style={{ marginBottom: 16 }}>
      <h3 className="row"><IconHistory size={18} aria-hidden /> {t('incidents.similar.title', { n: items.length })}</h3>
      <List>{items.map((s) => (
        <Item key={s.id} title={s.title} sub={[
          `${s.server_name} | ${ago(s.opened)}${s.score === 3 ? t('incidents.similar.3') : s.score === 2 ? t('incidents.similar.2') : t('incidents.similar.1')}`,
          s.cause && t('incidents.similar.cause', { text: s.cause }), s.solution && t('incidents.similar.solution', { text: s.solution }),
          s.closed_reason && t('incidents.similar.closed', { by: s.closed_by ?? '', reason: s.closed_reason }),
          s.worked.length > 0 && t('incidents.similar.worked', { list: s.worked.map((w) => `${w.title} (${w.command})`).join('; ') })
        ].filter(Boolean) as string[]}><Badge tone="acc" to={`/insiden/${s.id}`}>{t('incidents.similar.open')}</Badge></Item>
      ))}</List>
    </section>
  );
}
