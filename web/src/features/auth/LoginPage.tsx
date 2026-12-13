import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { q } from '@/api/queries';
import { Logo } from '@/components/Logo';
import type { User } from '@/api/types';
import { Field, useForm } from '@/components/ui/Field';
import { post } from '@/lib/api';
import { t } from '@/i18n';

export function LoginPage() {
  const { values, bind } = useForm({ username: '', password: '' });
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const client = useQueryClient(), navigate = useNavigate();

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const r = await post<{ user: User }>('/api/login', values);
      client.setQueryData(q.me().queryKey, r.user);   // sesi baru: jangan menunggu pengambilan ulang
      navigate('/', { replace: true });
    } catch (err) { setError((err as Error).message || t('auth.login.failed')); setBusy(false); }
  };

  return (
    <div className="login-wrap">
      <aside className="login-art" aria-hidden>
        <div className="brand-row"><Logo size={26} title="" /><span>AI Ops</span></div>
        <div>
          <h2>{t('auth.art.h2a')}<em>{t('auth.art.h2b')}</em>{t('auth.art.h2c')}</h2>
          <p>{t('auth.art.p')}</p>
          <div className="flow">{t('auth.art.flow')} <b>→</b> {t('auth.art.flow2')} <b>→</b> {t('auth.art.flow3')}</div>
        </div>
        <small className="note">{t('auth.art.small')}</small>
      </aside>
      <div className="login-side">
        <form className="login-card" onSubmit={submit} autoComplete="on">
          <div className="login-logo"><Logo size={40} /></div>
          <div><h1>{t('auth.login.title')}</h1><p className="note">{t('auth.login.note')}</p></div>
          <Field label={t('auth.user')}><input name="username" autoComplete="username" required autoFocus {...bind('username')} /></Field>
          <Field label={t('auth.password')}><input name="password" type="password" autoComplete="current-password" required {...bind('password')} /></Field>
          <button className="primary" type="submit" disabled={busy}>{t('auth.login.title')}</button>
          {error && <p className="err" role="alert">{error}</p>}
        </form>
      </div>
    </div>
  );
}
