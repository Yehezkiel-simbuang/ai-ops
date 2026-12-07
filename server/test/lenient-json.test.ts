// Balasan model dengan regex di dalam string perintah ("\{80\}", "\.") harus tetap terbaca sebagai perintah, bukan tampil mentah.
import { describe, expect, it } from 'vitest';
import { parseReply as chatReply, sayOf } from '../src/chat.js';
import { parseReply as agentReply } from '../src/agent.js';
import { parseLenient } from '../src/lenient-json.js';

const raw = '{"say":"Saya cek","command":"grep -o \'.\\{80\\}localhost:5000.\\{80\\}\' /opt/app/index.js | head -3","purpose":"lihat konteks"}';

describe('parseLenient', () => {
  it('JSON sah tidak berubah, termasuk escape yang sah', () => {
    expect(parseLenient('{"a":"x\\ny\\\\z\\"q\\u00e9"}')).toEqual({ a: 'x\ny\\z"qé' });
  });
  it('escape tak sah dipertahankan apa adanya sebagai garis miring + karakter', () => {
    expect(parseLenient('{"c":"a\\.b\\{2\\}\\d"}')).toEqual({ c: 'a\\.b\\{2\\}\\d' });
  });
  it('tetap gagal bila memang bukan JSON', () => { expect(() => parseLenient('{bukan json')).toThrow(); });
});

describe('beberapa objek dalam satu balasan', () => {
  const two = '{"say":"Selesai {ok}\\n\\n```\\ndiagram\\n```"}{"command":"","purpose":""}';
  it('dua objek berurutan digabung; objek kosong tidak menimpa; kurung di dalam string tidak mengacaukan', () => {
    expect(chatReply(two)).toEqual({ say: 'Selesai {ok}\n\n```\ndiagram\n```', command: '', purpose: '' });
    expect(sayOf(two)).toBe('Selesai {ok}\n\n```\ndiagram\n```');
  });
  it('objek kedua yang berisi perintah tetap dibaca sebagai perintah', () => {
    expect(chatReply('{"say":"cek"}\n{"command":"df -h","purpose":"disk"}')).toMatchObject({ say: 'cek', command: 'df -h', purpose: 'disk' });
  });
  it('teks di sekitar objek diabaikan; tanpa objek = null', () => {
    expect(agentReply('Ini: {"done":true,"summary":"ok"} selesai')).toMatchObject({ done: true });
    expect(chatReply('hanya teks biasa')).toBeNull(); expect(chatReply('{rusak')).toBeNull();
  });
});

describe('balasan dengan regex di perintah', () => {
  it('chat: terbaca sebagai perintah dan teks yang tampil hanya "say"', () => {
    const r = chatReply(raw); expect(r?.command).toContain('\\{80\\}'); expect(r?.command).toContain('localhost:5000');
    expect(sayOf(raw)).toBe('Saya cek');
  });
  it('agen setup: terbaca juga', () => { expect(agentReply(raw)?.command).toContain('\\{80\\}'); });
});
