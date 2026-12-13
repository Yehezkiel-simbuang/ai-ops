// Armada agen: semua server dengan status agennya. Yang mati atau belum terhubung ditampilkan di depan supaya tidak terlewat.
import { useQuery } from '@tanstack/react-query';
import { q } from '@/api/queries';
import type { FleetAgent } from '@/api/types';
import { Badge, type Tone } from '@/components/ui/Badge';
import { Item, List, Section } from '@/components/ui/Layout';
import { IconPulse } from '@/components/icons';
import { ago } from '@/lib/format';
import { t } from '@/i18n';

const STATE: Record<FleetAgent['state'], [Tone, string]> = { hidup: ['ok', t('agent.sAlive')], mati: ['bad', t('agent.sDead')], belum_terhubung: ['warn', t('agent.sPending')], belum_dipasang: ['mute', t('agent.sNone')] };

/** Ringkasan satu kalimat, mis. "12 hidup, 1 mati, 3 belum dipasang". */
export function fleetSummary(rows: FleetAgent[]): string {
  const n = (s: FleetAgent['state']) => rows.filter((r) => r.state === s).length;
  return [n('hidup') && t('agent.nAlive', { n: n('hidup') }), n('mati') && t('agent.nDead', { n: n('mati') }), n('belum_terhubung') && t('agent.nPending', { n: n('belum_terhubung') }), n('belum_dipasang') && t('agent.nNone', { n: n('belum_dipasang') })].filter(Boolean).join(', ');
}

export function AgentFleet() {
  const query = useQuery(q.agents()), rows = query.data;
  if (!rows || !rows.some((r) => r.state !== 'belum_dipasang')) return null;   // belum ada agen sama sekali: tidak ada yang perlu dipantau di sini
  const attention = rows.filter((r) => r.state === 'mati' || r.state === 'belum_terhubung');
  return (
    <Section title={t('agent.fleetTitle')} icon={IconPulse}>
      <p className={attention.length ? 'lbl' : 'lbl calm'}>{fleetSummary(rows)}{attention.length === 0 && t('agent.allReport')}</p>
      {attention.length > 0 && (
        <List>{attention.map((r) => (
          <Item key={r.server_id} to={`/agen/${r.server_id}`} title={r.name} sub={[r.last_seen ? t('agent.lastSeen', { ago: ago(r.last_seen) }) : t('agent.neverContacted')]}>
            <Badge tone={STATE[r.state][0]}>{STATE[r.state][1]}</Badge>
          </Item>
        ))}</List>
      )}
    </Section>
  );
}
