// Model penalaran bisa menghabiskan batas keluaran untuk berpikir sehingga jawabannya kosong atau terpotong. Itu bukan salah format:
// agen menaikkan batas dan mengulang tanpa mencatat pesan palsu, dan berhenti dengan sebab yang jelas bila tetap begitu.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as Agent from '../src/agent.js';
import * as Store from '../src/store.js';
import { harness, login, until, type Harness } from './helpers.js';

let h: Harness, serverId = 0;
type Out = { text: string; truncated?: boolean };
/** Model palsu: balasan berurutan; mencatat batas keluaran yang diminta tiap panggilan. */
function fake(replies: Out[]) {
  const asked: number[] = []; let i = 0;
  Agent.configure({ llm: (async (_role: string, req: { maxTokens?: number }) => { asked.push(req.maxTokens ?? 0); const r = replies[Math.min(i++, replies.length - 1)]!; return { ...r, usage: { input: 10, output: r.text ? 20 : req.maxTokens ?? 0 } }; }) as never });
  return asked;
}
const done = { text: JSON.stringify({ thought: 'ok', command: '', done: true, summary: 'selesai' }) };
const newRun = async () => (await Store.newRun({ name: 'uji kosong', serverId, goal: 'uji', tokenBudget: 1_000_000 })).id;
const msgs = async (id: string) => (await h.db.query<{ role: string; content: string }>('SELECT role, content FROM messages WHERE run_id=$1 ORDER BY id', [id]));

beforeAll(async () => {
  h = await harness(); await login(h);
  await h.call('POST', '/api/provider', { id: 'tiruan', label: 'Tiruan', type: 'openai', baseUrl: 'http://127.0.0.1:9', apiKey: 'k-uji-1234' }); await Store.setRole('setup', 'tiruan', 'm');
  serverId = (await h.db.one<{ id: number }>("INSERT INTO servers(name,host,port,username,ssh_key_enc,created) VALUES('vm-kosong','10.0.0.8',22,'ubuntu','x',$1) RETURNING id", [Date.now()]))!.id;
});
afterAll(async () => { await h.close(); });

describe('jawaban model kosong atau terpotong', () => {
  it('kosong lalu normal: batas keluaran dinaikkan, tidak ada pesan "(kosong)" atau teguran format', async () => {
    const asked = fake([{ text: '', truncated: true }, done]), id = await newRun(); await Agent.start(id);
    expect(await until(async () => (await Store.getRun(id))!.status === 'done')).toBeTruthy();
    expect(asked).toEqual([8000, 16000]);
    const m = await msgs(id); expect(JSON.stringify(m)).not.toMatch(/kosong|bukan JSON/); expect(m.filter((x) => x.role === 'assistant')).toHaveLength(1);
  });
  it('JSON terpotong di tengah diperlakukan sama, bukan sebagai format tidak valid', async () => {
    const asked = fake([{ text: '{"thought": "mulai memikirkan langkah yang pan', truncated: true }, done]), id = await newRun(); await Agent.start(id);
    expect(await until(async () => (await Store.getRun(id))!.status === 'done')).toBeTruthy(); expect(asked).toEqual([8000, 16000]);
    expect(JSON.stringify(await msgs(id))).not.toMatch(/bukan JSON|memikirkan/);
  });
  it('tetap kosong: run gagal dengan sebab yang jelas, lalu bisa dilanjutkan setelah model diganti', async () => {
    const asked = fake([{ text: '', truncated: true }]), id = await newRun(); await Agent.start(id);
    expect(await until(async () => (await Store.getRun(id))!.status === 'failed')).toBeTruthy(); expect(asked).toEqual([8000, 16000]);
    const run = (await Store.getRun(id))!; expect(run.summary).toMatch(/batas keluaran 16000 token habis/); expect(run.summary).toMatch(/non-penalaran/); expect(run.summary).not.toMatch(/format tidak valid/);
    fake([done]); await Agent.start(id);   // tombol Mulai pada run gagal melanjutkan dari riwayatnya
    expect(await until(async () => (await Store.getRun(id))!.status === 'done')).toBeTruthy();
  });
  it('JSON yang memang salah (bukan terpotong) tetap dihitung format tidak valid', async () => {
    fake([{ text: 'bukan json sama sekali' }]); const id = await newRun(); await Agent.start(id);
    expect(await until(async () => (await Store.getRun(id))!.status === 'failed')).toBeTruthy(); expect((await Store.getRun(id))!.summary).toMatch(/format tidak valid/);
  });
});
