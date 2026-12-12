import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, renderWithProviders } from '@/test/utils';
import { SetupPage, runUrgency } from './SetupPage';

afterEach(() => vi.unstubAllGlobals());
const run = (id: string, status: string, over: Record<string, unknown> = {}) => ({ id, name: `proses ${id}`, status, goal: '', summary: '', server_name: 'srv-a', steps: [{ id: 1, title: 'Pasang nginx', status: 'done' }, { id: 2, title: 'Atur firewall', status: 'pending' }], updated: 1_000, tokens: 5000, token_budget: 1, turns: 1, max_turns: 1, ...over });
const names = () => screen.getAllByRole('link').map((a) => a.querySelector('b')?.textContent).filter(Boolean);

describe('SetupPage', () => {
  it('urutan: tidak berjalan (merah) dulu, lalu menunggu persetujuan (kuning), lalu berjalan, lalu sisanya menurut waktu', async () => {
    mockApi({ 'GET /api/runs': { body: [run('a', 'done', { updated: 9_000 }), run('b', 'running'), run('c', 'waiting_approval'), run('d', 'needs_attention', { updated: 10 }), run('e', 'failed', { updated: 50 }), run('f', 'done', { updated: 8_000 })] }, 'GET /api/servers': { body: [] }, 'GET /api/run-templates': { body: [] } });
    renderWithProviders(<SetupPage />);
    await screen.findByText('proses a');
    expect(names()).toEqual(['proses e', 'proses d', 'proses c', 'proses b', 'proses a', 'proses f']);
    expect(screen.getByRole('status')).toHaveTextContent('2 tidak berjalan'); expect(screen.getByRole('status')).toHaveTextContent('1 menunggu persetujuan Anda');
    expect(screen.getByText('proses d').closest('a')).toHaveClass('bad'); expect(screen.getByText('proses c').closest('a')).toHaveClass('warn');
    expect(within(screen.getByText('proses d').closest('a')!).getByText('Berhenti di: Atur firewall')).toBeInTheDocument();   // langkah yang macet disebut
  });
  it('cari dan filter status/server; Reset mengembalikan', async () => {
    mockApi({ 'GET /api/runs': { body: [run('a', 'done'), run('b', 'failed', { server_name: 'srv-b' })] }, 'GET /api/servers': { body: [] }, 'GET /api/run-templates': { body: [] } });
    renderWithProviders(<SetupPage />);
    await screen.findByText('proses a');
    await userEvent.selectOptions(screen.getByLabelText('Filter status'), 'attention'); expect(names()).toEqual(['proses b']);
    await userEvent.click(screen.getByRole('button', { name: 'Reset' })); expect(names()).toHaveLength(2);
    await userEvent.selectOptions(screen.getByLabelText('Filter server'), 'srv-b'); expect(names()).toEqual(['proses b']);
    await userEvent.type(screen.getByLabelText('Cari proses'), 'zzz'); expect(screen.getByText(/Tidak ada proses yang cocok/)).toBeInTheDocument();
  });
  it('tingkat perhatian', () => { expect(['needs_attention', 'failed', 'interrupted', 'waiting_approval', 'running', 'done', 'draft'].map((s) => runUrgency(s as never))).toEqual([0, 0, 0, 1, 2, 3, 3]); });
});
