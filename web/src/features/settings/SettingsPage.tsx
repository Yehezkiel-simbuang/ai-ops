import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { q, useAction } from '@/api/queries';
import { Async } from '@/components/ui/Async';
import { DataTable } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { ChangePasswordForm } from '@/features/auth/ChangePassword';
import { Modal, ModalTitle } from '@/components/ui/Modal';
import { Note, PageHead, Section, Tabs } from '@/components/ui/Layout';
import { IconCpu, IconHistory, IconLock, IconNetwork, IconScale, IconShield, IconSliders } from '@/components/icons';
import { post } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { ChannelsPanel } from './ChannelsPanel';
import { PricesPanel } from './PricesPanel';
import { ProvidersPanel } from './ProvidersPanel';
import { RolesPanel } from './RolesPanel';
import { t } from '@/i18n';

function MonitoringSecurity() {
  const settings = useQuery(q.settings());
  const save = useAction((auto_report: boolean) => post('/api/settings', { auto_report }), { success: t('settings.saved'), invalidate: [['settings']] });
  return (
    <Section title={t('settings.ms.title')} icon={IconShield}>
      <label className="checkline">
        <input type="checkbox" checked={settings.data?.auto_report ?? false} onChange={(e) => save.mutate(e.target.checked)} />
        <span>{t('settings.ms.auto')}</span>
      </label>
      <div className="lbl" style={{ marginTop: 8 }}>{t('settings.ms.note')}</div>
    </Section>
  );
}

function Account() {
  const [open, setOpen] = useState(false);
  return (
    <Section title={t('settings.acct.title')} icon={IconLock}>
      <div className="row"><Button icon={IconLock} onClick={() => setOpen(true)}>{t('settings.acct.change')}</Button></div>
      <div className="lbl" style={{ marginTop: 8 }}>{t('settings.acct.note')}</div>
      <Modal open={open} onClose={() => setOpen(false)}><ModalTitle><IconLock size={16} aria-hidden />{t('settings.acct.change')}</ModalTitle><ChangePasswordForm onCancel={() => setOpen(false)} /></Modal>
    </Section>
  );
}

function AuditTrail() {
  const audit = useQuery(q.audit());
  return (
    <Section title={t('settings.audit.title')} icon={IconHistory}>
      <Async query={audit}>{(rows) => <DataTable textCols={4} heads={[t('settings.audit.h.time'), t('settings.audit.h.actor'), t('settings.audit.h.action'), t('settings.audit.h.detail')]} empty={t('settings.audit.empty')} rows={rows.slice(0, 30).map((a) => [dateTime(a.ts), a.actor, a.action, a.detail])} />}</Async>
    </Section>
  );
}

type SettingsTab = 'ai' | 'notif' | 'akun' | 'audit';
const TABS: Array<{ id: SettingsTab; label: string }> = [{ id: 'ai', label: t('settings.tab.ai') }, { id: 'notif', label: t('settings.tab.notif') }, { id: 'akun', label: t('settings.tab.account') }, { id: 'audit', label: t('settings.tab.audit') }];

export function SettingsPage() {
  const config = useQuery(q.config()), usage = useQuery(q.usage(30));
  const [params, setParams] = useSearchParams(), tab: SettingsTab = TABS.some((t) => t.id === params.get('tab')) ? (params.get('tab') as SettingsTab) : 'ai';
  return (
    <>
      <PageHead title={t('settings.title')} icon={IconSliders} />
      <Tabs value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} tabs={TABS} />
      <Async query={config}>{(c) => (
        <>
          {tab === 'ai' && <div className="cols wide-left">
            <div>
              <h2><IconCpu size={16} aria-hidden />{t('settings.roles.title')}</h2>
              <Note>{t('settings.roles.note')}</Note>
              <div style={{ marginTop: 12 }}><RolesPanel config={c} /></div>
              <h2 className="mt"><IconScale size={16} aria-hidden />{t('settings.prices.title')}</h2>
              <PricesPanel config={c} usedModels={Object.keys(usage.data?.byModel ?? {})} />
            </div>
            <div>
              <h2><IconNetwork size={16} aria-hidden />{t('settings.pv.title')}</h2>
              <ProvidersPanel config={c} />
            </div>
          </div>}
          {tab === 'notif' && <ChannelsPanel />}
          {tab === 'akun' && <><Account /><MonitoringSecurity /></>}
          {tab === 'audit' && <AuditTrail />}
        </>
      )}</Async>
    </>
  );
}
