import type { FleetAlert, FleetItem, FleetMetric, Level, ServerStatus } from '@/api/types';

// Pembuat data uji bersama untuk tes logika dan tes halaman Monitor semua server.
const NOW = Date.now();
export const srv = (id: number, name: string, status: ServerStatus, over: Partial<FleetItem> = {}, m: Partial<Record<FleetMetric, number>> = {}, top?: [Level, string]): FleetItem => ({
  id, name, host: `10.0.0.${id}`, status, open_alerts: top ? 1 : 0, last_seen: NOW - 60_000, environment: '', tags: [], location: '', purpose: '', os_info: '',
  metrics: Object.fromEntries(Object.entries(m).map(([k, v]) => [k, { value: v, ts: NOW - 30_000 }])) as FleetItem['metrics'],
  counts: { critical: 0, major: 0, minor: 0, info: 0, unacked: 0 }, top: top ? { id, title: top[1], detail: 'rinci', level: top[0], ts: NOW } : null, checks: { total: 0, ok: 0 }, agent: null, ...over
});
export const al = (id: number, server_id: number, server_name: string, level: Level, title: string, over: Partial<FleetAlert> = {}): FleetAlert => ({
  id, server_id, server_name, host: `10.0.0.${server_id}`, level, key: `k${id}`, title, detail: `rinci ${title}`, ts: NOW - id * 1000, acked: false, resolved: false, source: 'resource', ...over
});
