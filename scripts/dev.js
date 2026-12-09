import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const apiProc = spawn(process.execPath, ['server/index.js'], {
  cwd: rootDir,
  env: { ...process.env, PORT: '5186' },
  stdio: 'inherit',
});

const viteBin = path.resolve(rootDir, 'node_modules/vite/bin/vite.js');
const viteProc = spawn(process.execPath, [viteBin], {
  cwd: rootDir,
  stdio: 'inherit',
});

function shutdown() {
  apiProc.kill();
  viteProc.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
