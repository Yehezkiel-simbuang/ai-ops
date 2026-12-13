// Catatan penjelasan sebuah perintah dari agen: arti tiap baris dalam bahasa awam, dampak, dan cara membatalkan.
import { t } from '@/i18n';
// Terbuka otomatis saat perintah menunggu persetujuan (di situlah pengguna butuh memahaminya); selebihnya bisa dibuka.
interface Parsed { lines: Array<{ cmd: string; note: string }>; impact: string; undo: string }

export function parseExplain(s?: string | null): Parsed | null {
  if (!s) return null;
  try {
    const j = JSON.parse(s);
    if (!j || !Array.isArray(j.lines)) return null;
    return { lines: j.lines, impact: String(j.impact ?? ''), undo: String(j.undo ?? '') };
  } catch { return null; }
}

export function CommandExplain({ explain, open = false }: { explain?: string | null; open?: boolean }) {
  const e = parseExplain(explain);
  if (!e || (!e.lines.length && !e.impact && !e.undo)) return null;
  return (
    <details className="explain" open={open}>
      <summary>{t('shell.explain.title')}</summary>
      {e.lines.length > 0 && (
        <ul style={{ margin: '8px 0', paddingLeft: 18 }}>
          {e.lines.map((l, i) => (
            <li key={i} style={{ marginBottom: 4 }}>
              {l.cmd && <code>{l.cmd}</code>}{l.cmd && ' : '}{l.note}
            </li>
          ))}
        </ul>
      )}
      {e.impact && <div><strong>{t('shell.explain.impact')}</strong> {e.impact}</div>}
      {e.undo && <div><strong>{t('shell.explain.undo')}</strong> {e.undo}</div>}
    </details>
  );
}
