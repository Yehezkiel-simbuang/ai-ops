// Lama menunggu jawaban model mengikuti batas keluarannya: panggilan kecil tetap cepat gagal, panggilan besar (model penalaran) diberi waktu.
import { describe, expect, it } from 'vitest';
import { waitMs } from '../src/llm.js';

describe('lama menunggu jawaban model', () => {
  it('panggilan kecil tetap 60 detik; yang besar naik sebanding sampai 300 detik', () => {
    for (const n of [40, 300, 700, 1500, 2000]) expect(waitMs(n), String(n)).toBe(60_000);
    expect(waitMs(6000)).toBe(180_000); expect(waitMs(8000)).toBe(240_000); expect(waitMs(16000)).toBe(300_000); expect(waitMs(1_000_000)).toBe(300_000);
  });
});
