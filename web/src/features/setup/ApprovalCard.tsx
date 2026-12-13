// Kartu persetujuan satu perintah dari agen setup (dipakai di Ringkasan dan di detail proses).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAction } from '@/api/queries';
import { Badge } from '@/components/ui/Badge';
import { CommandExplain } from '@/components/CommandExplain';
import { Button } from '@/components/ui/Button';
import { IconBan, IconCheck, IconLock } from '@/components/icons';
import { post } from '@/lib/api';
import { t } from '@/i18n';

interface Props { command: { id: number; command: string; purpose: string; reason: string; explain?: string }; runId?: string; runName?: string | null }

export function ApprovalCard({ command, runId, runName }: Props) {
  const [reason, setReason] = useState('');
  const invalidate = [['overview'], ['runs']];
  const approve = useAction(() => post(`/api/commands/${command.id}/approve`), { success: t('setup.approval.ran'), invalidate });
  const reject = useAction(() => post(`/api/commands/${command.id}/reject`, { reason }), { success: t('setup.approval.rejected'), invalidate });
  return (
    <div className="card wait">
      <div className="hd">
        <Badge tone="warn" icon={IconLock}>{t('setup.approval.needs')}</Badge>
        {runName && runId && <Link to={`/setup/${runId}`}>{runName}</Link>}
      </div>
      <div className="bd">
        {command.purpose && <div className="thought">{command.purpose}</div>}
        <pre className="cmd">{command.command}</pre>
        <CommandExplain explain={command.explain} open />
        {command.reason && <div className="lbl">{t('setup.approval.policy', { reason: command.reason })}</div>}
        <div className="row">
          <Button primary icon={IconCheck} onClick={() => approve.mutateAsync()}>{t('setup.approval.approve')}</Button>
          <Button icon={IconBan} onClick={() => reject.mutateAsync()}>{t('setup.approval.reject')}</Button>
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('setup.approval.reasonPh')} aria-label={t('setup.approval.reasonAria')} style={{ flex: '1 1 200px', minWidth: 0 }} />
        </div>
      </div>
    </div>
  );
}
