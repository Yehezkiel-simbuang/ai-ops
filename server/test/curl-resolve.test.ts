import { describe, expect, it } from 'vitest';
import { classify } from '../src/safety.js';

describe('curl dengan --resolve', () => {
  it('lokal bila host URL dipetakan ke 127.0.0.1 atau ::1', () => {
    expect(classify('curl -sk -o /dev/null -w "%{http_code}" --resolve app.example.id:443:127.0.0.1 https://app.example.id/login').cls).toBe('read');
    expect(classify('curl -sI --resolve=app.example.id:80:[::1] http://app.example.id/.env').cls).toBe('read');
    expect(classify('curl -s http://127.0.0.1:8080/health').cls).toBe('read');
  });
  it('bukan lokal bila URL ke host lain atau --resolve ke alamat luar', () => {
    expect(classify('curl -s --resolve a.id:443:127.0.0.1 https://situs-lain.com/x').cls).not.toBe('read');
    expect(classify('curl -s --resolve a.id:443:10.0.0.5 https://a.id/').cls).not.toBe('read');
    expect(classify('curl -s https://example.com').cls).not.toBe('read');
    expect(classify('curl -s http://localhost.evil.com/').cls).not.toBe('read');
    expect(classify('curl -s --resolve a.id:443:127.0.0.1 https://a.id/ https://luar.com/').cls).not.toBe('read');
  });
});
