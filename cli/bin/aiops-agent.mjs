#!/usr/bin/env node
// Peluncur "npx aiops-agent": menyiapkan folder data, menyalakan Postgres tertanam, lalu menjalankan server dan membuka halamannya.
// Semua konfigurasi server dibaca dari lingkungan (lihat server/src/config.ts); di sini kita hanya mengisinya.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const argv = process.argv.slice(2);

const HELP = `aiops-agent ${pkg.version}  Monitor, set up and maintain servers with AI

Usage
  npx aiops-agent [options]            Start the app (default)
  npx aiops-agent reset-password [user] Reset a user's password to the default (must be changed on next login)

Options
  --port <n>       Web port (default 4317, env PORT)
  --host <addr>    Listen address (default 127.0.0.1; use 0.0.0.0 to reach it from other machines)
  --allow <host>   Extra Host header allowed when exposed on a network (repeatable)
  --data <dir>     Data folder (default ~/.aiops-agent, env AIOPS_HOME)
  --no-open        Do not open the browser
  -v, --version    Print the version
  -h, --help       Show this help

Data (database, encryption key, uploads) lives in the data folder, so restarting keeps everything.
Back up that folder, especially config.json: without its key the stored secrets cannot be decrypted.`;

function opt(name, def) {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
}
function opts(name) { const out = []; argv.forEach((a, i) => { if (a === name && argv[i + 1]) out.push(argv[i + 1]); }); return out; }
const flag = (n) => argv.includes(n);

if (flag('-h') || flag('--help')) { console.log(HELP); process.exit(0); }
if (flag('-v') || flag('--version')) { console.log(pkg.version); process.exit(0); }
if (Number(process.versions.node.split('.')[0]) < 22) { console.error(`Node 22 or newer is required (you have ${process.versions.node}).`); process.exit(1); }
if (typeof process.getuid === 'function' && process.getuid() === 0) { console.error('Do not run as root: the embedded PostgreSQL refuses to start as root. Use a normal user.'); process.exit(1); }

const HOME = resolve(opt('--data', process.env.AIOPS_HOME || join(homedir(), '.aiops-agent')));
const PORT = Number(opt('--port', process.env.PORT || 4317));
const HOST = opt('--host', process.env.HOST || '127.0.0.1');
const PG_DIR = join(HOME, 'postgres'), DATA_DIR = join(HOME, 'data'), CONFIG = join(HOME, 'config.json');
mkdirSync(DATA_DIR, { recursive: true });

// ---------- rahasia: dibuat sekali, disimpan di config.json (hanya pemilik yang bisa membaca)
let config; let firstRun = false;
if (existsSync(CONFIG)) config = JSON.parse(readFileSync(CONFIG, 'utf8'));
else {
  firstRun = true;
  config = { masterKey: randomBytes(32).toString('hex'), dbPassword: randomBytes(18).toString('hex'), created: new Date().toISOString() };
  writeFileSync(CONFIG, JSON.stringify(config, null, 2), { mode: 0o600 });
  try { chmodSync(CONFIG, 0o600); } catch { /* Windows: warisan hak folder pengguna */ }
}

const freePort = (start) => new Promise((ok, fail) => {
  const tryPort = (p) => { if (p > start + 50) return fail(new Error('no free database port')); const s = createServer(); s.once('error', () => tryPort(p + 1)); s.listen(p, '127.0.0.1', () => s.close(() => ok(p))); };
  tryPort(start);
});

function runningCluster() {
  try {
    const [pid, , , port] = readFileSync(join(PG_DIR, 'postmaster.pid'), 'utf8').split(/\r?\n/);
    process.kill(Number(pid), 0);   // melempar bila prosesnya sudah tidak ada
    return Number(port) || null;
  } catch { return null; }
}

async function startPostgres() {
  let EmbeddedPostgres;
  try { ({ default: EmbeddedPostgres } = await import('embedded-postgres')); }
  catch (e) { console.error('Could not load the embedded PostgreSQL for this platform:', e.message, '\nTry: npm install -g aiops-agent, or use the Docker setup from the repository.'); process.exit(1); }
  const alive = runningCluster();   // sesi sebelumnya ditutup paksa dan Postgres-nya masih hidup: pakai ulang, jangan mulai kedua
  if (alive) return { pg: { stop: async () => {} }, url: `postgres://aiops:${config.dbPassword}@127.0.0.1:${alive}/aiops` };
  const pgPort = await freePort(54329);
  const pg = new EmbeddedPostgres({
    databaseDir: PG_DIR, user: 'aiops', password: config.dbPassword, port: pgPort, persistent: true, authMethod: 'scram-sha-256',
    initdbFlags: ['--encoding=UTF8', '--locale=C'], postgresFlags: ['-c', 'listen_addresses=127.0.0.1', '-c', 'max_connections=60', '-c', 'shared_buffers=64MB'],
    autoRehydrateSymlinks: true, onLog: () => {}, onError: (m) => { if (process.env.AIOPS_DEBUG) console.error('[postgres]', String(m).trim()); }
  });
  if (!existsSync(join(PG_DIR, 'PG_VERSION'))) { console.log('First run: preparing the database (this takes a few seconds)...'); await pg.initialise(); }
  await pg.start();
  try { await pg.createDatabase('aiops'); } catch (e) { if (!/already exists/i.test(String(e?.message ?? e))) throw e; }
  return { pg, url: `postgres://aiops:${config.dbPassword}@127.0.0.1:${pgPort}/aiops` };
}

const adminPassword = firstRun ? randomBytes(12).toString('base64url') : undefined;   // hanya dipakai bila belum ada admin; ditampilkan sekali
function serverEnv(url) {
  const allowed = new Set(['localhost', '127.0.0.1', ...opts('--allow')]);
  if (HOST !== '0.0.0.0' && HOST !== '127.0.0.1' && HOST !== '::') allowed.add(HOST);
  return {
    ...process.env, NODE_ENV: 'production', HOST, PORT: String(PORT), DATABASE_URL: url, MASTER_KEY: config.masterKey,
    ...(adminPassword ? { ADMIN_PASSWORD: adminPassword } : {}),
    DATA_DIR, AGENT_BIN_DIR: join(ROOT, 'agent-bin'), PUBLIC_DIR: join(ROOT, 'public'), COOKIE_SECURE: 'false',
    ALLOWED_HOSTS: [...allowed].join(','), LOG_LEVEL: process.env.LOG_LEVEL || (process.env.AIOPS_DEBUG ? 'info' : 'warn'), PUBLIC_URL: process.env.PUBLIC_URL || `http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`
  };
}

function openBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch { /* tanpa peramban: URL sudah dicetak */ }
}

async function waitReady(url, child) {
  for (let i = 0; i < 120; i++) {
    if (child.exitCode !== null) return false;
    try { if ((await fetch(url + '/readyz')).ok) return true; } catch { /* belum siap */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function main() {
  const { pg, url } = await startPostgres();
  const env = serverEnv(url);
  let stopping = false;
  const stopPg = async () => { try { await pg.stop(); } catch { /* sudah berhenti */ } };

  if (argv[0] === 'reset-password') {
    const code = await new Promise((done) => spawn(process.execPath, [join(ROOT, 'dist', 'admin-cli.js'), 'reset-password', ...argv.slice(1, 2)], { env, stdio: 'inherit' }).on('exit', done));
    await stopPg(); process.exit(code ?? 1);
  }

  const child = spawn(process.execPath, [join(ROOT, 'dist', 'main.js')], { env, stdio: ['ignore', 'inherit', 'inherit'] });
  const shutdown = async () => { if (stopping) return; stopping = true; console.log('\nShutting down...'); child.kill('SIGTERM'); setTimeout(() => child.kill('SIGKILL'), 15_000).unref(); };
  process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown); process.on('SIGHUP', shutdown);   // SIGHUP: jendela terminal ditutup if (process.platform === 'win32') process.on('SIGBREAK', shutdown);
  child.on('exit', async (code) => { await stopPg(); process.exit(stopping ? 0 : code ?? 1); });

  const local = `http://${HOST === '0.0.0.0' || HOST === '::' ? 'localhost' : HOST}:${PORT}`;
  if (!(await waitReady(local, child))) { console.error(`The server did not become ready. Is port ${PORT} already in use? Try --port <n>, or run with AIOPS_DEBUG=1 for details.`); await shutdown(); return; }
  console.log(`\n  AI Ops Agent ${pkg.version} is running at ${local}\n  Data folder: ${HOME}`);
  if (adminPassword) console.log(`\n  First sign-in:  user  admin\n                  password  ${adminPassword}\n  (shown once; change it in Settings. Lost it? Run: npx aiops-agent reset-password)`);
  console.log('\n  Press Ctrl+C to stop.\n');
  if (!flag('--no-open')) openBrowser(local);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
