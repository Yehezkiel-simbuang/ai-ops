// Arahan pengguna di tengah proses: masuk ke percakapan agen, tampil di rincian run, dan dibaca model di giliran berikutnya.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Agent from '../src/agent.js';
import * as Store from '../src/store.js';
import { harness, login, until, type Harness } from './helpers.js';

let h: Harness, serverId = 0;
beforeAll(async () => {
  h = await harness(); await login(h);
  await h.call('POST', '/api/provider', { id: 'tiruan', label: 'Tiruan', type: 'openai', baseUrl: 'http://127.0.0.1:9', apiKey: 'k-uji-1234' }); await Store.setRole('setup', 'tiruan', 'm');
  serverId = (await h.db.one<{ id: number }>("INSERT INTO servers(name,host,port,username,ssh_key_enc,created) VALUES('vm-arahan','10.0.0.9',22,'ubuntu','x',$1) RETURNING id", [Date.now()]))!.id;
});
afterAll(async () => { await h.close(); });

describe('arahan ke agen', () => {
  it('tersimpan, tampil di rincian, dan dibaca model; run yang gagal bisa dilanjutkan dengan arahan itu', async () => {
    const run = await Store.newRun({ name: 'uji arahan', serverId, goal: 'pasang database', tokenBudget: 1_000_000 });
    const seen: string[] = [];
    Agent.configure({ llm: (async (_r: string, req: { messages: Array<{ content: string }> }) => { seen.push(req.messages.map((m) => m.content).join('\n')); return { text: JSON.stringify({ thought: 'ok', command: '', done: true, summary: 'selesai' }), usage: { input: 1, output: 1 } }; }) as never });
    const r = await h.call('POST', `/api/runs/${run.id}/note`, { text: 'Pakai MySQL, jangan MariaDB.' }); expect(r.status).toBe(200);
    const d = (await h.call('GET', `/api/runs/${run.id}`)).json; expect(d.notes).toHaveLength(1); expect(d.notes[0].text).toBe('Pakai MySQL, jangan MariaDB.');
    await Agent.start(run.id); expect(await until(async () => (await Store.getRun(run.id))!.status === 'done')).toBeTruthy();
    expect(seen[0]).toContain('ARAHAN DARI PENGGUNA'); expect(seen[0]).toContain('Pakai MySQL, jangan MariaDB.');
  });
  it('agen yang berhenti dengan "BELUM TUNTAS" berstatus Perlu dicek, bukan selesai', async () => {
    const run = await Store.newRun({ name: 'uji belum tuntas', serverId, goal: 'g', tokenBudget: 1_000_000 });
    Agent.configure({ llm: (async () => ({ text: JSON.stringify({ thought: 'x', command: '', done: true, summary: 'BELUM TUNTAS: migrasi gagal di MariaDB.' }), usage: { input: 1, output: 1 } })) as never });
    await Agent.start(run.id); expect(await until(async () => (await Store.getRun(run.id))!.status === 'needs_attention')).toBeTruthy();
  });
  it('arahan kosong, terlalu panjang, atau run tidak ada ditolak; run selesai tetap menerima', async () => {
    const run = await Store.newRun({ name: 'uji arahan 2', serverId });
    expect((await h.call('POST', `/api/runs/${run.id}/note`, { text: '   ' })).status).toBe(400);
    expect((await h.call('POST', `/api/runs/${run.id}/note`, { text: 'x'.repeat(1001) })).status).toBe(400);
    expect((await h.call('POST', '/api/runs/tidak-ada/note', { text: 'a' })).status).toBe(400);
    await h.db.exec("UPDATE runs SET status='done' WHERE id=$1", [run.id]); expect((await h.call('POST', `/api/runs/${run.id}/note`, { text: 'lanjutkan' })).status).toBe(200);   // agen bisa menyatakan selesai padahal belum tuntas
  });
  it('arahan dicatat di jejak audit tanpa membocorkan lebih dari 200 karakter', async () => {
    const run = await Store.newRun({ name: 'uji arahan 3', serverId }); await h.call('POST', `/api/runs/${run.id}/note`, { text: 'a'.repeat(600) });
    const row = await h.db.one<{ detail: string }>("SELECT detail FROM audit WHERE action='run.arahan' AND detail LIKE $1 ORDER BY id DESC LIMIT 1", [`${run.id}%`]); expect(row!.detail.length).toBeLessThanOrEqual(run.id.length + 1 + 200);
  });
});
