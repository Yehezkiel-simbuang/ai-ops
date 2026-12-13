// Pemetaan status -> label/warna, satu tempat agar konsisten di semua halaman.
import type { Environment, Level, RecStatus, RunStatus, ServerStatus } from '@/api/types';
import { LABEL, TONE, isLevel } from '@/lib/levels';
import { Badge, type Tone } from './ui/Badge';
import { IconOk, IconAlert, IconBad, IconTimer, type IconType } from './icons';
import { t } from '@/i18n';

const SERVER: Record<ServerStatus, [Tone, IconType, string]> = {
  ok: ['ok', IconOk, t('shell.st.healthy')], peringatan: ['warn', IconAlert, t('shell.st.warning')], 'tidak terjangkau': ['bad', IconBad, t('shell.st.unreachable')], belum: ['mute', IconTimer, t('shell.st.unchecked')]
};
export function ServerStatusBadge({ status }: { status: ServerStatus }) {
  const [tone, icon, label] = SERVER[status] ?? SERVER.belum;
  return <Badge tone={tone} icon={icon}>{label}</Badge>;
}

const RUN: Record<RunStatus, [Tone, string]> = {
  draft: ['mute', t('shell.st.draft')], running: ['acc', t('shell.st.running')], waiting_approval: ['warn', t('shell.st.waiting')], needs_attention: ['bad', t('shell.st.attention')], done: ['ok', t('shell.st.done')], failed: ['bad', t('shell.st.failed')], stopped: ['mute', t('shell.st.stopped')], interrupted: ['warn', t('shell.st.interrupted')]
};
export function RunStatusBadge({ status }: { status: RunStatus }) {
  const [tone, label] = RUN[status] ?? RUN.draft;
  return <Badge tone={tone}>{label}</Badge>;
}

const REC: Record<RecStatus, [Tone, string]> = {
  proposed: ['warn', t('shell.rec.proposed')], approved: ['acc', t('shell.rec.approved')], executing: ['acc', t('shell.rec.executing')], done: ['ok', t('shell.rec.done')],
  failed: ['bad', t('shell.rec.failed')], rejected: ['mute', t('shell.rec.rejected')], superseded: ['mute', t('shell.rec.superseded')]
};
/** Status rencana patch dalam bahasa alurnya: draf (belum disetujui), berjalan, selesai, gagal. */
export const PLAN_STATUS: Record<RecStatus, [Tone, string]> = {
  proposed: ['warn', t('shell.st.draft')], approved: ['acc', t('shell.st.running')], executing: ['acc', t('shell.st.running')], done: ['ok', t('shell.st.done')], failed: ['bad', t('shell.st.failed')], rejected: ['mute', t('shell.rec.rejected')], superseded: ['mute', t('shell.rec.superseded')]
};
export function PlanStatusBadge({ status }: { status: RecStatus }) {
  const [tone, label] = PLAN_STATUS[status] ?? ['mute', status];
  return <Badge tone={tone}>{label}</Badge>;
}

export function RecStatusBadge({ status }: { status: RecStatus | null }) {
  const [tone, label] = (status && REC[status]) || ['mute', t('shell.rec.drafting')];
  return <Badge tone={tone}>{label}</Badge>;
}

const ENV: Record<Environment, [Tone, string]> = { prod: ['bad', 'prod'], staging: ['warn', 'staging'], dev: ['acc', 'dev'], lab: ['mute', 'lab'], other: ['mute', t('shell.env.other')] };
export function EnvBadge({ env }: { env: Environment }) {
  const [tone, label] = ENV[env] ?? ENV.other;
  return <Badge tone={tone}>{label}</Badge>;
}

/** Insiden terbuka ditandai dengan tingkatnya; insiden selesai dengan "pulih". */
export const IncidentBadge = ({ status, severity }: { status: 'open' | 'resolved'; severity?: Level }) => (status === 'open' ? <LevelBadge level={severity ?? 'critical'} /> : <Badge tone="ok">{t('shell.incident.recovered')}</Badge>);
export const LevelBadge = ({ level }: { level: string }) => (isLevel(level) ? <Badge tone={TONE[level]}>{LABEL[level]}</Badge> : <Badge tone="mute">{level}</Badge>);
