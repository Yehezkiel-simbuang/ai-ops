// Menyusun paket npm "aiops-agent" di folder cli/: server (JS hasil build), UI statis, migrasi, dan biner agen Go.
// Pakai: node scripts/build-npm.mjs   (butuh Node, Go; hasilnya cli/dist, cli/public, cli/migrations, cli/agent-bin)
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url))), cli = join(root, 'cli');
const win = process.platform === 'win32';
const run = (cmd, args, cwd, env = {}) => {
  const r = spawnSync(win && cmd === 'npm' ? 'npm.cmd' : cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env }, shell: win && cmd === 'npm' });
  if (r.status !== 0) { console.error(`Gagal: ${cmd} ${args.join(' ')}`); process.exit(1); }
};
const version = JSON.parse(readFileSync(join(cli, 'package.json'), 'utf8')).version;

// dependensi produksi server harus ada di paket npm (versi sama); kalau tidak, `npx` gagal saat dijalankan
const serverDeps = JSON.parse(readFileSync(join(root, 'server', 'package.json'), 'utf8')).dependencies, cliDeps = JSON.parse(readFileSync(join(cli, 'package.json'), 'utf8')).dependencies;
const drift = Object.entries(serverDeps).filter(([k, v]) => cliDeps[k] !== v);
if (drift.length) { console.error('cli/package.json tidak sejalan dengan server/package.json:\n' + drift.map(([k, v]) => `  ${k}: server ${v}, cli ${cliDeps[k] ?? '(tidak ada)'}`).join('\n')); process.exit(1); }

for (const d of ['dist', 'public', 'migrations', 'agent-bin']) rmSync(join(cli, d), { recursive: true, force: true });
console.log('> server');
run('npm', ['run', 'build'], join(root, 'server'));
cpSync(join(root, 'server', 'dist'), join(cli, 'dist'), { recursive: true });
cpSync(join(root, 'server', 'migrations'), join(cli, 'migrations'), { recursive: true });
console.log('> web');
run('npm', ['run', 'build'], join(root, 'web'));
cpSync(join(root, 'web', 'dist'), join(cli, 'public'), { recursive: true });
console.log('> agen Go');
mkdirSync(join(cli, 'agent-bin'), { recursive: true });
const sums = [];
for (const arch of ['amd64', 'arm64']) {
  const out = join(cli, 'agent-bin', `aiops-agent-linux-${arch}`);
  run('go', ['build', '-trimpath', '-ldflags', `-s -w -X main.version=${version}`, '-o', out, '.'], join(root, 'agent'), { CGO_ENABLED: '0', GOOS: 'linux', GOARCH: arch });
  sums.push(`${createHash('sha256').update(readFileSync(out)).digest('hex')}  aiops-agent-linux-${arch}`);
}
writeFileSync(join(cli, 'agent-bin', 'SHA256SUMS'), sums.join('\n') + '\n');
cpSync(join(root, 'LICENSE'), join(cli, 'LICENSE'));
if (!existsSync(join(cli, 'README.md'))) console.warn('! cli/README.md belum ada');
console.log('Selesai. Coba: cd cli && npm pack --dry-run');
