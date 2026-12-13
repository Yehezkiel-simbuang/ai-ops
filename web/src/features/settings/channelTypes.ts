// Jenis kanal notifikasi: label, petunjuk, dan field konfigurasinya (satu sumber untuk formulir).
import type { ChannelType, NotifyLevel } from '@/api/types';
import { t } from '@/i18n';

export interface ChannelField { key: string; label: string; secret?: boolean; default?: string }
export interface ChannelTypeInfo { label: string; hint: string; fields: ChannelField[] }

export const CHANNEL_TYPES: Record<ChannelType, ChannelTypeInfo> = {
  telegram: {
    label: 'Telegram', hint: t('settings.ct.telegram.hint'),
    fields: [{ key: 'token', label: t('settings.ct.telegram.token'), secret: true }, { key: 'chatId', label: 'Chat ID' }]
  },
  ntfy: {
    label: t('settings.ct.ntfy.label'), hint: t('settings.ct.ntfy.hint'),
    fields: [{ key: 'url', label: t('settings.ct.ntfy.url') }, { key: 'topic', label: t('settings.ct.ntfy.topic') }, { key: 'token', label: t('settings.ct.ntfy.token'), secret: true }]
  },
  webhook: {
    label: t('settings.ct.webhook.label'), hint: t('settings.ct.webhook.hint'),
    fields: [{ key: 'url', label: t('settings.ct.webhook.url'), secret: true }, { key: 'format', label: t('settings.ct.webhook.format'), default: 'generic' }]
  },
  email: {
    label: 'Email (SMTP)', hint: t('settings.ct.email.hint'),
    fields: [
      { key: 'host', label: t('settings.ct.email.host') }, { key: 'port', label: 'Port', default: '587' }, { key: 'secure', label: t('settings.ct.email.secure'), default: 'starttls' },
      { key: 'user', label: t('settings.ct.email.user') }, { key: 'pass', label: t('settings.ct.email.pass'), secret: true }, { key: 'from', label: t('settings.ct.email.from') }, { key: 'to', label: t('settings.ct.email.to') }
    ]
  }
};

/** Tingkat terendah yang dikirim SEGERA. Minor masuk ringkasan harian dan Info hanya tercatat, kecuali kanal diatur lebih rendah. */
export const LEVELS: Array<[NotifyLevel, string]> = [['major', t('settings.lv.major')], ['critical', t('settings.lv.critical')], ['minor', t('settings.lv.minor')], ['info', t('settings.lv.info')]];

export const defaultConfig = (type: ChannelType): Record<string, string> => Object.fromEntries(CHANNEL_TYPES[type].fields.map((f) => [f.key, f.default ?? '']));
