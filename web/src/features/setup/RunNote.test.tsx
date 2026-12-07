import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import type { RunDetail } from '@/api/types';
import { mockApi, renderWithProviders } from '@/test/utils';
import { RunPage } from './RunPage';

afterEach(() => vi.unstubAllGlobals());

const detail = (status: string, notes: RunDetail['notes'] = []): RunDetail => ({
  run: { id: 'r1', name: 'Proses uji', status, goal: 'g', summary: '', server_name: 'srv', steps: [], updated: 0, tokens: 0, token_budget: 1000, turns: 1, max_turns: 30 } as RunDetail['run'], commands: [], thoughts: [], notes
});
const page = (d: RunDetail) => {
  const calls = mockApi({ 'GET /api/runs/r1': { body: d }, 'POST /api/runs/r1/note': { body: { ok: true } } });
  renderWithProviders(<Routes><Route path="/setup/:id" element={<RunPage />} /></Routes>, { route: '/setup/r1' });
  return calls;
};

describe('arahan untuk agen', () => {
  it('terkirim apa adanya; tombol mati bila kosong; arahan sebelumnya tampil', async () => {
    const calls = page(detail('waiting_approval', [{ ts: 1, text: 'Pakai MySQL.' }]));
    const send = await screen.findByRole('button', { name: 'Kirim arahan' }); expect(send).toBeDisabled();
    expect(screen.getByRole('list', { name: 'Arahan terkirim' })).toHaveTextContent('Pakai MySQL.');
    await userEvent.type(screen.getByLabelText('Arahan'), '  Buang MariaDB, pakai mysql-server.  '); expect(send).toBeEnabled(); await userEvent.click(send);
    await waitFor(() => expect(calls.find((c) => c.path === '/api/runs/r1/note')?.body).toEqual({ text: 'Buang MariaDB, pakai mysql-server.' }));
    await waitFor(() => expect((screen.getByLabelText('Arahan') as HTMLTextAreaElement).value).toBe(''));
  });
  it('tersedia untuk run yang gagal maupun yang dinyatakan selesai agen (bisa dijalankan lagi)', async () => {
    page(detail('failed')); expect(await screen.findByLabelText('Arahan')).toBeInTheDocument();
  });
  it('run selesai tetap menerima arahan dan menawarkan Jalankan lagi', async () => {
    page(detail('done')); expect(await screen.findByLabelText('Arahan')).toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Jalankan lagi' })).toBeInTheDocument();
  });
});
