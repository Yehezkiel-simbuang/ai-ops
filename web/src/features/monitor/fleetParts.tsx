// Potongan tampilan kecil khusus halaman Monitor (tema Gemini): lencana tingkat berikon dan ikon tingkat.
import type { ComponentType } from 'react';
import type { Level } from '@/api/types';
import { IconInfo, IconAlert, IconOctagon, IconTriangle, type IconType } from '@/components/icons';
import { LEVEL_TEXT } from './fleetLogic';

export const LEVEL_ICON: Record<Level, IconType> = { critical: IconOctagon, major: IconTriangle, minor: IconAlert, info: IconInfo };

/** Lencana tingkat berikon. Warna dari kelas lv-*, jadi sama di seluruh halaman. */
export function GemLevel({ level }: { level: Level }) {
  const Icon = LEVEL_ICON[level] as ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
  return <span className={`gl lv-${level}`}><Icon size={13} aria-hidden />{LEVEL_TEXT[level].label}</span>;
}
