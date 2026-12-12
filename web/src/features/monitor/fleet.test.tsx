import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import type { FleetAlert, FleetCheck, FleetItem } from '@/api/types';
import { mockApi, renderWithProviders } from '@/test/utils';
import { FleetPage } from './FleetPage';
import { al, srv } from './fleetFixtures';

afterEach(() => vi.unstubAllGlobals());

const c = (critical: number, major: number, minor: number, info: number, unacked: number) => ({ critical, major, minor, info, unacked });
const SERVERS: FleetItem[] = [
  srv(1, 'srv-sehat', 'ok', { counts: c(0, 0, 0, 1, 1), purpose: 'Web publik', os_info: 'Debian 12' }, { disk_root_pct: 40, mem_avail_pct: 60, io_psi10: 2, load5: 0.2 }),
  srv(2, 'srv-mati', 'tidak terjangkau', { open_alerts: 1, counts: c(1, 0, 0, 0, 1) }, {}, ['critical', 'Server tidak terjangkau']),
  srv(3, 'srv-disk', 'peringatan', { open_alerts: 2, counts: c(0, 1, 1, 0, 1) }, { disk_root_pct: 93, mem_avail_pct: 8, io_psi10: 55, load5: 3.1 }, ['major', 'Disk hampir penuh']),
  srv(4, 'srv-baru', 'belum')
];
const ALERTS: FleetAlert[] = [
  al(11, 2, 'srv-mati', 'critical', 'Server tidak terjangkau', { detail: 'SSH timeout' }), al(12, 3, 'srv-disk', 'major', 'Disk hampir penuh', { detail: '/var 93%' }),
  al(13, 3, 'srv-disk', 'minor', 'Memori rendah', { acked: true }), al(14, 1, 'srv-sehat', 'info', 'Pembaruan tersedia')
];
const CHECKS: FleetCheck[] = [
  { id: 1, server_id: 3, server_name: 'srv-disk', name: 'mysql', type: 'systemd', pack: 'mysql', status: 'crit', detail: 'ping gagal', last_run: 1 },
  { id: 2, server_id: 1, server_name: 'srv-sehat', name: 'nginx', type: 'systemd', pack: 'nginx', status: 'ok', detail: 'aktif', last_run: 1 }
];
const REPORT = { ts: Date.now() - 120_000, report: { summary: 'Disk srv-disk memicu masalah di srv-mati.', chains: [{ source: 'srv-disk', cause: 'Disk 93%', affected: [{ server: 'srv-mati', effect: 'Layanan terhenti' }] }], steps: ['Bersihkan disk dulu', 'Lalu periksa srv-mati'] } };

const api = (over: Record<string, any> = {}) => mockApi({
  'GET /api/fleet': { body: { servers: SERVERS } },
  'GET /api/fleet/alerts?state=open': { body: { alerts: ALERTS } },
  'GET /api/fleet/alerts?state=resolved': { body: { alerts: [al(21, 3, 'srv-disk', 'major', 'Lonjakan CPU', { resolved: true })] } },
  'GET /api/fleet/checks': { body: { checks: CHECKS } },
  'GET /api/fleet/correlation': { body: { ts: null, report: null } },
  ...over
});
const page = () => renderWithProviders(<Routes><Route path="/monitor" element={<FleetPage />} /><Route path="/monitor/:id" element={<p>rinci server</p>} /></Routes>, { route: '/monitor' });
const table = () => screen.getByRole('table', { name: 'Status semua server' });
const row = (name: string) => within(table()).getByText(name, { selector: 'b' }).closest('tr') as HTMLElement;

const stream = () => within(screen.getByLabelText('Peringatan'));
const titles = () => Array.from(document.querySelectorAll('.galert-title')).map((e) => e.textContent);

describe('Monitor semua server: ringkasan atas', () => {
  it('vonis armada, kartu tingkat dengan sebarannya, dan tabel server', async () => {
    api(); page();
    expect(await screen.findByText(/1 dari 4 server tidak terjangkau/)).toBeInTheDocument();
    const sev = within(screen.getByLabelText('Jumlah peringatan menurut tingkat'));
    expect(sev.getByRole('button', { name: /^Critical/ })).toHaveTextContent('1 di srv-mati');
    expect(sev.getByRole('button', { name: /^Major/ })).toHaveTextContent('1 di srv-disk');
    expect(sev.getByRole('button', { name: /^Info/ })).toHaveTextContent('1 di srv-sehat');
    const t = within(table());
    expect(t.getByText('1 Crit')).toBeInTheDocument(); expect(t.getByText('1 Major')).toBeInTheDocument(); expect(t.getByText('1 Minor')).toBeInTheDocument();
    expect(t.getByText('Mati')).toBeInTheDocument(); expect(t.getByText('Sehat')).toBeInTheDocument(); expect(t.getByText('Belum diperiksa')).toBeInTheDocument();
    expect(Array.from(table().querySelectorAll('tbody tr')).map((r) => r.querySelector('b')?.textContent)).toEqual(['srv-mati', 'srv-disk', 'srv-baru', 'srv-sehat']);   // yang paling butuh perhatian di atas
  });
  it('baris server tidak menampilkan bar metrik (datanya belum tentu ada); waktu pemeriksaan selalu tampil', async () => {
    api(); page(); await screen.findByRole('table', { name: 'Status semua server' });
    const disk = row('srv-disk');
    expect(disk).not.toHaveTextContent('Memori'); expect(disk).not.toHaveTextContent('I/O');
    expect(disk).toHaveTextContent(/diperiksa/i); expect(disk).toHaveTextContent('1 Major');
  });
  it('peran dan OS tampil bila ada, dan kosong bila belum diisi', async () => {
    api(); page(); await screen.findByRole('table', { name: 'Status semua server' });
    expect(row('srv-sehat')).toHaveTextContent('Web publik'); expect(row('srv-sehat')).toHaveTextContent('Debian 12'); expect(row('srv-sehat')).toHaveTextContent(/diperiksa/i);
    expect(row('srv-disk')).not.toHaveTextContent('Debian'); expect(row('srv-disk')).toHaveTextContent(/diperiksa/i);   // waktu pemeriksaan selalu tampil, supaya data lama terlihat lama
  });
  it('tanpa server: pesan kosong', async () => {
    api({ 'GET /api/fleet': { body: { servers: [] } } }); page();
    expect(await screen.findByText(/Belum ada server/)).toBeInTheDocument();
  });
});

describe('Monitor semua server: aliran peringatan', () => {
  it('terparah dulu; kartu tingkat menyaring dan klik lagi mengembalikan', async () => {
    api(); page();
    await screen.findByText(/stream insiden lintas server/);
    expect(titles()).toEqual(['Server tidak terjangkau', 'Disk hampir penuh', 'Memori rendah', 'Pembaruan tersedia']);
    const sev = within(screen.getByLabelText('Jumlah peringatan menurut tingkat'));
    await userEvent.click(sev.getByRole('button', { name: /^Major/ }));
    expect(titles()).toEqual(['Disk hampir penuh']);
    await userEvent.click(sev.getByRole('button', { name: /^Major/ }));
    expect(titles()).toHaveLength(4);
  });
  it('pencarian dan saringan status dilihat', async () => {
    api(); page();
    await screen.findByText(/stream insiden lintas server/);
    await userEvent.type(screen.getByLabelText('Cari peringatan'), 'timeout');
    expect(titles()).toEqual(['Server tidak terjangkau']);
    await userEvent.clear(screen.getByLabelText('Cari peringatan'));
    await userEvent.click(stream().getByRole('button', { name: /Sudah dilihat \(1\)/ }));
    expect(titles()).toEqual(['Memori rendah']);
    await userEvent.click(stream().getByRole('button', { name: /Perlu ditangani \(3\)/ }));
    expect(titles()).toEqual(['Server tidak terjangkau', 'Disk hampir penuh', 'Pembaruan tersedia']);
  });
  it('rincian bisa dibuka: waktu, kunci pemeriksaan, dan tautan ke server', async () => {
    api(); page();
    await screen.findByText(/stream insiden lintas server/);
    await userEvent.click(stream().getAllByRole('button', { name: 'Selengkapnya' })[1]!);
    expect(stream().getByText('Kunci pemeriksaan')).toBeInTheDocument(); expect(stream().getByText('k12')).toBeInTheDocument();
    expect(stream().getAllByRole('link', { name: 'srv-disk' })[0]).toHaveAttribute('href', '/monitor/3');
  });
  it('mode per server: dikelompokkan dengan judul tiap server', async () => {
    api(); page();
    await screen.findByText(/stream insiden lintas server/);
    await userEvent.click(stream().getByRole('button', { name: 'Per server' }));
    expect(stream().getByRole('heading', { name: /srv-disk/ })).toHaveTextContent('2 peringatan');
    expect(stream().getByRole('heading', { name: /srv-mati/ })).toBeInTheDocument();
  });
  it('tandai satu peringatan sudah dilihat memanggil API peringatan itu', async () => {
    const calls = api({ 'POST /api/alerts/11/ack': { body: { ok: true } } }); page();
    await screen.findByText(/stream insiden lintas server/);
    await userEvent.click(stream().getAllByRole('button', { name: 'Tandai dilihat' })[0]!);
    expect(calls.find((x) => x.path === '/api/alerts/11/ack')).toBeTruthy();
  });
  it('"Tandai semua" hanya mengirim yang terlihat dan belum dilihat, dan menyebut jumlahnya', async () => {
    const calls = api({ 'POST /api/fleet/ack': { body: { acked: 2 } } }); page();
    await screen.findByText(/stream insiden lintas server/);
    await userEvent.click(stream().getAllByRole('button', { name: /^Major/ })[0]!);       // saring ke Major saja
    await userEvent.click(stream().getByRole('button', { name: /Tandai semua sudah dilihat \(1\)/ }));
    expect(calls.find((x) => x.path === '/api/fleet/ack')?.body).toEqual({ ids: [12] });
    expect(await screen.findByText('2 peringatan ditandai sudah dilihat')).toBeInTheDocument();
  });
});

describe('Monitor semua server: fokus ke satu server', () => {
  it('klik baris memfokuskan: peringatan hanya server itu, baris ditandai, ada tautan rincian; klik lagi mengembalikan', async () => {
    api(); page();
    await screen.findByRole('table', { name: 'Status semua server' });
    await userEvent.click(row('srv-disk'));
    expect(screen.getByText(/Perlu ditangani di srv-disk/)).toBeInTheDocument(); expect(titles()).toEqual(['Disk hampir penuh', 'Memori rendah']);
    expect(screen.getByRole('link', { name: /Buka rincian server/ })).toHaveAttribute('href', '/monitor/3');
    expect(row('srv-disk').className).toContain('sel'); expect(row('srv-mati').className).not.toContain('sel');
    await userEvent.click(row('srv-disk'));
    expect(screen.getByText(/stream insiden lintas server/)).toBeInTheDocument();
  });
  it('pilihan di header sama dengan klik kartu', async () => {
    api(); page();
    await userEvent.selectOptions(await screen.findByLabelText('Cakupan server'), '2');
    expect(titles()).toEqual(['Server tidak terjangkau']);
    expect(screen.getByRole('button', { name: 'Periksa server ini' })).toBeInTheDocument();
  });
  it('cari dan filter "perlu dilihat" menyaring tabel; Reset mengembalikan', async () => {
    api(); page(); await screen.findByRole('table', { name: 'Status semua server' });
    await userEvent.selectOptions(screen.getByLabelText('Filter tampilan'), 'bad'); expect(within(table()).queryByText('srv-sehat')).toBeNull();
    await userEvent.type(screen.getByLabelText('Cari server'), 'disk'); expect(table().querySelectorAll('tbody tr')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Reset' })); expect(table().querySelectorAll('tbody tr')).toHaveLength(4);
  });
});

describe('Monitor semua server: aksi', () => {
  it('"Periksa semua server" memanggil API dan menampilkan ringkasannya', async () => {
    const calls = api({ 'POST /api/fleet/check': { body: { total: 4, ok: 2, unreachable: 1, failed: [{ id: 1 }] } } }); page();
    await userEvent.click(await screen.findByRole('button', { name: 'Periksa semua server' }));
    expect(calls.find((x) => x.method === 'POST' && x.path === '/api/fleet/check')).toBeTruthy();
    expect(await screen.findByText('2 server diperiksa, 1 tidak terjangkau, 1 gagal')).toBeInTheDocument();
  });
  it('"Periksa server ini" memakai API per server', async () => {
    const calls = api({ 'POST /api/servers/3/check': { body: { ok: true } } }); page();
    await userEvent.selectOptions(await screen.findByLabelText('Cakupan server'), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Periksa server ini' }));
    expect(calls.find((x) => x.path === '/api/servers/3/check')).toBeTruthy();
  });
});

describe('Monitor semua server: panel kanan', () => {
  it('Korelasi AI: kosong memberi penjelasan; tombol memanggil API lalu menampilkan rantai, langkah, dan peringatan bahwa ini dugaan', async () => {
    let made = false;
    const calls = api({ 'GET /api/fleet/correlation': () => ({ body: made ? REPORT : { ts: null, report: null } }), 'POST /api/fleet/correlate': () => { made = true; return { body: REPORT }; } }); page();
    expect(await screen.findByText(/Belum ada korelasi/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Buat korelasi' }));
    expect(calls.find((x) => x.method === 'POST' && x.path === '/api/fleet/correlate')).toBeTruthy();
    const side = within(screen.getByLabelText('Panel samping'));
    expect(await side.findByText('Layanan terhenti')).toBeInTheDocument(); expect(side.getByText('Disk 93%')).toBeInTheDocument();
    expect(side.getByText('Bersihkan disk dulu')).toBeInTheDocument(); expect(side.getByText(/dugaan AI/)).toBeInTheDocument();
    expect(side.getByRole('button', { name: 'Perbarui' })).toBeInTheDocument();
  });
  it('"Analisis AI" di header membuat korelasi; tersembunyi saat fokus ke satu server', async () => {
    const calls = api({ 'POST /api/fleet/correlate': { body: REPORT } }); page();
    await userEvent.click(await screen.findByRole('button', { name: /Analisis AI/ }));
    expect(calls.find((x) => x.method === 'POST' && x.path === '/api/fleet/correlate')).toBeTruthy();
    expect(await screen.findByText('Korelasi diperbarui')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Cakupan server'), '3');
    expect(screen.queryByRole('button', { name: /Analisis AI/ })).toBeNull();
  });
  it('tombol korelasi nonaktif bila tidak ada peringatan aktif selain Info', async () => {
    api({ 'GET /api/fleet/alerts?state=open': { body: { alerts: [ALERTS[3]] } } }); page();
    expect(await screen.findByRole('button', { name: 'Buat korelasi' })).toBeDisabled();
  });
  it('laporan AI memberi nomor berurutan: akar masalah lalu dampak berantai', async () => {
    api({ 'GET /api/fleet/correlation': { body: REPORT } }); page();
    const side = within(await screen.findByLabelText('Laporan analisis AI'));
    expect(await side.findByText(/1\. Akar masalah/)).toBeInTheDocument(); expect(side.getByText(/2\. Dampak berantai/)).toBeInTheDocument(); expect(side.getByText(/Terakhir:/)).toBeInTheDocument();
  });
  it('Layanan: ringkasan, yang tidak normal menampilkan rinciannya; Riwayat: peringatan yang selesai', async () => {
    api(); page();
    const svc = within(await screen.findByLabelText('Pemeriksaan layanan'));
    expect(await svc.findByText('2 pemeriksaan • 1 tidak normal')).toBeInTheDocument(); expect(svc.getByText('ping gagal')).toBeInTheDocument(); expect(svc.queryByText('aktif')).toBeNull();
    expect(svc.getByText('Critical')).toBeInTheDocument(); expect(svc.getByText('Normal')).toBeInTheDocument();
    expect(await screen.findByText('Lonjakan CPU')).toBeInTheDocument();
  });
});

describe('Monitor semua server: agen, hitungan normal, dan ringkasan Minor', () => {
  const WITH_AGENT = [
    srv(1, 'srv-agen', 'ok', { agent: { online: false, last_seen: Date.now() - 2 * 86400_000, version: '1.0.0' }, checks: { total: 9, ok: 4 } }),
    srv(2, 'srv-ssh', 'ok', { last_seen: Date.now() - 60_000 })
  ];
  it('pil agen menghitung yang online; kartu server beragen menyebut kiriman terakhir agen dan hitungan Normal', async () => {
    api({ 'GET /api/fleet': { body: { servers: WITH_AGENT } } }); page();
    expect(await screen.findByText('Agen: 0 online dari 1 terpasang')).toBeInTheDocument();
    await screen.findByRole('table', { name: 'Status semua server' }); const agen = row('srv-agen');
    expect(agen).toHaveTextContent('mengirim 2 hari lalu'); expect(agen).toHaveTextContent('agen mati'); expect(agen).toHaveTextContent('4 normal dari 9');
    const ssh = row('srv-ssh');
    expect(ssh).toHaveTextContent('diperiksa'); expect(ssh).not.toHaveTextContent('mengirim'); expect(ssh).not.toHaveTextContent('normal dari'); expect(ssh).toHaveTextContent('0 insiden');
  });
  it('tanpa agen: pil menyebut belum ada agen', async () => {
    api(); page();
    expect(await screen.findByText('Belum ada agen terpasang')).toBeInTheDocument();
  });
  it('dua Minor atau lebih diringkas jadi satu baris; "Buka" menampilkan masing-masing; memilih Minor menampilkan langsung', async () => {
    api({ 'GET /api/fleet/alerts?state=open': { body: { alerts: [ALERTS[0], al(31, 3, 'srv-disk', 'minor', 'Swap tinggi'), al(32, 1, 'srv-sehat', 'minor', 'Sertifikat hampir habis')] } } }); page();
    await screen.findByText(/stream insiden lintas server/);
    expect(titles()).toEqual(['Server tidak terjangkau']);
    expect(stream().getByText(/2 insiden minor: Swap tinggi, Sertifikat hampir habis/)).toBeInTheDocument(); expect(stream().getByText(/1 minor di srv-disk & 1 minor di srv-sehat/)).toBeInTheDocument();
    await userEvent.click(stream().getByRole('button', { name: 'Buka 2 minor' }));
    expect(titles()).toEqual(['Server tidak terjangkau', 'Swap tinggi', 'Sertifikat hampir habis']);
    await userEvent.click(stream().getByRole('button', { name: 'Tutup minor' }));
    await userEvent.click(stream().getByRole('button', { name: /^Minor \(2\)/ }));
    expect(titles()).toEqual(['Swap tinggi', 'Sertifikat hampir habis']);
  });
});
