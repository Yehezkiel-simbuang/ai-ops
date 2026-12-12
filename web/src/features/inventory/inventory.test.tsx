import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, renderWithProviders } from '@/test/utils';
import type { Credential } from '@/api/types';
import { pageWindow, paginate, sortRows } from '@/lib/grid';
import { VaultTab } from './VaultTab';

afterEach(() => { vi.unstubAllGlobals(); try { localStorage.clear(); } catch { /* abaikan */ } });

describe('grid (logika murni)', () => {
  it('sortRows: angka alami, nilai kosong selalu di akhir, tidak mengubah aslinya', () => {
    const src = ['srv-10', 'srv-2', '', 'srv-1']; const asc = sortRows(src, (x) => x, 'asc');
    expect(asc).toEqual(['srv-1', 'srv-2', 'srv-10', '']); expect(sortRows(src, (x) => x, 'desc')).toEqual(['srv-10', 'srv-2', 'srv-1', '']); expect(src).toEqual(['srv-10', 'srv-2', '', 'srv-1']);
    expect(sortRows([3, 1, 2], (x) => x, 'asc')).toEqual([1, 2, 3]); expect(sortRows([3, 1], undefined, 'asc')).toEqual([3, 1]);
  });
  it('paginate: potongan, rentang tampilan, dan halaman di luar rentang dirapikan', () => {
    const rows = Array.from({ length: 23 }, (_, i) => i + 1);
    expect(paginate(rows, 1, 10)).toMatchObject({ items: rows.slice(0, 10), page: 1, pages: 3, total: 23, from: 1, to: 10 }); expect(paginate(rows, 3, 10)).toMatchObject({ items: [21, 22, 23], from: 21, to: 23 });
    expect(paginate(rows, 99, 10).page).toBe(3); expect(paginate(rows, 0, 10).page).toBe(1); expect(paginate([], 1, 10)).toMatchObject({ items: [], pages: 1, from: 0, to: 0, total: 0 });
  });
  it('pageWindow: semua bila sedikit; pemisah di tengah bila banyak; selalu memuat pertama, terakhir, dan sekitar aktif', () => {
    expect(pageWindow(1, 5)).toEqual([1, 2, 3, 4, 5]); expect(pageWindow(1, 20)).toEqual([1, 2, null, 19, 20]); expect(pageWindow(10, 20)).toEqual([1, 2, null, 9, 10, 11, null, 19, 20]); expect(pageWindow(20, 20)).toEqual([1, 2, null, 19, 20]);
    expect(pageWindow(4, 9)).toEqual([1, 2, 3, 4, 5, null, 8, 9]);
  });
});

describe('tabel Vault', () => {
  const cred = (id: number, over: Partial<Credential> = {}): Credential => ({
    id, server_id: 1, server_name: 'srv-01', label: `cred-${String(id).padStart(2, '0')}`, kind: 'ssh', username: 'ops', url: '', port: null, notes: '', has_secret: true, versions: 1, age_days: 10, rotated_at: 1_700_000_000_000 + id,
    last_revealed: null, rotate_every_days: null, rotation_due_at: null, rotation_overdue: false, expires_at: null, expired: false, ...over
  } as Credential);
  const rowsOf = (name: string) => within(screen.getByRole('table', { name })).getAllByRole('row').slice(1);

  it('Vault: 12 kredensial dibagi halaman, filter status mempersempit', async () => {
    const list = Array.from({ length: 12 }, (_, i) => cred(i + 1, i === 2 ? { rotation_overdue: true } : i === 3 ? { expired: true } : {}));
    mockApi({ 'GET /api/vault': { body: list } });
    renderWithProviders(<VaultTab />);
    expect(await screen.findByText('Menampilkan 1 sampai 10 dari 12')).toBeInTheDocument(); expect(rowsOf('Daftar kredensial')).toHaveLength(10);
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'ganti'); expect(screen.getByText('1 dari 12')).toBeInTheDocument(); expect(rowsOf('Daftar kredensial')[0]).toHaveTextContent('cred-03');
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'kedaluwarsa'); expect(rowsOf('Daftar kredensial')[0]).toHaveTextContent('cred-04');
  });
});
