// Login password lewat ssh2: dicoba terhadap server SSH tiruan di proses yang sama (auth password, exec, host key TOFU).
import { generateKeyPairSync } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { Server } from 'ssh2';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seal } from '../src/crypto.js';
import * as SSH from '../src/ssh.js';
import { harness, login, type Harness } from './helpers.js';

let h: Harness;
const hostKey = () => generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs1', format: 'pem' }, publicKeyEncoding: { type: 'pkcs1', format: 'pem' } }).privateKey;

/** Server SSH tiruan: password "benar-123", perintah `echo ...` dijawab apa adanya, "gagal" keluar dengan kode 3. */
function fakeSsh(key: string, port = 0): Promise<{ port: number; close: () => Promise<void> }> {
  const srv = new Server({ hostKeys: [key] }, (client) => {
    client.on('authentication', (ctx) => (ctx.method === 'password' && ctx.password === 'benar-123' ? ctx.accept() : ctx.reject(['password'])));
    client.on('ready', () => client.on('session', (accept) => accept().on('exec', (acceptExec, _r, info) => {
      const stream = acceptExec();
      if (info.command === 'gagal') { stream.stderr.write('ada masalah'); stream.exit(3); } else { stream.write(`jalan: ${info.command}\n`); stream.exit(0); }
      stream.end();
    })));
    client.on('error', () => undefined);
  });
  return new Promise((resolve) => srv.listen(port, '127.0.0.1', () => resolve({ port: (srv.address() as AddressInfo).port, close: () => new Promise<void>((r) => srv.close(() => r())) })));
}
const target = (port: number, pw: string): SSH.SshTarget => ({ host: '127.0.0.1', port, username: 'ubuntu', ssh_password_enc: seal(pw) });

beforeAll(async () => { h = await harness(); await login(h); });
afterAll(async () => { await h.close(); });

describe('login password (ssh2)', () => {
  it('password benar: perintah berjalan, keluaran dan kode keluar kembali', async () => {
    const s = await fakeSsh(hostKey());
    try {
      const ok = await SSH.exec(target(s.port, 'benar-123'), 'uptime'); expect(ok).toMatchObject({ exitCode: 0, stdout: 'jalan: uptime\n', timedOut: false });
      const fail = await SSH.exec(target(s.port, 'benar-123'), 'gagal'); expect(fail.exitCode).toBe(3); expect(fail.stderr).toContain('ada masalah');
    } finally { await s.close(); }
  });

  it('password salah: gagal dengan exit 255 dan pesan, tanpa membocorkan password', async () => {
    const s = await fakeSsh(hostKey());
    try { const r = await SSH.exec(target(s.port, 'salah-pw'), 'uptime'); expect(r.exitCode).toBe(255); expect(r.stderr).not.toContain('salah-pw'); expect(r.stderr.length).toBeGreaterThan(0); } finally { await s.close(); }
  });

  it('host key diterima sekali; bila berubah di host:port yang sama, koneksi ditolak', async () => {
    const a = await fakeSsh(hostKey());
    expect((await SSH.exec(target(a.port, 'benar-123'), 'uptime')).exitCode).toBe(0); await a.close();
    const b = await fakeSsh(hostKey(), a.port);   // mesin lain (atau penyusup) di alamat yang sama
    try { const r = await SSH.exec(target(b.port, 'benar-123'), 'uptime'); expect(r.exitCode).toBe(255); expect(r.stderr).toContain('berubah'); } finally { await b.close(); }
  });

  it('kunci SSH didahulukan: server tanpa kunci dan tanpa password tetap ditolak dengan pesan kredensial', async () => {
    const r = await SSH.exec({ host: '127.0.0.1', port: 22, username: 'ubuntu' }, 'uptime'); expect(r.exitCode).toBe(255); expect(r.stderr).toContain('Kredensial');
  });
});

describe('password server lewat API', () => {
  const body = { name: 'vm-pw', host: '10.0.0.5', port: 22, username: 'ubuntu', use_sudo: false };
  it('tanpa kunci maupun password ditolak; dengan password diterima, tersegel, dan tidak pernah dikembalikan', async () => {
    expect((await h.call('POST', '/api/servers', body)).status).toBe(400);
    const r = await h.call('POST', '/api/servers', { ...body, ssh_password: 'rahasia-pw-987' }); expect(r.status).toBe(200);
    expect(r.json.has_ssh_password).toBe(true); expect(r.json.has_ssh_key).toBe(false); expect(JSON.stringify(r.json)).not.toContain('rahasia-pw'); expect(r.json).not.toHaveProperty('ssh_password_enc');
    expect(JSON.stringify((await h.call('GET', '/api/servers')).json)).not.toContain('rahasia-pw');
    const row = await h.db.one<{ ssh_password_enc: string }>("SELECT ssh_password_enc FROM servers WHERE name='vm-pw'"); expect(row!.ssh_password_enc).not.toContain('rahasia-pw'); expect(row!.ssh_password_enc).not.toBe('');
  });
  it('ubah server tanpa mengisi password mempertahankannya; hapus password tanpa kredensial lain ditolak', async () => {
    const id = (await h.db.one<{ id: number }>("SELECT id FROM servers WHERE name='vm-pw'"))!.id;
    expect((await h.call('PUT', `/api/servers/${id}`, { ...body, notes: 'catatan' })).json.has_ssh_password).toBe(true);
    expect((await h.call('PUT', `/api/servers/${id}`, { ...body, clear_ssh_password: true })).status).toBe(400);
  });
  it('password berisi baris baru ditolak', async () => {
    expect((await h.call('POST', '/api/servers', { ...body, name: 'vm-pw2', ssh_password: 'a\nb' })).status).toBe(400);
  });
});
