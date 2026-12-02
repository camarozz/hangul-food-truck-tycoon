// Build the browser (WASM) version of kbite-core into src/wasm-pkg.
//   node scripts/ensure-wasm.mjs            -> build (dev profile) only if missing
//   node scripts/ensure-wasm.mjs --force    -> always rebuild (dev profile)
//   node scripts/ensure-wasm.mjs --release  -> always rebuild (release profile)
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { homedir } from 'node:os';

const force = process.argv.includes('--force');
const release = process.argv.includes('--release');
const out = 'src/wasm-pkg/kbite_core.js';

if (!force && !release && existsSync(out)) {
  process.exit(0);
}

const cargoBin = join(homedir(), '.cargo', 'bin');
const env = { ...process.env };
if (existsSync(cargoBin) && !String(env.PATH || '').includes(cargoBin)) {
  const sep = process.platform === 'win32' ? ';' : ':';
  env.PATH = `${cargoBin}${sep}${env.PATH || ''}`;
}

const args = [
  'build', 'kbite-core',
  '--target', 'web',
  '--out-dir', '../src/wasm-pkg',
  '--out-name', 'kbite_core',
  '--no-pack',
  release ? '--release' : '--dev',
  '--', '--features', 'wasm',
];
console.log(`[wasm] wasm-pack ${args.join(' ')}`);
const r = spawnSync('wasm-pack', args, { stdio: 'inherit', shell: process.platform === 'win32', env });
process.exit(r.status ?? 1);
