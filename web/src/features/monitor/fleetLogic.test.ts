import type { Level } from '@/api/types';
import { al, srv } from './fleetFixtures';
import { joinId, affectedServers, breakdownText, byServer, filterAlerts, fleetRows, fleetVerdict, groupByServer, levelCounts, scopeAlerts, unackedOf, withMinorDigest } from './fleetLogic';

describe('urutan server', () => {
  const FLEET = [srv(1, 'srv-sehat', 'ok'), srv(2, 'srv-mati', 'tidak terjangkau', { open_alerts: 2 }, {}, ['critical', 'x']), srv(3, 'srv-disk', 'peringatan', {}, {}, ['major', 'x']), srv(4, 'srv-baru', 'belum'), srv(5, 'srv-diam', 'ok', {}, {}, ['minor', 'x'])];
  it('tidak terjangkau, lalu peringatan menurut tingkat, lalu belum diperiksa, lalu sehat', () => {
    expect(fleetRows(FLEET).map((r) => r.name)).toEqual(['srv-mati', 'srv-disk', 'srv-diam', 'srv-baru', 'srv-sehat']);
  });
  it('stabil menurut nama dan tidak mengubah data asal', () => {
    const src = [srv(1, 'b', 'ok'), srv(2, 'a', 'ok')];
    expect(fleetRows(src).map((r) => r.name)).toEqual(['a', 'b']); expect(src[0]!.name).toBe('b');
  });
});

describe('peringatan', () => {
  const A = [al(1, 2, 'srv-mati', 'critical', 'Server tidak terjangkau'), al(2, 3, 'srv-disk', 'major', 'Disk hampir penuh'), al(3, 3, 'srv-disk', 'minor', 'Memori rendah', { acked: true }), al(4, 1, 'srv-sehat', 'info', 'Pembaruan tersedia')];
  it('hitungan per tingkat, jumlah server terdampak, dan yang belum dilihat', () => {
    expect(levelCounts(A)).toEqual({ all: 4, critical: 1, major: 1, minor: 1, info: 1, unacked: 3 });
    expect(affectedServers(A, 'major')).toBe(1); expect(affectedServers([...A, al(5, 9, 'x', 'major', 'y')], 'major')).toBe(2);
    expect(unackedOf(A, 'minor')).toBe(0); expect(unackedOf(A, 'critical')).toBe(1);
  });
  it('cakupan satu server hanya mengambil peringatannya', () => {
    expect(scopeAlerts(A, 3).map((a) => a.id)).toEqual([2, 3]); expect(scopeAlerts(A, 'ALL')).toHaveLength(4);
  });
  it('penyaringan: tingkat, status dilihat, dan pencarian di judul, rincian, nama dan alamat server; terparah dulu', () => {
    const f = (o: Partial<{ severity: Level | 'all'; ack: 'all' | 'unacked' | 'acked'; query: string }>) => filterAlerts(A, { severity: 'all', ack: 'all', query: '', ...o }).map((a) => a.id);
    expect(f({})).toEqual([1, 2, 3, 4]);
    expect(f({ severity: 'major' })).toEqual([2]); expect(f({ ack: 'acked' })).toEqual([3]); expect(f({ ack: 'unacked' })).toEqual([1, 2, 4]);
    expect(f({ query: 'DISK' })).toEqual([2, 3]);          // nama server srv-disk dan judul "Disk ..."
    expect(f({ query: '10.0.0.1' })).toEqual([4]);          // alamat
    expect(f({ query: 'rinci memori' })).toEqual([3]);      // rincian
    expect(f({ query: 'tidak-ada' })).toEqual([]);
  });
  it('sama tingkat: yang terbaru dulu', () => {
    const l = [al(1, 1, 'a', 'major', 'lama', { ts: 100 }), al(2, 1, 'a', 'major', 'baru', { ts: 900 })];
    expect(filterAlerts(l, { severity: 'all', ack: 'all', query: '' }).map((a) => a.title)).toEqual(['baru', 'lama']);
  });
  it('pengelompokan per server: yang paling parah di atas', () => {
    expect(groupByServer(filterAlerts(A, { severity: 'all', ack: 'all', query: '' })).map((g) => [g.name, g.items.length])).toEqual([['srv-mati', 1], ['srv-disk', 2], ['srv-sehat', 1]]);
  });
});

describe('vonis armada', () => {
  const S = [srv(1, 'a', 'ok'), srv(2, 'b', 'ok'), srv(3, 'c', 'ok')];
  it('tanpa server: belum ada data', () => { expect(fleetVerdict([], []).verdict).toBe('nodata'); });
  it('semua belum diperiksa: belum ada data, dan menyuruh memeriksa', () => {
    const v = fleetVerdict([srv(1, 'a', 'belum')], []); expect(v.verdict).toBe('nodata'); expect(v.detail).toContain('Periksa semua server');
  });
  it('server tidak terjangkau mengalahkan segalanya', () => {
    const v = fleetVerdict([...S, srv(4, 'd', 'tidak terjangkau')], [al(1, 4, 'd', 'critical', 'x')]); expect(v.verdict).toBe('down'); expect(v.headline).toBe('1 dari 4 server tidak terjangkau');
  });
  it('Critical: menyebut jumlah dan sebarannya', () => {
    const v = fleetVerdict(S, [al(1, 1, 'a', 'critical', 'x'), al(2, 1, 'a', 'major', 'y'), al(3, 2, 'b', 'major', 'z')]);
    expect(v.verdict).toBe('crit'); expect(v.headline).toBe('1 Critical dan 2 Major di 2 dari 3 server');
  });
  it('Major atau Minor saja: peringatan; Info tidak dihitung; tanpa apa pun: sehat', () => {
    expect(fleetVerdict(S, [al(1, 1, 'a', 'major', 'x')]).verdict).toBe('warn');
    expect(fleetVerdict(S, [al(1, 1, 'a', 'minor', 'x')]).detail).toContain('dini');
    const ok = fleetVerdict(S, [al(1, 1, 'a', 'info', 'x')]); expect(ok.verdict).toBe('ok'); expect(ok.headline).toBe('Semua 3 server sehat');
  });
  it('judul memakai koma dan "dan" yang wajar untuk tiga bagian', () => {
    const v = fleetVerdict(S, [al(1, 1, 'a', 'critical', 'x'), al(2, 2, 'b', 'major', 'y'), al(3, 2, 'b', 'major', 'z'), al(4, 3, 'c', 'minor', 'w')]);
    expect(v.headline).toBe('1 Critical, 2 Major dan 1 Minor di 3 dari 3 server');
    expect([joinId([]), joinId(['a']), joinId(['a', 'b']), joinId(['a', 'b', 'c'])]).toEqual(['', 'a', 'a dan b', 'a, b dan c']);
  });
});

describe('rincian per server dan ringkasan Minor', () => {
  const A = [al(1, 1, 'srv-a', 'critical', 'x'), al(2, 1, 'srv-a', 'critical', 'y'), al(3, 2, 'srv-b', 'critical', 'z'), al(4, 1, 'srv-a', 'minor', 'm1'), al(5, 2, 'srv-b', 'major', 'j'), al(6, 3, 'srv-c', 'minor', 'm2')];
  it('byServer: terbanyak dulu, lalu menurut nama', () => {
    expect(byServer(A, 'critical')).toEqual([{ name: 'srv-a', n: 2 }, { name: 'srv-b', n: 1 }]);
    expect(byServer(A, 'info')).toEqual([]);
  });
  it('breakdownText: "N di server", paling banyak tiga, sisanya disebut, dan "Tidak ada" bila kosong', () => {
    expect(breakdownText(A, 'critical')).toBe('2 di srv-a • 1 di srv-b');
    expect(breakdownText(A, 'info')).toBe('Tidak ada');
    const many = ['a', 'b', 'c', 'd', 'e'].map((n, i) => al(i + 1, i + 1, `srv-${n}`, 'major', 't'));
    expect(breakdownText(many, 'major')).toBe('1 di srv-a • 1 di srv-b • 1 di srv-c • +2 server lain');
  });
  it('withMinorDigest: dua Minor atau lebih menjadi satu baris di tempat Minor pertama; yang lain tetap', () => {
    const sorted = filterAlerts(A, { severity: 'all', ack: 'all', query: '' });
    const out = withMinorDigest(sorted, true);
    expect(out.map((i) => (i.kind === 'digest' ? `digest(${i.alerts.length})` : i.alert.id))).toEqual([1, 2, 3, 5, 'digest(2)']);
  });
  it('withMinorDigest: satu Minor, atau dimatikan, tidak diringkas', () => {
    expect(withMinorDigest(A.filter((a) => a.id !== 6), true).every((i) => i.kind === 'alert')).toBe(true);
    expect(withMinorDigest(A, false).every((i) => i.kind === 'alert')).toBe(true);
  });
});
