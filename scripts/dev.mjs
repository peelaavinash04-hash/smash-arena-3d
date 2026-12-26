import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const relay = spawn(process.execPath, ['server/dev-relay.mjs'], {
  stdio: 'inherit',
});

const vite = spawn(npmCmd, ['run', 'dev:web'], {
  stdio: 'inherit',
  shell: isWin,
});

function shutdown() {
  try {
    relay.kill();
  } catch {}
  try {
    vite.kill();
  } catch {}
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
relay.on('exit', (code) => {
  if (code && code !== 0) shutdown();
});
vite.on('exit', (code) => {
  shutdown();
  process.exit(code ?? 0);
});
