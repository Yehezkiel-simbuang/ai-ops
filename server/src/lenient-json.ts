/** JSON.parse yang memaafkan escape tak sah. Model sering menulis regex di dalam string perintah ("grep '\{80\}'", "\.", "\d"); itu bukan JSON sah dan seluruh balasan jadi ditolak. Garis miring terbalik yang bukan escape sah dilipat dua, jadi hasilnya tetap persis yang dimaksud model. */
export function parseLenient(s: string): unknown {
  try { return JSON.parse(s); } catch { /* coba perbaiki */ }
  return JSON.parse(s.replace(/\\(?:(u[0-9a-fA-F]{4})|(["\\/bfnrt])|(.))/gs, (_m, u, ok, bad) => u || ok ? `\\${u ?? ok}` : `\\\\${bad}`));
}

/** Semua objek JSON tingkat atas dalam teks, berurutan (string dan kurung di dalam string diperhatikan). */
function topLevelObjects(t: string): string[] {
  const out: string[] = []; let depth = 0, start = -1, inStr = false, esc = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"' && depth > 0) inStr = true;
    else if (c === '{') { if (depth++ === 0) start = i; }
    else if (c === '}' && depth > 0 && --depth === 0) out.push(t.slice(start, i + 1));
  }
  return out;
}

/** Balasan model sebagai satu objek. Model kadang mengirim beberapa objek berurutan ({"say":...}{"command":"",...}); semuanya dibaca dan digabung, nilai kosong tidak menimpa yang sudah terisi. null bila tidak ada objek yang terbaca. */
export function parseObjects(text: string): Record<string, unknown> | null {
  let merged: Record<string, unknown> | null = null;
  for (const s of topLevelObjects(text)) {
    let j: unknown; try { j = parseLenient(s); } catch { continue; }
    if (!j || typeof j !== 'object' || Array.isArray(j)) continue;
    merged ??= {};
    for (const [k, v] of Object.entries(j)) if (!(k in merged) || (v !== '' && v != null)) merged[k] = v;
  }
  return merged;
}
