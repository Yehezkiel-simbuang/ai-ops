import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { q } from '@/api/queries';
import { post } from '@/lib/api';
import { getTheme, setTheme, type Theme } from '@/lib/theme';
import { LANGS, getLang, setLang, t, type Lang } from '@/i18n';
import { useApprovalAlert } from './useApprovalAlert';
import {
  IconChart, IconFlame, IconFlask, IconBook, IconLearn, IconCloud, IconScale, IconGauge, IconGlobe, IconHome, IconLock, IconMenu, IconPulse, IconServer, IconShield, IconSliders, IconSpark, IconSun, IconMoon, IconTimer, IconWrench, IconClose, IconChevronDown, type IconType
} from '@/components/icons';

interface NavItem { to: string; label: string; icon: IconType; badge?: 'pending' | 'incidents' | 'alerts' | 'setup' | 'servers' | 'maintenance' | 'playground' | 'cve' }
interface NavGroup { title: string; icon: IconType; items: NavItem[] }

/** Menu dikelompokkan menurut tujuan: yang dilihat tiap hari di atas, yang jarang dipakai di bawah. */
const GROUPS: NavGroup[] = [
  { title: t('shell.group.watch'), icon: IconHome, items: [
    { to: '/ringkasan', label: t('shell.nav.overview'), icon: IconHome, badge: 'pending' },
    { to: '/monitor', label: t('shell.nav.monitor'), icon: IconPulse, badge: 'alerts' },
    { to: '/insiden', label: t('shell.nav.incidents'), icon: IconFlame, badge: 'incidents' },
    { to: '/server', label: t('shell.nav.servers'), icon: IconServer, badge: 'servers' },
    { to: '/layanan', label: t('shell.nav.services'), icon: IconGlobe }
  ] },
  { title: t('shell.group.manage'), icon: IconWrench, items: [
    { to: '/pemeliharaan', label: t('shell.nav.maintenance'), icon: IconTimer, badge: 'maintenance' },
    { to: '/cve', label: t('shell.nav.cve'), icon: IconShield, badge: 'cve' },
    { to: '/chat', label: t('shell.nav.chat'), icon: IconSpark },
    { to: '/setup', label: t('shell.nav.setup'), icon: IconWrench, badge: 'setup' },
    { to: '/standar', label: t('shell.nav.standards'), icon: IconScale }
  ] },
  { title: t('shell.group.test'), icon: IconFlask, items: [
    { to: '/playground', label: t('shell.nav.playground'), icon: IconCloud, badge: 'playground' },
    { to: '/uji-beban', label: t('shell.nav.loadtest'), icon: IconGauge }
  ] },
  { title: t('shell.group.more'), icon: IconSliders, items: [
    { to: '/token', label: t('shell.nav.tokens'), icon: IconChart },
    { to: '/panduan', label: t('shell.nav.guide'), icon: IconBook },
    { to: '/belajar', label: t('shell.nav.learn'), icon: IconLearn },
    { to: '/pengaturan', label: t('shell.nav.settings'), icon: IconSliders }
  ] }
];
const ALL = GROUPS.flatMap((g) => g.items);

function Count({ n, bad }: { n: number; bad?: boolean }) {
  return n > 0 ? <em className={`cnt${bad ? ' bad' : ''}`}>{n}</em> : null;
}

const match = (path: string, to: string) => path === to || path.startsWith(`${to}/`);
/** Nama halaman yang sedang dibuka, untuk bilah atas. */
export const pageTitle = (path: string): string => ALL.find((i) => match(path, i.to))?.label ?? 'AI Ops';
const groupOf = (path: string): string | undefined => GROUPS.find((g) => g.items.some((i) => match(path, i.to)))?.title;

/** Kelompok menu yang dilipat pengguna, diingat di peramban. */
const FOLD_KEY = 'aiops.nav.folded';
const readFolded = (): string[] => { try { const v = JSON.parse(localStorage.getItem(FOLD_KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const initials = (name: string) => name.split(/[^a-zA-Z0-9]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

export function AppShell() {
  const overview = useQuery(q.overview()).data, me = useQuery(q.me()).data, client = useQueryClient(), navigate = useNavigate(), { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [theme, setThemeState] = useState<Theme>(getTheme);
  const [folded, setFolded] = useState<string[]>(readFolded);
  const flip = () => { const next: Theme = theme === 'dark' ? 'light' : 'dark'; setTheme(next); setThemeState(next); };
  const fold = (title: string) => {
    const next = folded.includes(title) ? folded.filter((x) => x !== title) : [...folded, title];
    setFolded(next); try { localStorage.setItem(FOLD_KEY, JSON.stringify(next)); } catch { /* tanpa penyimpanan: berlaku di halaman ini saja */ }
  };
  const stuck = overview?.runs.filter((r) => r.status === 'needs_attention').length ?? 0;   // proses Setup yang berhenti karena perintah gagal
  const counts = { pending: overview?.pending.length ?? 0, incidents: overview?.incidents.length ?? 0, alerts: overview?.alerts.length ?? 0, setup: (overview?.pending.length ?? 0) + stuck,
    servers: (overview?.servers.filter((s) => s.status === 'tidak terjangkau').length ?? 0) + (overview?.rotationDue ?? 0),   // server tak terjangkau + kredensial lewat jadwal rotasi
    maintenance: overview?.maintenance.overdue ?? 0,   // tugas pemeliharaan yang terlambat
    playground: overview?.playgroundFailed ?? 0,
    cve: overview?.cveServers ?? 0 };   // server yang perlu di-patch menurut pemberitahuan Ubuntu terbaru
  const attention = counts.pending + counts.incidents + counts.alerts + stuck + counts.servers + counts.maintenance + counts.playground + counts.cve;
  useApprovalAlert(attention);   // judul tab dan notifikasi browser mengikuti semua yang butuh perhatian, bukan hanya Setup

  useEffect(() => { setOpen(false); }, [pathname]);   // pindah halaman menutup menu
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const logout = async () => {
    await post('/api/logout').catch(() => undefined);
    client.clear();
    navigate('/login', { replace: true });
  };
  const group = groupOf(pathname);

  return (
    <div className="app">
      <nav id="menu-utama" className={`side${open ? ' open' : ''}`} aria-label={t('shell.nav.main')}>
        <div className="brand"><span className="brand-mark"><Logo size={22} title="" /></span><div><b>AI Ops</b><small>Ops Console</small></div></div>
        <div className="navscroll">
          {GROUPS.map((g) => {
            const shut = folded.includes(g.title) && group !== g.title;   // kelompok halaman yang sedang dibuka selalu terlihat
            const groupCount = g.items.reduce((n, i) => n + (i.badge && i.badge !== 'pending' ? counts[i.badge] : 0), 0);
            return (
              <div key={g.title} className={`navgroup${shut ? ' shut' : ''}`} role="group" aria-label={g.title}>
                <button type="button" className={`navhead${group === g.title ? ' here' : ''}`} aria-expanded={!shut} onClick={() => fold(g.title)}>
                  <g.icon size={16} aria-hidden /><span>{g.title}</span>{shut && <Count n={groupCount} bad />}<IconChevronDown size={14} className="chev" aria-hidden />
                </button>
                {!shut && (
                  <div className="navitems">
                    {g.items.map(({ to, label, icon: Icon, badge }) => (
                      <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>
                        <Icon size={16} aria-hidden /><span>{label}</span>{badge && <Count n={counts[badge]} bad={badge !== 'pending'} />}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="userbox">
          <span className="avatar" aria-hidden>{initials(me?.username ?? 'admin')}</span>
          <div className="who"><b>{me?.username ?? 'admin'}</b><small>Administrator</small></div>
          <button type="button" className="icon-btn exit" onClick={logout} aria-label={t('shell.logout')} title={t('shell.logout')}><IconLock size={15} aria-hidden /></button>
        </div>
      </nav>
      {open && <div className="scrim" aria-hidden onClick={() => setOpen(false)} />}
      <div className="frame">
        <header className="topbar">
          <button type="button" className="menu-btn" aria-label={open ? t('shell.menu.close') : t('shell.menu.open')} aria-expanded={open} aria-controls="menu-utama" onClick={() => setOpen(!open)}>
            {open ? <IconClose size={18} aria-hidden /> : <IconMenu size={18} aria-hidden />}
            {!open && attention > 0 && <em className="cnt bad dot">{attention}</em>}
          </button>
          <nav className="crumbs" aria-label={t('shell.crumbs')}>{group && <><span>{group}</span><i aria-hidden>/</i></>}<strong>{pageTitle(pathname)}</strong></nav>
          <div className="grow" />
          <select className="langsel" value={getLang()} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t('lang.switch')} title={t('lang.switch')}>
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.code.toUpperCase()}</option>)}
          </select>
          <button type="button" className="icon-btn" onClick={flip} aria-label={theme === 'dark' ? t('shell.theme.light') : t('shell.theme.dark')} title={theme === 'dark' ? t('shell.theme.light') : t('shell.theme.dark')}>
            {theme === 'dark' ? <IconSun size={16} aria-hidden /> : <IconMoon size={16} aria-hidden />}
          </button>
        </header>
        <main aria-live="polite"><Outlet /></main>
      </div>
    </div>
  );
}
