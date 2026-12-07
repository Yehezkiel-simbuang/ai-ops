// Catatan penjelasan untuk perintah yang diusulkan model: tiap baris dijelaskan dalam bahasa awam, plus dampak dan cara membatalkan.
// Balasan model tak boleh dipercaya begitu saja: bentuknya dirapikan dan dipotong, yang tak terbaca dibuang (hasilnya string kosong, bukan galat).
export interface Explain { lines: Array<{ cmd: string; note: string }>; impact: string; undo: string }

const str = (v: unknown, n: number): string => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

/** Rapikan `explain` dari model menjadi teks JSON untuk disimpan; '' bila tak ada yang bisa dipakai. */
export function cleanExplain(x: unknown): string {
  if (!x || typeof x !== 'object') return '';
  const o = x as Record<string, unknown>;
  const raw = Array.isArray(o.lines) ? o.lines : [];
  const lines = raw.slice(0, 30).map((l) => {
    if (Array.isArray(l)) return { cmd: str(l[0], 200), note: str(l[1], 300) };
    const r = (l ?? {}) as Record<string, unknown>; return { cmd: str(r.cmd ?? r.command ?? r.c, 200), note: str(r.note ?? r.n ?? r.arti, 300) };
  }).filter((l) => l.note);
  const impact = str(o.impact ?? o.dampak, 400), undo = str(o.undo ?? o.batal, 300);
  if (!lines.length && !impact && !undo) return '';
  return JSON.stringify({ lines, impact, undo } satisfies Explain);
}

/** Baca kembali teks yang disimpan; null bila kosong atau rusak. */
export function parseExplain(s: unknown): Explain | null {
  if (!s) return null;
  try { const j = JSON.parse(String(s)); return j && Array.isArray(j.lines) ? (j as Explain) : null; } catch { return null; }
}
