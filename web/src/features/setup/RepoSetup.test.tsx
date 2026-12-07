import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RepoAnalysis } from '@/api/types';
import { mockApi, renderWithProviders } from '@/test/utils';
import { SetupPage } from './SetupPage';

afterEach(() => vi.unstubAllGlobals());

const server = { id: 1, name: 'srv-uji', host: '10.0.0.1', port: 22, username: 'ops', key_path: '', has_ssh_key: true, ssh_pub: '', playground: false, use_sudo: true, services: '', notes: '', exec_via: 'auto', os_info: '', last_seen: Date.now(), last_status: 'ok', open_alerts: 0 };
const need = (id: string, title: string, optional = true) => ({ id, title, detail: `rincian ${title}`, optional });
const ready = (isPrivate: boolean): RepoAnalysis => ({
  state: 'ready', repo: { owner: 'acme', name: 'app', full: 'acme/app', isPrivate, branch: 'main' },
  detection: { stack: 'node-server', label: 'Node.js (express)', methods: ['native', 'compose'], method: 'native', facts: ['Database: PostgreSQL.'], port: 4000 },
  plans: {
    native: [need('base', 'Siapkan server', false), need('clone', 'Ambil kode dari GitHub', false), need('database-postgres', 'Siapkan PostgreSQL'), need('service', 'Jalankan sebagai layanan', false), need('nginx', 'Pasang Nginx'), need('tls', "HTTPS dengan Let's Encrypt")],
    compose: [need('base', 'Siapkan server', false), need('service', 'Jalankan dengan Docker Compose', false)]
  },
  defaults: { dir: '/opt/app', port: 4000 }, tokenSaved: isPrivate
});
const open = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Dari GitHub' }));
  return (await screen.findByRole('heading', { name: 'Setup dari GitHub' })).closest('dialog')!;
};
const check = async (dlg: HTMLElement, url = 'https://github.com/acme/app') => { await userEvent.type(within(dlg).getByLabelText('Link repositori'), url); await userEvent.click(within(dlg).getByRole('button', { name: 'Periksa repositori' })); };

describe('Setup dari GitHub', () => {
  it('repo publik: hasil klasifikasi tampil, lalu proses dibuat dengan isian yang benar', async () => {
    const calls = mockApi({ 'GET /api/runs': { body: [] }, 'GET /api/servers': { body: [server] }, 'GET /api/templates': { body: [] }, 'POST /api/repo/analyze': { body: ready(false) }, 'POST /api/repo/runs': { body: { id: 'r1' } } });
    renderWithProviders(<SetupPage />); const dlg = await open(); await check(dlg);
    expect(await within(dlg).findByText('acme/app')).toBeInTheDocument(); expect(within(dlg).getByText('publik')).toBeInTheDocument(); expect(within(dlg).getByText('Node.js (express)')).toBeInTheDocument(); expect(within(dlg).getByText('Database: PostgreSQL.')).toBeInTheDocument();
    expect(within(dlg).getByLabelText('Siapkan server')).toBeDisabled(); expect(within(dlg).getByLabelText('Siapkan server')).toBeChecked();   // wajib
    expect(within(dlg).getByLabelText('Siapkan PostgreSQL')).toBeEnabled();
    await userEvent.click(within(dlg).getByLabelText('Siapkan PostgreSQL'));
    await userEvent.type(within(dlg).getByLabelText('Domain'), 'app.contoh.com');
    await userEvent.click(within(dlg).getByRole('button', { name: 'Buat proses' }));
    await waitFor(() => expect(calls.some((c) => c.path === '/api/repo/runs')).toBe(true));
    expect(calls.find((c) => c.path === '/api/repo/runs')!.body).toEqual({ url: 'https://github.com/acme/app', branch: 'main', serverId: 1, method: 'native', dir: '/opt/app', port: 4000, domain: 'app.contoh.com', skip: ['database-postgres'], scope: 'all' });
  });

  it('HTTPS butuh domain; "sampai aplikasi siap" mematikan Nginx dan HTTPS; ganti cara menjalankan mengganti daftar', async () => {
    mockApi({ 'GET /api/runs': { body: [] }, 'GET /api/servers': { body: [server] }, 'GET /api/templates': { body: [] }, 'POST /api/repo/analyze': { body: ready(false) } });
    renderWithProviders(<SetupPage />); const dlg = await open(); await check(dlg); await within(dlg).findByText('acme/app');
    const tls = within(dlg).getByLabelText("HTTPS dengan Let's Encrypt"); expect(tls).toBeDisabled(); expect(tls).not.toBeChecked();
    await userEvent.type(within(dlg).getByLabelText('Domain'), 'app.contoh.com'); expect(tls).toBeEnabled(); expect(tls).toBeChecked();
    await userEvent.selectOptions(within(dlg).getByLabelText('Sejauh mana'), 'ready'); expect(within(dlg).getByLabelText('Pasang Nginx')).toBeDisabled(); expect(within(dlg).getByLabelText('Pasang Nginx')).not.toBeChecked(); expect(tls).not.toBeChecked();
    await userEvent.selectOptions(within(dlg).getByLabelText('Cara menjalankan'), 'compose');
    expect(within(dlg).getByLabelText('Jalankan dengan Docker Compose')).toBeInTheDocument(); expect(within(dlg).queryByLabelText('Siapkan PostgreSQL')).not.toBeInTheDocument();
  });

  it('repo privat: diminta token baca-saja, token dikirim sekali dan tidak tinggal di layar', async () => {
    const calls = mockApi({
      'GET /api/runs': { body: [] }, 'GET /api/servers': { body: [server] }, 'GET /api/templates': { body: [] },
      'POST /api/repo/analyze': (_u, init) => ({ body: JSON.parse(String(init?.body)).token ? ready(true) : { state: 'needs_token', message: 'Repositori tidak ditemukan tanpa login.', repo: { owner: 'acme', name: 'app' } } })
    });
    renderWithProviders(<SetupPage />); const dlg = await open(); await check(dlg);
    expect(await within(dlg).findByText(/Repositori tidak ditemukan tanpa login/)).toBeInTheDocument(); expect(within(dlg).getByText('Contents: Read-only')).toBeInTheDocument();
    const box = within(dlg).getByLabelText('Token baca-saja'); expect(box).toHaveAttribute('type', 'password'); expect(within(dlg).getByRole('button', { name: 'Periksa repositori' })).toBeDisabled();
    await userEvent.type(box, 'github_pat_ABCDEFGHIJKLMNOP1234567890'); await userEvent.click(within(dlg).getByRole('button', { name: 'Periksa repositori' }));
    expect(await within(dlg).findByText('privat')).toBeInTheDocument();
    expect(calls.filter((c) => c.path === '/api/repo/analyze').map((c) => (c.body as { token?: string }).token)).toEqual([undefined, 'github_pat_ABCDEFGHIJKLMNOP1234567890']);
    expect(within(dlg).queryByLabelText('Token baca-saja')).not.toBeInTheDocument(); expect(dlg.innerHTML).not.toContain('ABCDEFGH');
    expect(within(dlg).getByRole('button', { name: 'Hapus token tersimpan' })).toBeInTheDocument();
  });

  it('Batal menutup dialog', async () => {
    mockApi({ 'GET /api/runs': { body: [] }, 'GET /api/servers': { body: [server] }, 'GET /api/templates': { body: [] } });
    renderWithProviders(<SetupPage />); const dlg = await open();
    await userEvent.click(within(dlg).getByRole('button', { name: 'Batal' })); await waitFor(() => expect(dlg.hasAttribute('open')).toBe(false));
  });
});
