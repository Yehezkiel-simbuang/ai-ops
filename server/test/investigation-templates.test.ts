// Templat investigasi (data hilang, situs mati setelah reboot, kesehatan MySQL): isinya lengkap dan perintah yang dipakai tergolong baca.
import { describe, expect, it } from 'vitest';
import { classify } from '../src/safety.js';
import { PLACEHOLDER, TEMPLATES } from '../src/templates.js';

const get = (id: string) => TEMPLATES.find((t) => t.id === id)!;
const holes = (goal: string): string[] => goal.match(new RegExp(PLACEHOLDER.source, 'g')) ?? [];

describe('templat investigasi', () => {
  it('ketiganya ada di kelompok Diagnosis dan tuning, hanya baca, dan isiannya sesuai dengan ask', () => {
    for (const id of ['data-hilang', 'layanan-pasca-reboot', 'mysql-kesehatan']) {
      const t = get(id); expect(t, id).toBeDefined(); expect(t.category).toBe('Diagnosis dan tuning'); expect(t.goal).toMatch(/HANYA BACA/);
      expect(t.steps.length, id).toBeGreaterThanOrEqual(7); expect(holes(t.goal).length, id).toBe(t.ask?.length ?? 0);
    }
    expect(holes(get('data-hilang').goal)).toHaveLength(2);
  });

  it('data-hilang menuntun langkah yang sama dengan investigasi nyata: database yang dipakai, data sebenarnya, binlog, server lain, log aplikasi, kesimpulan', () => {
    const g = get('data-hilang').goal;
    for (const re of [/DB_HOST/, /JANGAN menampilkan kata sandi/, /update_time/, /per bulan lalu per hari/, /DIHAPUS/, /TIDAK PERNAH DITULIS/, /DITULIS KE DATABASE LAIN/, /mysqlbinlog/, /nice -n19 ionice -c3/, /server_uuid/, /Hostname yang sama BUKAN/, /jam boot/, /Jangan menyarankan restore/]) expect(g, String(re)).toMatch(re);
  });

  it('layanan-pasca-reboot mencari konflik port dan mengingatkan worker perlu restart setelah konfigurasi berubah', () => {
    const g = get('layanan-pasca-reboot').goal;
    for (const re of [/Address already in use/, /nginx dan apache2/, /nginx -t/, /worker antrean serta php-fpm/, /vzdump/, /USULAN/]) expect(g, String(re)).toMatch(re);
  });

  it('perintah yang dipakai langkah-langkahnya tergolong baca, sedangkan yang menulis atau mengubah tetap tidak', () => {
    const read = [
      'mysqlbinlog --base64-output=decode-rows binlog.000019 | grep -aoE "^#2[0-9]{5} " | sort | uniq -c',
      'nice -n19 ionice -c3 mysqlbinlog --base64-output=decode-rows -v --start-datetime="2026-10-20 08:00:00" binlog.000019',
      'mysql -e "SHOW FULL PROCESSLIST"', 'mysql billing -e "SELECT DATE(created_at) d, COUNT(*) FROM invoices GROUP BY 1"', 'mysql -N -e "SELECT @@hostname, @@server_uuid"',
      'journalctl --list-boots', 'journalctl -b -1 --since "2026-10-20 09:30" -p warning --no-pager', 'last -x -n 12', 'ss -tlnp | grep -E ":(80|443) "',
      'systemctl --failed --no-legend', 'systemctl is-enabled apache2 nginx', 'pct list', 'pct status 103 --verbose', 'ip route', 'ping -c2 -W2 172.30.5.95',
      'nginx -t', 'apachectl -S', 'ls -lt --time-style=long-iso /var/www/app/storage/logs', 'stat -c "%n %y" /var/www/app/.env',
      'df -hT', 'curl -sk -o /dev/null -w "%{http_code}" --resolve app.example.id:443:127.0.0.1 https://app.example.id/login'
    ];
    for (const c of read) expect(classify(c).cls, c).toBe('read');
    expect(classify('grep -E "^(DB_HOST|DB_PORT)=" /var/www/app/.env').cls).toBe('change');   // .env berisi kata sandi: selalu minta persetujuan pengguna, dan templat memberi tahu agen
    expect(get('data-hilang').goal).toMatch(/membaca \.env memang meminta persetujuan/);
    for (const c of ['mysqlbinlog -r /tmp/out.sql binlog.000019', 'mysqlbinlog --result-file=/tmp/out.sql binlog.000019', 'systemctl restart nginx', 'systemctl stop apache2', 'systemctl disable apache2', 'mysql -e "DELETE FROM invoices"']) expect(classify(c).cls, c).not.toBe('read');
  });
});
