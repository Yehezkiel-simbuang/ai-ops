// Teks kamus bermarkup ringan: <b>, <code>, <i>, dan <a href="/jalur">. Dipakai isi panduan agar kalimat utuh bisa diterjemahkan tanpa memecah JSX.
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { t, type MessageKey } from '@/i18n';

const TAG = /<(b|code|i)>([\s\S]*?)<\/\1>|<a href="([^"]+)">([\s\S]*?)<\/a>/g;

export function parseRich(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0, n = 0;
  for (const m of s.matchAll(TAG)) {
    if (m.index! > last) out.push(s.slice(last, m.index));
    const key = n++;
    if (m[3]) out.push(<Link key={key} to={m[3]}>{parseRich(m[4]!)}</Link>);
    else if (m[1] === 'b') out.push(<b key={key}>{parseRich(m[2]!)}</b>);
    else if (m[1] === 'i') out.push(<i key={key}>{parseRich(m[2]!)}</i>);
    else out.push(<code key={key}>{m[2]}</code>);
    last = m.index! + m[0].length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

/** Terjemahan dengan markup ringan menjadi simpul React. */
export function rt(key: MessageKey): ReactNode {
  return <Fragment>{parseRich(t(key))}</Fragment>;
}
