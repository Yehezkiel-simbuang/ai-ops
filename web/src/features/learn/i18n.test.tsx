import { LANG_KEY } from '@/i18n';

// Materi dibangun saat modul dimuat, jadi bahasa diatur sebelum impor dinamis.
async function loadIn(lang: 'en' | 'id') {
  localStorage.setItem(LANG_KEY, lang); vi.resetModules();
  const out = { topics: (await import('./topics')).TOPICS, guide: (await import('../guide/content')).SECTIONS };
  localStorage.setItem(LANG_KEY, 'id');
  return out;
}

describe('bahasa materi Belajar dan Panduan', () => {
  it('Inggris: teks topik dan panduan berbahasa Inggris, struktur tetap sama dengan Indonesia', async () => {
    const en = await loadIn('en'), id = await loadIn('id');
    expect(en.topics[0]!.title).toBe('Basic app flow');
    expect(id.topics[0]!.title).toBe('Alur dasar aplikasi');
    expect(en.guide[0]!.title).toBe('Overview: adding your first server');
    expect(en.topics.length).toBe(id.topics.length); expect(en.guide.length).toBe(id.guide.length);
    for (const [i, t] of en.topics.entries()) {
      const o = id.topics[i]!;
      expect(t.steps.map((s) => [s.from, s.to, s.kind])).toEqual(o.steps.map((s) => [s.from, s.to, s.kind]));
      expect(t.nodes.map((n) => [n.id, n.x, n.y])).toEqual(o.nodes.map((n) => [n.id, n.x, n.y]));
      expect(t.steps.every((s) => s.title && s.note && s.facts.length)).toBe(true);
    }
  });
});
