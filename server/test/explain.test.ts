import { describe, expect, it } from 'vitest';
import { cleanExplain, parseExplain } from '../src/explain.js';

describe('catatan penjelasan perintah', () => {
  it('bentuk baku disimpan dan terbaca kembali', () => {
    const s = cleanExplain({ lines: [{ cmd: 'set -e', note: 'berhenti di galat pertama' }], impact: 'layanan restart', undo: 'jalankan cp -a cadangan' });
    expect(parseExplain(s)).toEqual({ lines: [{ cmd: 'set -e', note: 'berhenti di galat pertama' }], impact: 'layanan restart', undo: 'jalankan cp -a cadangan' });
  });
  it('bentuk longgar (larik pasangan, nama kunci lain) tetap diterima', () => {
    const e = parseExplain(cleanExplain({ lines: [['ls -al', 'daftar berkas']], dampak: 'tidak ada', batal: '-' }))!;
    expect(e.lines).toEqual([{ cmd: 'ls -al', note: 'daftar berkas' }]); expect(e.impact).toBe('tidak ada'); expect(e.undo).toBe('-');
  });
  it('sampah dibuang, bukan galat', () => {
    for (const x of [null, undefined, 'teks', 5, {}, { lines: 'x' }, { lines: [{ cmd: 'a' }] }]) expect(cleanExplain(x)).toBe('');
    expect(parseExplain('bukan json')).toBeNull(); expect(parseExplain('')).toBeNull(); expect(parseExplain('{"x":1}')).toBeNull();
  });
  it('dipotong supaya tak membengkak', () => {
    const e = parseExplain(cleanExplain({ lines: Array.from({ length: 80 }, () => ({ cmd: 'x'.repeat(900), note: 'y'.repeat(900) })), impact: 'z'.repeat(5000) }))!;
    expect(e.lines).toHaveLength(30); expect(e.lines[0]!.cmd).toHaveLength(200); expect(e.lines[0]!.note).toHaveLength(300); expect(e.impact).toHaveLength(400);
  });
});
