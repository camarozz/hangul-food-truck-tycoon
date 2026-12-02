// Re-run `cargo test -p kbite-core` whenever the core or the game data changes.
import { watch } from 'node:fs';
import { spawn } from 'node:child_process';

const targets = ['kbite-core/src', 'public/data'];
let timer = null;
let running = null;
let queued = false;

function run() {
  if (running) {
    queued = true;
    return;
  }
  console.clear();
  console.log(`[core:watch] cargo test -p kbite-core  (${new Date().toLocaleTimeString()})`);
  running = spawn('cargo', ['test', '-p', 'kbite-core', '--quiet'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  running.on('exit', (code) => {
    console.log(code === 0 ? '\n[core:watch] ✔ tests passed — watching…' : `\n[core:watch] ✘ exit ${code} — watching…`);
    running = null;
    if (queued) {
      queued = false;
      run();
    }
  });
}

for (const dir of targets) {
  watch(dir, { recursive: true }, (_event, file) => {
    if (!file || /\.(rs|json|toml)$/.test(file)) {
      clearTimeout(timer);
      timer = setTimeout(run, 300);
    }
  });
}
run();
