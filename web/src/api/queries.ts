// Definisi query (kunci + fungsi ambil + interval polling) di satu tempat, dan useAction untuk aksi yang mengubah data.
// Kunci berjenjang: invalidate(['servers']) menyegarkan semua query di bawahnya.
import { queryOptions, useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { get, qs } from '@/lib/api';
import { toast } from '@/lib/toast';
import type {
  AgentOverview, IncidentPage, FleetAgent, PatchDetail, PatchOverview, PatchPlan, PatchPlanItem, AppConfig, AppSettings, AuditEntry, Channel, ChecksMeta, Credential, IncidentDetail, Incident, InventoryRow, MaintenanceLogEntry,
  MaintenanceTask, MaintenanceTemplate, FleetItem, FleetAlert, FleetCheck, CorrelationReport, ChatDetail, ChatHistoryItem, MonitorView, NotificationLog, Overview, Run, RunDetail, RunTemplate, Server, ServerProfile, UsageSummary, User
} from './types';

const s = (n: number) => n * 1000;

export const q = {
  me: () => queryOptions({ queryKey: ['me'], queryFn: () => get<{ user: User }>('/api/me').then((r) => r.user), retry: false, staleTime: s(60) }),
  overview: () => queryOptions({ queryKey: ['overview'], queryFn: () => get<Overview>('/api/overview'), refetchInterval: s(5) }),
  fleet: () => queryOptions({ queryKey: ['fleet', 'servers'], queryFn: () => get<{ servers: FleetItem[] }>('/api/fleet'), refetchInterval: 30_000 }),
  fleetAlerts: (state: 'open' | 'resolved') => queryOptions({ queryKey: ['fleet', 'alerts', state], queryFn: () => get<{ alerts: FleetAlert[] }>(`/api/fleet/alerts?state=${state}`), refetchInterval: state === 'open' ? 30_000 : false }),
  fleetChecks: () => queryOptions({ queryKey: ['fleet', 'checks'], queryFn: () => get<{ checks: FleetCheck[] }>('/api/fleet/checks'), refetchInterval: 60_000 }),
  fleetCorrelation: () => queryOptions({ queryKey: ['fleet', 'correlation'], queryFn: () => get<CorrelationReport>('/api/fleet/correlation') }),
  servers: () => queryOptions({ queryKey: ['servers'], queryFn: () => get<Server[]>('/api/servers'), refetchInterval: s(15) }),

  monitor: (id: number) => queryOptions({ queryKey: ['servers', id, 'monitor'], queryFn: () => get<MonitorView>(`/api/servers/${id}/monitor`), refetchInterval: s(10) }),
  checksMeta: () => queryOptions({ queryKey: ['checks-meta'], queryFn: () => get<ChecksMeta>('/api/checks/meta'), staleTime: Infinity }),
  agents: () => queryOptions({ queryKey: ['agents'], queryFn: () => get<FleetAgent[]>('/api/agents'), refetchInterval: s(15) }),
  agent: (id: number) => queryOptions({ queryKey: ['servers', id, 'agent'], queryFn: () => get<AgentOverview>(`/api/servers/${id}/agent`), refetchInterval: s(5) }),

  incidents: (status: 'open' | 'resolved') => queryOptions({ queryKey: ['incidents', status], queryFn: () => get<Incident[]>(`/api/incidents${qs({ status })}`), refetchInterval: s(6) }),
  incidentsPage: (status: 'open' | 'resolved', offset: number, limit: number, search: string) => queryOptions({ queryKey: ['incidents', 'page', status, offset, limit, search], queryFn: () => get<IncidentPage>(`/api/incidents/page${qs({ status, offset, limit, q: search })}`), refetchInterval: s(6), placeholderData: (prev) => prev }),
  incident: (id: number) => queryOptions({ queryKey: ['incidents', 'detail', id], queryFn: () => get<IncidentDetail>(`/api/incidents/${id}`), refetchInterval: s(1.5) }),

  chatHistory: (serverId: number) => queryOptions({ queryKey: ['chat', 'history', serverId], queryFn: () => get<ChatHistoryItem[]>(`/api/servers/${serverId}/chat/history`) }),
  chatSession: (sid: string) => queryOptions({ queryKey: ['chat', 'session', sid], queryFn: () => get<ChatDetail>(`/api/chats/${sid}`) }),
  chat: (serverId: number) => queryOptions({ queryKey: ['chat', serverId], queryFn: () => get<ChatDetail>(`/api/servers/${serverId}/chat`), refetchInterval: (query) => (query.state.data?.session.status === 'running' ? 1200 : 4000) }),
  runs: () => queryOptions({ queryKey: ['runs'], queryFn: () => get<Run[]>('/api/runs'), refetchInterval: s(5) }),
  run: (id: string) => queryOptions({ queryKey: ['runs', id], queryFn: () => get<RunDetail>(`/api/runs/${id}`), refetchInterval: s(1.5) }),
  runTemplates: () => queryOptions({ queryKey: ['run-templates'], queryFn: () => get<RunTemplate[]>('/api/templates'), staleTime: Infinity }),

  usage: (days: number) => queryOptions({ queryKey: ['usage', days], queryFn: () => get<UsageSummary>(`/api/usage${qs({ days })}`), refetchInterval: s(8) }),
  config: () => queryOptions({ queryKey: ['config'], queryFn: () => get<AppConfig>('/api/config') }),
  settings: () => queryOptions({ queryKey: ['settings'], queryFn: () => get<AppSettings>('/api/settings') }),
  audit: () => queryOptions({ queryKey: ['audit'], queryFn: () => get<AuditEntry[]>('/api/audit') }),
  channels: () => queryOptions({ queryKey: ['channels'], queryFn: () => get<Channel[]>('/api/channels') }),
  notifications: () => queryOptions({ queryKey: ['notifications'], queryFn: () => get<NotificationLog[]>('/api/notifications') }),

  inventory: (filter: { q: string; env: string }) => queryOptions({ queryKey: ['inventory', filter], queryFn: () => get<InventoryRow[]>(`/api/inventory${qs(filter)}`), refetchInterval: s(15) }),
  vault: (search: string) => queryOptions({ queryKey: ['vault', search], queryFn: () => get<Credential[]>(`/api/vault${qs({ q: search })}`), refetchInterval: s(15) }),
  maintenance: () => queryOptions({ queryKey: ['maintenance'], queryFn: () => get<MaintenanceTask[]>('/api/maintenance'), refetchInterval: s(15) }),
  patching: () => queryOptions({ queryKey: ['maintenance', 'patching'], queryFn: () => get<PatchOverview>('/api/maintenance/patching'), refetchInterval: s(30) }),
  patchPlans: () => queryOptions({ queryKey: ['patch-plans'], queryFn: () => get<PatchPlanItem[]>('/api/patch-plans'), refetchInterval: (q) => (q.state.data?.some((p) => p.status === 'approved' || p.status === 'executing') ? 3000 : 30_000) }),
  patchDetail: (id: number) => queryOptions({ queryKey: ['servers', id, 'patching'], queryFn: () => get<PatchDetail>(`/api/servers/${id}/patching`) }),
  patchPlan: (id: number) => queryOptions({ queryKey: ['patch-plan', id], queryFn: () => get<PatchPlan>(`/api/patch-plans/${id}`), refetchInterval: (q) => (q.state.data && ['approved', 'executing'].includes(q.state.data.status) ? 2000 : false) }),
  maintenanceTemplates: () => queryOptions({ queryKey: ['maintenance-templates'], queryFn: () => get<MaintenanceTemplate[]>('/api/maintenance/templates'), staleTime: Infinity }),
  profile: (id: number) => queryOptions({ queryKey: ['servers', id, 'profile'], queryFn: () => get<ServerProfile>(`/api/servers/${id}/profile`) }),
  serverCredentials: (id: number) => queryOptions({ queryKey: ['servers', id, 'credentials'], queryFn: () => get<Credential[]>(`/api/servers/${id}/credentials`) }),
  serverTasks: (id: number) => queryOptions({ queryKey: ['servers', id, 'tasks'], queryFn: () => get<MaintenanceTask[]>(`/api/servers/${id}/maintenance`) }),
  serverTaskLog: (id: number) => queryOptions({ queryKey: ['servers', id, 'task-log'], queryFn: () => get<MaintenanceLogEntry[]>(`/api/servers/${id}/maintenance-log`) })
};

interface ActionOptions<V, R> {
  success?: string | ((result: R, vars: V) => string | null);
  /** Kunci query yang disegarkan setelah berhasil. */
  invalidate?: QueryKey[];
  onSuccess?: (result: R, vars: V) => void;
}

/** Aksi yang mengubah data: toast galat otomatis, toast sukses opsional, lalu segarkan query terkait. */
export function useAction<V = void, R = unknown>(fn: (vars: V) => Promise<R>, opt: ActionOptions<V, R> = {}) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (result, vars) => {
      const msg = typeof opt.success === 'function' ? opt.success(result, vars) : opt.success;
      if (msg) toast(msg);
      opt.onSuccess?.(result, vars);
      await Promise.all((opt.invalidate ?? []).map((queryKey) => client.invalidateQueries({ queryKey })));
    },
    onError: (e: Error) => toast(e.message, true)
  });
}
