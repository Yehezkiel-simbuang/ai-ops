// Notifikasi ke Anda: kanal, level minimum, pengingat, riwayat pengiriman.
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { q, useAction } from '@/api/queries';
import type { AppSettings, Channel, ChannelType, NewChannel, NotifyLevel } from '@/api/types';
import { useDialogs } from '@/components/dialogs/DialogProvider';
import { Async } from '@/components/ui/Async';
import { Button } from '@/components/ui/Button';
import { DataTable } from '@/components/ui/DataTable';
import { Field } from '@/components/ui/Field';
import { Empty, Item, List, Note, Section } from '@/components/ui/Layout';
import { Modal, ModalTitle } from '@/components/ui/Modal';
import { IconBell, IconClose, IconPlus, IconSend, IconTrash } from '@/components/icons';
import { del, post, put } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { toast } from '@/lib/toast';
import { t } from '@/i18n';
import { CHANNEL_TYPES, LEVELS, defaultConfig } from './channelTypes';

function ChannelRow({ c }: { c: Channel }) {
  const { confirm } = useDialogs(), invalidate = [['channels'], ['notifications']];
  const update = useAction((patch: Partial<Pick<Channel, 'min_level' | 'enabled'>>) => put(`/api/channels/${c.id}`, { name: c.name, min_level: c.min_level, enabled: c.enabled, ...patch }), { success: t('settings.saved'), invalidate });
  const test = useAction(() => post<{ ok: boolean; error?: string }>(`/api/channels/${c.id}/test`), { invalidate, onSuccess: (r) => toast(r.ok ? t('settings.ch.sent', { name: c.name }) : t('settings.ch.failed', { error: r.error ?? '' }), !r.ok) });
  const remove = useAction(() => del(`/api/channels/${c.id}`), { invalidate });
  return (
    <Item title={c.name} sub={[CHANNEL_TYPES[c.type]?.label ?? c.type]}>
      <select aria-label={t('settings.ch.minLevel', { name: c.name })} value={c.min_level} onChange={(e) => update.mutate({ min_level: e.target.value as NotifyLevel })}>{LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      <label className="checkline"><input type="checkbox" checked={c.enabled} aria-label={t('settings.ch.activeAria', { name: c.name })} onChange={(e) => update.mutate({ enabled: e.target.checked })} /><span>{t('settings.ch.active')}</span></label>
      <Button icon={IconSend} onClick={() => test.mutateAsync()}>{t('settings.ch.test')}</Button>
      <Button icon={IconTrash} aria-label={t('settings.ch.deleteAria', { name: c.name })} onClick={async () => { if (await confirm(t('settings.ch.deleteConfirm', { name: c.name }), t('settings.delete'))) await remove.mutateAsync(); }} />
    </Item>
  );
}

function NewChannelForm({ onDone }: { onDone: () => void }) {
  const [type, setType] = useState<ChannelType>('telegram'), [name, setName] = useState(''), [level, setLevel] = useState<NotifyLevel>('major');
  const [config, setConfig] = useState(() => defaultConfig('telegram'));
  const info = CHANNEL_TYPES[type];
  const add = useAction(
    () => post('/api/channels', { type, name: name || info.label, min_level: level, config } satisfies NewChannel),
    { success: t('settings.ch.added'), invalidate: [['channels']], onSuccess: () => { setName(''); setConfig(defaultConfig(type)); onDone(); } }
  );
  const changeType = (tp: ChannelType) => { setType(tp); setConfig(defaultConfig(tp)); };
  return (
    <div className="form">
      <ModalTitle>{t('settings.ch.addTitle')}</ModalTitle>
      <Field label={t('settings.ch.type')}><select aria-label={t('settings.ch.typeAria')} value={type} onChange={(e) => changeType(e.target.value as ChannelType)}>{Object.entries(CHANNEL_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
      <Field label={t('settings.ch.name')}><input placeholder={t('settings.ch.namePh')} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <div className="form">{info.fields.map((f) => (
        <Field key={`${type}-${f.key}`} label={f.label}><input type={f.secret ? 'password' : 'text'} className={f.secret ? undefined : 'mono'} autoComplete="off" value={config[f.key] ?? ''} onChange={(e) => setConfig((c) => ({ ...c, [f.key]: e.target.value }))} /></Field>
      ))}</div>
      <p className="lbl">{info.hint}</p>
      <Field label={t('settings.ch.sendFrom')}><select value={level} onChange={(e) => setLevel(e.target.value as NotifyLevel)}>{LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <div className="row actions"><Button primary icon={IconPlus} onClick={() => add.mutateAsync()}>{t('settings.ch.addTitle')}</Button><Button icon={IconClose} onClick={onDone}>{t('settings.cancel')}</Button></div>
    </div>
  );
}

function Preferences({ settings }: { settings: AppSettings }) {
  const [reminder, setReminder] = useState(String(settings.reminder_min)), [quietStart, setQuietStart] = useState(String(settings.quiet_start)), [quietEnd, setQuietEnd] = useState(String(settings.quiet_end));
  const save = useAction((patch: Partial<AppSettings>) => post('/api/settings', patch), { success: t('settings.saved'), invalidate: [['settings']] });
  return (
    <>
      <div className="row" style={{ marginTop: 12 }}>
        <span className="lbl">{t('settings.pref.remind')}</span>
        <input type="number" min={0} max={1440} className="input-md" aria-label={t('settings.pref.remindAria')} value={reminder} onChange={(e) => setReminder(e.target.value)} onBlur={() => save.mutate({ reminder_min: Number(reminder) })} />
        <span className="lbl">{t('settings.pref.remindTail')}</span>
      </div>
      <div className="row" style={{ marginTop: 8 }}>
        <label className="checkline"><input type="checkbox" aria-label={t('settings.pref.quietAria')} checked={settings.quiet_on} onChange={(e) => save.mutate({ quiet_on: e.target.checked })} /><span>{t('settings.pref.quietText')}</span></label>
        {settings.quiet_on && (
          <>
            <span className="lbl">{t('settings.pref.from')}</span>
            <input type="number" min={0} max={23} className="input-sm" aria-label={t('settings.pref.quietStartAria')} value={quietStart} onChange={(e) => setQuietStart(e.target.value)} onBlur={() => save.mutate({ quiet_start: Number(quietStart) })} />
            <span className="lbl">{t('settings.pref.to')}</span>
            <input type="number" min={0} max={23} className="input-sm" aria-label={t('settings.pref.quietEndAria')} value={quietEnd} onChange={(e) => setQuietEnd(e.target.value)} onBlur={() => save.mutate({ quiet_end: Number(quietEnd) })} />
          </>
        )}
      </div>
      <label className="checkline" style={{ marginTop: 8 }}>
        <input type="checkbox" checked={settings.notify_runs} onChange={(e) => save.mutate({ notify_runs: e.target.checked })} /><span>{t('settings.pref.runs')}</span>
      </label>
    </>
  );
}

export function ChannelsPanel() {
  const channels = useQuery(q.channels()), history = useQuery(q.notifications()), settings = useQuery(q.settings()), [adding, setAdding] = useState(false);
  return (
    <Section title={t('settings.ch.title')} icon={IconBell}>
      <Note>{t('settings.ch.note')}</Note>
      <div className="row" style={{ marginTop: 12 }}><Button primary icon={IconPlus} onClick={() => setAdding(true)}>{t('settings.ch.addTitle')}</Button></div>
      <div style={{ marginTop: 12 }}>
        <div>
          <Async query={channels}>{(rows) => rows.length ? <List>{rows.map((c) => <ChannelRow key={c.id} c={c} />)}</List> : <Empty>{t('settings.ch.empty')}</Empty>}</Async>
          {settings.data && <Preferences settings={settings.data} />}
        </div>
      </div>
      <Modal open={adding} onClose={() => setAdding(false)}><NewChannelForm onDone={() => setAdding(false)} /></Modal>
      <div style={{ marginTop: 14 }}>
        <h3 style={{ marginBottom: 8 }}>{t('settings.ch.history')}</h3>
        <Async query={history}>{(rows) => (
          <DataTable textCols={5} heads={[t('settings.ch.h.time'), t('settings.ch.h.channel'), t('settings.ch.h.kind'), t('settings.ch.h.message'), t('settings.ch.h.result')]} empty={t('settings.ch.noneSent')}
            rows={rows.slice(0, 10).map((n) => [dateTime(n.ts), n.channel_name, n.kind, n.title, n.ok ? t('settings.ch.delivered') : t('settings.ch.fail', { error: n.error ?? '' })])} />
        )}</Async>
      </div>
    </Section>
  );
}
