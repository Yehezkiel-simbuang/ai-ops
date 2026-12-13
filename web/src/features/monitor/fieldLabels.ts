import { t } from '@/i18n';

// Label isian parameter pemeriksaan (dipakai formulir tambah pemeriksaan dan halaman Ambang batas).
export const FIELD_LABELS: Record<string, string> = {
  unit: t('monitor.field.unit'), host: t('monitor.field.host'), port: t('monitor.field.port'), url: t('monitor.field.url'), prefix: t('monitor.field.prefix'), sec: t('monitor.field.sec'), db: t('monitor.field.db'),
  sql: t('monitor.field.sql'), pattern: t('monitor.field.pattern'), path: t('monitor.field.path'), name: t('monitor.field.name'), command: t('monitor.field.command')
};
