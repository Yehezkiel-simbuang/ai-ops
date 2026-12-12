import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Collapsible, RichText, parseBlocks } from './RichText';

describe('RichText', () => {
  it('judul huruf kapital, daftar berbutir dan bernomor, serta paragraf dipisah', () => {
    const b = parseBlocks('AUDIT SELESAI, HARDENING DITERAPKAN\n\nTEMUAN:\n- satu\n- dua\nCatatan biasa.\n1. langkah a\n2) langkah b');
    expect(b.map((x) => x.kind)).toEqual(['h', 'p', 'h', 'ul', 'p', 'ol']);
    expect((b[3] as { items: string[] }).items).toEqual(['satu', 'dua']); expect((b[5] as { items: string[] }).items).toEqual(['langkah a', 'langkah b']);
  });
  it('teks tidak dianggap HTML', () => {
    render(<RichText text="- <b>tebal</b>" />); expect(screen.getByText('<b>tebal</b>')).toBeInTheDocument(); expect(document.querySelector('b')).toBeNull();
  });
  it('Collapsible: tombol hanya bila panjang, dan membuka-menutup', async () => {
    const { rerender } = render(<Collapsible long={false}>isi</Collapsible>); expect(screen.queryByRole('button')).toBeNull();
    rerender(<Collapsible long>isi</Collapsible>);
    const t = screen.getByRole('button', { name: 'Tampilkan semua' }); expect(t).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(t); expect(screen.getByRole('button', { name: 'Ciutkan' })).toHaveAttribute('aria-expanded', 'true');
  });
});
