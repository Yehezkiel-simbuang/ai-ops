// Jadwal pemeliharaan: baris tugas (selesai/tunda/hapus), formulir tugas baru, dan penambahan dari templat standar.
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { q, useAction } from '@/api/queries';
import type { MaintenanceTask, NewTask } from '@/api/types';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Field, useForm } from '@/components/ui/Field';
import { Menu } from '@/components/ui/Menu';
import { ModalTitle } from '@/components/ui/Modal';
import { IconCheck, IconClose, IconTimer, IconTrash } from '@/components/icons';
import { del, post } from '@/lib/api';
import { dateInputToMs, dateStr, dueText } from '@/lib/format';
import { t } from '@/i18n';

const STATUS_TONE: Record<MaintenanceTask['status'], Tone> = { terlambat: 'bad', segera: 'warn', ok: 'ok', nonaktif: 'mute' };
const refreshKeys = (serverId: number) => [['maintenance'], ['servers', serverId, 'tasks'], ['servers', serverId, 'task-log'], ['inventory'], ['overview']];

/** Tombol aksi satu tugas; dipakai di daftar (halaman server) dan di tabel Pemeliharaan. */
export function TaskActions({ task }: { task: MaintenanceTask }) {
  const { confirm, promptText } = useDialogs(), invalidate = refreshKeys(task.server_id);
  const complete = useAction(async () => {
    const notes = await promptText(t('inventory.task.notesPrompt'), t('inventory.task.notesBtn'));
    if (notes === null) return null;
    return post(`/api/maintenance/${task.id}/complete`, { notes });
  }, { invalidate, success: (r) => (r ? t('inventory.task.logged') : null) });
  const snooze = useAction(() => post(`/api/maintenance/${task.id}/snooze`, { days: 7 }), { invalidate });
  const remove = useAction(async () => { if (await confirm(t('inventory.task.confirmDel', { title: task.title }), t('inventory.task.delete'))) await del(`/api/maintenance/${task.id}`); }, { invalidate });
  return (
    <div className="acts">
      <button type="button" className="icon-btn" aria-label={t('inventory.task.doneLabel', { title: task.title })} title={t('inventory.task.markDone')} onClick={() => complete.mutateAsync()}><IconCheck size={15} aria-hidden /></button>
      <Menu label={t('inventory.task.more', { title: task.title })} items={[
        { label: t('inventory.task.snooze'), icon: IconTimer, onSelect: () => snooze.mutateAsync() },
        { label: t('inventory.task.delete'), icon: IconTrash, danger: true, onSelect: () => remove.mutateAsync() }
      ]} />
    </div>
  );
}

export const taskWhen = (x: MaintenanceTask) => `${x.category || ''}${x.every_days ? t('inventory.task.every', { n: x.every_days }) : t('inventory.task.once')}${t('inventory.task.dueOn', { date: dateStr(x.due_at) })}${x.last_done ? t('inventory.task.lastOn', { date: dateStr(x.last_done) }) : ''}`;
export const taskBadges = (x: MaintenanceTask) => (
  <>
    <Badge tone={STATUS_TONE[x.status] ?? 'mute'}>{dueText(x.due_at)}</Badge>
    {x.priority === 'tinggi' && <Badge tone="bad">{t('inventory.task.highPriority')}</Badge>}
  </>
);

export function TaskForm({ serverId, onClose, bare = false }: { serverId: number; onClose: () => void; bare?: boolean }) {
  const { values, bind } = useForm({ title: '', description: '', every: '', due: '', priority: 'normal' });
  const save = useAction(() => post(`/api/servers/${serverId}/maintenance`, {
    title: values.title, description: values.description, every_days: values.every === '' ? null : Number(values.every), due_at: dateInputToMs(String(values.due)), priority: values.priority
  } satisfies NewTask), { success: t('inventory.task.added'), invalidate: refreshKeys(serverId), onSuccess: onClose });
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      {!bare && <ModalTitle><IconTimer size={16} aria-hidden />{t('inventory.task.newTitle')}</ModalTitle>}
      <Field label={t('inventory.task.title')}><input required placeholder={t('inventory.task.titlePh')} {...bind('title')} /></Field>
      <Field label={t('inventory.task.desc')}><input {...bind('description')} /></Field>
      <div className="cols tight">
        <Field label={t('inventory.task.repeat')}><input type="number" min={1} max={3650} placeholder={t('inventory.task.repeatPh')} {...bind('every')} /></Field>
        <Field label={t('inventory.task.firstDue')}><input type="date" {...bind('due')} /></Field>
      </div>
      <Field label={t('inventory.task.priority')}><select {...bind('priority')}>{([['normal', t('inventory.task.pNormal')], ['tinggi', t('inventory.task.pHigh')], ['rendah', t('inventory.task.pLow')]] as const).map(([p, l]) => <option key={p} value={p}>{l}</option>)}</select></Field>
      <div className="row actions"><button type="submit" className="primary" disabled={save.isPending}><IconCheck size={16} aria-hidden />{t('inventory.task.save')}</button><Button icon={IconClose} onClick={onClose}>{t('inventory.task.cancel')}</Button></div>
    </form>
  );
}

export function TemplatePicker({ serverId }: { serverId: number }) {
  const templates = useQuery(q.maintenanceTemplates()), [chosen, setChosen] = useState<string[]>([]);
  const add = useAction(() => post<{ added: unknown[] }>(`/api/servers/${serverId}/maintenance/templates`, { ids: chosen }), {
    success: (r) => t('inventory.task.tplAdded', { n: r.added.length }), invalidate: refreshKeys(serverId), onSuccess: () => setChosen([])
  });
  const toggle = (id: string, on: boolean) => setChosen((c) => (on ? [...c, id] : c.filter((x) => x !== id)));
  return (
    <details style={{ marginTop: 14 }}>
      <summary>{t('inventory.task.tplSummary')}</summary>
      <div className="body">
        {templates.data?.map((tpl) => <label key={tpl.id} className="checkline"><input type="checkbox" checked={chosen.includes(tpl.id)} onChange={(e) => toggle(tpl.id, e.target.checked)} /><span>{t('inventory.task.tplItem', { title: tpl.title, n: tpl.every_days })}</span></label>)}
        <div className="row"><Button icon={IconCheck} onClick={async () => { if (chosen.length) await add.mutateAsync(); }}>{t('inventory.task.tplAdd')}</Button></div>
      </div>
    </details>
  );
}
