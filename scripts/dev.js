// Runs the API, waits until it answers, then runs the website. Ctrl+C stops both.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const dir = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const kids = [];
const stop = () => kids.forEach((k) => k.kill());
function run(args, cwd) {
  const k = spawn(process.execPath, args, { cwd: dir(cwd), stdio: 'inherit', env: { ...process.env, PORT: process.env.API_PORT || '5050' } });
  k.on('exit', (code) => { stop(); process.exitCode ??= code ?? 0; });
  kids.push(k);
}
process.on('SIGINT', stop); process.on('SIGTERM', stop);
run(['src/index.js'], 'server');
const api = `http://localhost:${process.env.API_PORT || 5050}/api/health`;
for (let i = 0; i < 240 && process.exitCode === undefined; i++) {
  if (await fetch(api).then((r) => r.ok, () => false)) break;
  await new Promise((r) => setTimeout(r, 500));
}
if (process.exitCode === undefined) run(['node_modules/vite/bin/vite.js'], 'client');
