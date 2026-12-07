// Setup dari link GitHub: memeriksa repositori lewat API GitHub (hanya baca), mengklasifikasi jenis proyeknya (repo-detect.ts), lalu membuat
// run Setup dengan rencana dan tujuan yang disusun dari hasilnya. Repo privat memakai token baca-saja milik pengguna yang disimpan tersegel.
// Token tidak pernah masuk ke perintah, tujuan, atau keluaran: di server ia hanya dititipkan lewat variabel AIOPS_GIT_AUTH saat perintah dijalankan.
import { audit, bad, db } from './context.js';
import { open, seal } from './crypto.js';
import { KEY_FILES, defaults, detect, goal, items, type Detection, type Item, type Method } from './repo-detect.js';
import * as Servers from './servers.js';
import * as Store from './store.js';

type Res = { status: number; headers: { get(name: string): string | null }; json(): Promise<any>; text(): Promise<string> };
export type Fetcher = (url: string, init: { headers: Record<string, string>; signal: AbortSignal }) => Promise<Res>;
let doFetch: Fetcher = (url, init) => fetch(url, init);
export function setFetch(f: Fetcher | null): void { doFetch = f ?? ((url, init) => fetch(url, init)); }

const NAME = /^[A-Za-z0-9_.-]{1,100}$/, BRANCH = /^[A-Za-z0-9._/-]{1,100}$/, TOKEN = /^[A-Za-z0-9_-]{20,255}$/;

export interface RepoRef { owner: string; repo: string }
export function parseRepoUrl(input: string): RepoRef {
  const m = /^(?:https?:\/\/(?:www\.)?github\.com\/|git@github\.com:|github\.com\/)([^/\s]+)\/([^/\s?#]+?)(?:\.git)?(?:[/?#].*)?$/i.exec(String(input ?? '').trim());
  if (!m || !NAME.test(m[1]!) || !NAME.test(m[2]!) || /^\.+$/.test(m[1]!) || /^\.+$/.test(m[2]!)) throw bad('Link tidak dikenali. Pakai bentuk https://github.com/pemilik/repositori (hanya github.com yang didukung).');
  return { owner: m[1]!, repo: m[2]! };
}
const validBranch = (b: string): boolean => BRANCH.test(b) && !b.startsWith('-') && !b.startsWith('/') && !b.includes('..') && !b.endsWith('/');

async function gh(path: string, token: string, accept = 'application/vnd.github+json'): Promise<Res> {
  const headers: Record<string, string> = { Accept: accept, 'User-Agent': 'aiops-agent', 'X-GitHub-Api-Version': '2022-11-28' };
  if (token) headers.Authorization = `Bearer ${token}`;
  try { return await doFetch(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(15_000) }); }
  catch { throw bad('GitHub tidak terjangkau dari AI Ops. Periksa koneksi internet server ini.'); }
}

// ---------- token repo privat
const lower = (r: RepoRef): [string, string] => [r.owner.toLowerCase(), r.repo.toLowerCase()];
async function savedToken(r: RepoRef): Promise<string> { const row = await db().one('SELECT token_enc FROM repo_tokens WHERE owner=$1 AND repo=$2', lower(r)); return row ? open(row.token_enc) : ''; }
async function saveToken(r: RepoRef, token: string): Promise<void> {
  await db().exec('INSERT INTO repo_tokens(owner,repo,token_enc,created) VALUES($1,$2,$3,$4) ON CONFLICT (owner,repo) DO UPDATE SET token_enc=EXCLUDED.token_enc, created=EXCLUDED.created', [...lower(r), seal(token), Date.now()]);
  await audit('pengguna', 'repo.token', `${r.owner}/${r.repo} token baca-saja disimpan`);
}
export async function forgetToken(url: string): Promise<{ ok: true }> {
  const r = parseRepoUrl(url); await db().exec('DELETE FROM repo_tokens WHERE owner=$1 AND repo=$2', lower(r)); await audit('pengguna', 'repo.token', `${r.owner}/${r.repo} token dihapus`); return { ok: true };
}
export const tokens = () => db().query('SELECT owner, repo, created FROM repo_tokens ORDER BY created DESC');

// ---------- analisis
export interface RepoMeta { owner: string; name: string; full: string; isPrivate: boolean; branch: string }
export type Analysis =
  | { state: 'needs_token'; message: string; repo: { owner: string; name: string } }
  | { state: 'ready'; repo: RepoMeta; detection: Detection; plans: Record<string, Item[]>; defaults: { dir: string; port: number | null }; tokenSaved: boolean };

export async function analyze(url: string, o: { token?: string; branch?: string } = {}): Promise<Analysis> {
  const ref = parseRepoUrl(url), given = String(o.token ?? '').trim();
  if (given && !TOKEN.test(given)) throw bad('Token tidak valid (hanya huruf, angka, garis bawah, dan strip).');
  const stored = await savedToken(ref), token = given || stored;
  const res = await gh(`/repos/${ref.owner}/${ref.repo}`, token);
  if (res.status === 404 && !token) return { state: 'needs_token', repo: { owner: ref.owner, name: ref.repo }, message: 'Repositori tidak ditemukan tanpa login. Bila ini repositori privat, isi token baca-saja (fine-grained token dengan izin Contents: Read-only untuk repo ini saja).' };
  if (res.status === 404) throw bad('Token tidak punya akses ke repositori ini, atau repositori tidak ada. Pastikan token dibuat untuk repo yang benar dengan izin Contents: Read-only.');
  if (res.status === 401) throw bad(given ? 'Token ditolak GitHub (salah atau sudah kedaluwarsa).' : 'Token tersimpan sudah tidak berlaku. Isi token baru.');
  if (res.status === 403 || res.status === 429) throw bad(res.headers.get('x-ratelimit-remaining') === '0' ? 'Batas permintaan GitHub tercapai. Isi token baca-saja atau coba lagi nanti.' : 'GitHub menolak akses (403).');
  if (res.status !== 200) throw bad(`GitHub menjawab ${res.status}.`);
  const meta = await res.json(), full = String(meta.full_name ?? ''), [owner, name] = full.split('/');
  if (!owner || !name || !NAME.test(owner) || !NAME.test(name)) throw bad('Jawaban GitHub tidak terbaca.');
  const branch = String(o.branch || meta.default_branch || '');
  if (!validBranch(branch)) throw bad('Nama cabang tidak valid.');
  const isPrivate = !!meta.private;

  const enc = (p: string) => p.split('/').map(encodeURIComponent).join('/');
  const tr = await gh(`/repos/${owner}/${name}/git/trees/${enc(branch)}?recursive=1`, token);
  if (tr.status === 404) throw bad(`Cabang "${branch}" tidak ditemukan, atau token belum berizin Contents: Read-only.`);
  if (tr.status === 409) throw bad('Repositori ini kosong.');
  if (tr.status !== 200) throw bad(`GitHub menjawab ${tr.status} saat membaca daftar berkas.`);
  const tree = await tr.json(), paths: string[] = (Array.isArray(tree.tree) ? tree.tree : []).filter((t: any) => t?.type === 'blob' && typeof t.path === 'string').map((t: any) => t.path as string).slice(0, 6000);

  const files: Record<string, string> = {};
  await Promise.all(KEY_FILES.filter((f) => paths.includes(f)).map(async (f) => {
    const r = await gh(`/repos/${owner}/${name}/contents/${enc(f)}?ref=${encodeURIComponent(branch)}`, token, 'application/vnd.github.raw+json');
    if (r.status === 200) files[f] = (await r.text()).slice(0, 200_000);
  }));

  if (isPrivate && given && given !== stored) await saveToken({ owner, repo: name }, given);
  const det = detect(paths, files); if (tree.truncated) det.facts.push('Daftar berkas GitHub terpotong (repositori besar); sebagian berkas mungkin tidak terbaca.');
  const def = defaults(det, name), ctx = { full, branch, dir: def.dir, port: def.port, domain: '', isPrivate, method: det.method };
  const plans = Object.fromEntries(det.methods.map((m) => [m, items(det, { ...ctx, method: m })]));   // satu daftar per cara menjalankan, supaya pilihan di layar tidak menampilkan daftar yang salah
  return { state: 'ready', repo: { owner, name, full, isPrivate, branch }, detection: det, plans, defaults: def, tokenSaved: isPrivate && (!!stored || !!given) };
}

// ---------- membuat run
export interface RunInput { url: string; serverId: number; branch?: string; method?: Method; skip?: string[]; scope?: 'all' | 'ready'; dir?: string; port?: number | null; domain?: string; maxTurns?: number; tokenBudget?: number }
const DIR = /^\/(?:opt|srv|var\/www|home\/[a-z_][a-z0-9_-]{0,31})\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/, DOMAIN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export async function createRun(b: RunInput) {
  if (!(await Servers.get(b.serverId))) throw bad('Server tidak ada');
  const a = await analyze(b.url, { branch: b.branch });
  if (a.state !== 'ready') throw bad('Repositori privat: periksa dulu dengan token baca-saja.');
  const det = a.detection, method = b.method ?? det.method;
  if (!det.methods.includes(method)) throw bad('Cara menjalankan itu tidak tersedia untuk repositori ini.');
  const dir = (b.dir ?? '').trim() || a.defaults.dir, domain = (b.domain ?? '').trim().toLowerCase(), port = b.port ?? a.defaults.port;
  if (!DIR.test(dir) || dir.split('/').includes('..')) throw bad('Folder tujuan harus di bawah /opt, /srv, /var/www, atau /home/<pengguna>, tanpa "..".');
  if (domain && !DOMAIN.test(domain)) throw bad('Domain tidak valid.');
  if (port != null && (!Number.isInteger(port) || port < 1024 || port > 65535)) throw bad('Port aplikasi harus 1024 sampai 65535.');
  const ctx = { full: a.repo.full, branch: a.repo.branch, dir, port, domain, isPrivate: a.repo.isPrivate, method }, all = items(det, ctx);
  const skip = new Set(b.skip ?? []); for (const id of skip) { const it = all.find((i) => i.id === id); if (!it) throw bad(`Kebutuhan "${id}" tidak ada.`); if (!it.optional) throw bad(`"${it.title}" wajib dan tidak bisa dilewati.`); }
  const steps = all.filter((i) => !skip.has(i.id) && !(b.scope === 'ready' && (i.id === 'nginx' || i.id === 'tls')) && !(i.id === 'tls' && !domain));
  return Store.newRun({ name: `Setup ${a.repo.name}`, serverId: b.serverId, goal: goal(det, ctx, steps), steps: steps.map((s) => ({ title: s.title, detail: s.detail })), repo: a.repo.full, maxTurns: b.maxTurns ?? 40, tokenBudget: b.tokenBudget ?? 300_000 });
}

// ---------- token ke server
/** Token hanya dititipkan untuk perintah git yang persis memakai bentuk baku yang terbatas pada URL repo run ini (git sendiri hanya mengirim header ke URL itu).
 *  Bentuk lain yang menyebut AIOPS_GIT_AUTH tidak diberi nilai, dan penelusuran git (GIT_TRACE, GIT_CURL_VERBOSE) yang bisa menampilkannya ditolak. */
export async function authPrefix(runRepo: string, command: string): Promise<{ prefix: string; secrets: string[] }> {
  const none = { prefix: '', secrets: [] as string[] };
  if (!runRepo || !command.includes('AIOPS_GIT_AUTH')) return none;
  const [owner, repo] = runRepo.split('/'); if (!owner || !repo) return none;
  const scoped = `-c "http.https://github.com/${runRepo}.git.extraHeader=Authorization: Basic $AIOPS_GIT_AUTH"`;
  if (!command.includes(scoped) || command.split(scoped).join('').includes('AIOPS_GIT_AUTH') || /GIT_(TRACE|CURL)/i.test(command)) return none;
  const token = await savedToken({ owner, repo }); if (!token) return none;
  const basic = Buffer.from(`x-access-token:${token}`).toString('base64');
  return { prefix: `export AIOPS_GIT_AUTH='${basic}'; `, secrets: [token, basic] };
}
/** Samarkan nilai rahasia bila muncul di keluaran. */
export function scrub(text: string, secrets: string[]): string { return secrets.reduce((t, s) => (s.length >= 8 ? t.split(s).join('***') : t), text); }
