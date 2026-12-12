// Pemutaran ulang: indeks bingkai yang sedang ditampilkan, putar/jeda, kecepatan, dan lompat.
import { useEffect, useState } from 'react';

export const SPEEDS = [1, 2, 4, 8];

/** Indeks bingkai yang sedang ditampilkan. Mulai dari awal dan berhenti di akhir; `restartKey` berubah = mulai lagi. */
export function usePlayback(length: number, restartKey: unknown) {
  const [index, setIndex] = useState(0), [playing, setPlaying] = useState(true), [speed, setSpeed] = useState(2);
  useEffect(() => { setIndex(0); setPlaying(true); }, [restartKey]);
  useEffect(() => {
    if (!playing || length <= 1) return;
    const id = setInterval(() => setIndex((i) => { if (i + 1 >= length) { setPlaying(false); return length - 1; } return i + 1; }), 500 / speed);
    return () => clearInterval(id);
  }, [playing, speed, length]);
  const seek = (i: number) => { setPlaying(false); setIndex(Math.max(0, Math.min(length - 1, i))); };
  const toggle = () => { if (index >= length - 1) { setIndex(0); setPlaying(true); } else setPlaying((p) => !p); };
  return { index: Math.min(index, Math.max(0, length - 1)), playing, speed, setSpeed, seek, toggle, restart: () => { setIndex(0); setPlaying(true); } };
}
