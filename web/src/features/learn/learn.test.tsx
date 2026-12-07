import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '@/test/utils';
import { LearnPage } from './LearnPage';
import { TOPICS } from './topics';

const first = TOPICS[0]!;
const choose = async (title: string) => {   // buka pemilih topik lalu pilih satu topik
  await userEvent.click(screen.getByRole('button', { name: /Pilih topik/ }));
  await userEvent.click(within(screen.getByRole('dialog', { name: 'Daftar topik' })).getByRole('button', { name: title }));
};

describe('halaman Belajar', () => {
  it('data topik konsisten: langkah merujuk simpul yang ada, simpul muncul sebelum dipakai, ikon di dalam kanvas', () => {
    expect(TOPICS.length).toBeGreaterThanOrEqual(13);
    expect(new Set(TOPICS.map((t) => t.id)).size, 'id topik harus unik').toBe(TOPICS.length);
    for (const t of TOPICS) {
      const ids = new Set(t.nodes.map((n) => n.id));
      expect(t.steps.length, t.id).toBeGreaterThan(2);
      for (const s of t.steps) {
        expect(s.title, t.id).toBeTruthy(); expect(s.facts.length, `${t.id}: ${s.title}`).toBeGreaterThanOrEqual(2);
        for (const d of s.down ?? []) expect(ids.has(d), `${t.id}: down ${d}`).toBe(true);
      }
      t.steps.forEach((s, i) => {
        expect(ids.has(s.from), `${t.id} langkah ${i + 1} dari`).toBe(true); expect(ids.has(s.to), `${t.id} langkah ${i + 1} ke`).toBe(true);
        for (const id of [s.from, s.to]) expect(t.nodes.find((n) => n.id === id)!.at ?? 1, `${t.id}: ${id} dipakai sebelum muncul`).toBeLessThanOrEqual(i + 1);
      });
      for (const n of t.nodes) expect(n.x - 70 >= 0 && n.x + 70 <= 800 && n.y - 45 + 34 >= 0 && n.y + 34 + 68 <= 400, `${t.id}:${n.id} di luar kanvas`).toBe(true);
    }
  });

  it('topik berbobot: ada masalah yang dipecahkan, salah kaprah, dan contoh nyata di langkah penting', () => {
    for (const t of TOPICS) {
      expect(t.problem, t.id).toBeTruthy(); expect(t.myths?.length, t.id).toBeGreaterThanOrEqual(1);
      expect(t.steps.filter((s) => s.real && s.why).length, `${t.id}: terlalu sedikit langkah yang dijelaskan mendalam`).toBeGreaterThanOrEqual(2);
    }
  });

  it('LANGKAH memajukan satu langkah: panel detail berubah; ULANG kembali ke awal', async () => {
    renderWithProviders(<LearnPage />);
    expect(screen.getByText(/Tekan/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'LANGKAH' }));
    const detail = () => within(screen.getByLabelText('Detail langkah'));
    expect(detail().getByText(`Langkah 1 dari ${first.steps.length}`)).toBeInTheDocument(); expect(detail().getByText(first.steps[0]!.title)).toBeInTheDocument();
    expect(detail().getByText(first.steps[0]!.note)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'LANGKAH' }));
    expect(detail().getByText(`Langkah 2 dari ${first.steps.length}`)).toBeInTheDocument(); expect(detail().getByText(first.steps[1]!.title)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Ulangi dari awal' }));
    expect(screen.getByText(/Tekan/)).toBeInTheDocument(); expect(screen.getByLabelText('Ringkasan topik')).toBeInTheDocument();
  });

  it('panel detail memuat contoh nyata, kenapa, kalau gagal, dan coba sendiri', async () => {
    renderWithProviders(<LearnPage />);
    await userEvent.click(screen.getByRole('button', { name: 'LANGKAH' }));   // langkah 1 topik pertama punya semuanya
    const d = within(screen.getByLabelText('Detail langkah'));
    expect(d.getByText('Kenapa dirancang begitu')).toBeInTheDocument(); expect(d.getByText('Contoh nyata')).toBeInTheDocument();
    expect(d.getByText('Kalau gagal')).toBeInTheDocument(); expect(d.getByText('Coba sendiri')).toBeInTheDocument();
  });

  it('tombol Ringkasan dan Detail langkah berganti panel kanan', async () => {
    renderWithProviders(<LearnPage />);
    await userEvent.click(screen.getByRole('button', { name: 'LANGKAH' }));
    await userEvent.click(screen.getByRole('button', { name: /Ringkasan/ }));
    expect(screen.getByLabelText('Ringkasan topik')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Detail langkah/ }));
    expect(screen.getByLabelText('Detail langkah')).toBeInTheDocument();
  });

  it('salah kaprah bisa dibuka', async () => {
    renderWithProviders(<LearnPage />);
    expect(screen.getByText('Masalah yang dipecahkan')).toBeInTheDocument();
    await userEvent.click(screen.getByText(/Salah kaprah yang umum/));
    expect(screen.getByText(first.myths![0]![0])).toBeVisible();
  });

  it('ganti topik mengganti diagram dan ringkasan, serta menyetel ulang langkah', async () => {
    renderWithProviders(<LearnPage />);
    await userEvent.click(screen.getByRole('button', { name: 'LANGKAH' }));
    const t = TOPICS[2]!;
    await choose(t.title);
    expect(screen.getByRole('img', { name: `Diagram ${t.title}` })).toBeInTheDocument();
    expect(within(screen.getByLabelText('Ringkasan topik')).getByText(t.overview)).toBeInTheDocument();
    expect(screen.getByText(/Tekan/)).toBeInTheDocument();
  });

  it('simpul yang baru muncul di langkah tertentu tidak tampil lebih awal', async () => {
    renderWithProviders(<LearnPage />);
    const t = TOPICS.find((x) => x.nodes.some((n) => (n.at ?? 1) > 1))!;
    const late = t.nodes.find((n) => (n.at ?? 1) > 1)!;
    await choose(t.title);
    const svg = () => screen.getByRole('img', { name: `Diagram ${t.title}` });
    expect(within(svg()).queryByText(late.label)).toBeNull();
    for (let i = 0; i < late.at!; i++) await userEvent.click(screen.getByRole('button', { name: 'LANGKAH' }));
    expect(within(svg()).getByText(late.label)).toBeInTheDocument();
  });

  it('server yang mati ditandai MATI di diagram sejak langkah itu', async () => {
    renderWithProviders(<LearnPage />);
    const t = TOPICS.find((x) => x.steps.some((s) => s.down?.length))!;
    const at = t.steps.findIndex((s) => s.down?.length) + 1;
    await choose(t.title);
    const svg = () => screen.getByRole('img', { name: `Diagram ${t.title}` });
    for (let i = 0; i < at - 1; i++) await userEvent.click(screen.getByRole('button', { name: 'LANGKAH' }));
    expect(within(svg()).queryByText('MATI')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'LANGKAH' }));
    expect(within(svg()).getByText('MATI')).toBeInTheDocument();
  });

  it('pemilih topik: cari menyaring daftar, kategori dikelompokkan, tombol sebelumnya dan berikutnya berpindah topik', async () => {
    renderWithProviders(<LearnPage />);
    await userEvent.click(screen.getByRole('button', { name: /Pilih topik/ }));
    const dlg = within(screen.getByRole('dialog', { name: 'Daftar topik' }));
    const heads = dlg.getAllByRole('heading').map((h) => h.textContent ?? '');
    for (const cat of new Set(TOPICS.map((t) => t.category))) expect(heads.some((h) => h.startsWith(cat)), `kategori ${cat}`).toBe(true);
    await userEvent.type(dlg.getByLabelText('Cari topik'), 'redis');
    expect(dlg.getAllByRole('button').filter((b) => b.className.includes('learn-pop-item')).length).toBe(TOPICS.filter((t) => /redis/i.test(`${t.title} ${t.sub} ${t.category}`)).length);
    expect(dlg.queryByRole('button', { name: 'Load balancer' })).toBeNull();
    await userEvent.clear(dlg.getByLabelText('Cari topik')); await userEvent.type(dlg.getByLabelText('Cari topik'), 'zzzzqq');
    expect(dlg.getByText('Tidak ada topik yang cocok.')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Daftar topik' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Topik sebelumnya' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Topik berikutnya' }));
    expect(screen.getByRole('img', { name: `Diagram ${TOPICS[1]!.title}` })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Topik sebelumnya' }));
    expect(screen.getByRole('img', { name: `Diagram ${TOPICS[0]!.title}` })).toBeInTheDocument();
  });

  it('label simpul bermasalah bisa disesuaikan per langkah (bukan selalu MATI)', async () => {
    renderWithProviders(<LearnPage />);
    const t = TOPICS.find((x) => x.steps.some((s) => s.downLabel))!;
    const at = t.steps.findIndex((s) => s.downLabel) + 1;
    await choose(t.title);
    for (let i = 0; i < at; i++) await userEvent.click(screen.getByRole('button', { name: 'LANGKAH' }));
    expect(within(screen.getByRole('img', { name: `Diagram ${t.title}` })).getByText(t.steps[at - 1]!.downLabel!)).toBeInTheDocument();
  });
});
