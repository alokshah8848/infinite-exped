// Puts the finished site on a temporary public link from this computer, for showing it to someone.
// Uses the same local database as `npm run dev`, so stop that first. Ctrl+C ends the link.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), server = path.join(root, 'server'), PORT = '5050';
if (await fetch(`http://localhost:${PORT}/api/health`).then(() => true, () => false)) { console.error('The site is already running. Stop `npm run dev` first.'); process.exit(1); }
if (!fs.existsSync(path.join(root, 'client/dist/index.html'))) { console.error('Run `npm run build` first.'); process.exit(1); }

const { MongoMemoryServer } = await import(pathToFileURL(createRequire(path.join(server, 'package.json')).resolve('mongodb-memory-server')));
const dbPath = path.join(server, '.data'); fs.mkdirSync(dbPath, { recursive: true });
const db = await MongoMemoryServer.create({ binary: { downloadDir: path.join(os.homedir(), '.cache', 'mongodb-binaries') }, instance: { dbPath, storageEngine: 'wiredTiger', dbName: 'infinite-exped' } });

const kids = []; let ending = false;
async function end(code = 0) { if (ending) return; ending = true; kids.forEach((k) => k.kill()); await db.stop({ doCleanup: false }); process.exit(code); }
process.on('SIGINT', () => end()); process.on('SIGTERM', () => end());
const run = (cmd, args, opts) => { const k = spawn(cmd, args, opts); k.on('error', (e) => { console.error(`${cmd} could not start: ${e.message}`); end(1); }); k.on('exit', () => end(1)); kids.push(k); return k; };

// Production mode, reachable only through the link, and hidden from search engines
// If the site process stops, it is started again, so an update does not change the public link.
let starts = [];
function site() {
  starts = [...starts.filter((t) => Date.now() - t < 60000), Date.now()]; if (starts.length > 4) { console.error('The site keeps stopping.'); return end(1); }
  const k = spawn(process.execPath, ['src/index.js', '--production'], { cwd: server, stdio: 'inherit', env: { ...process.env, PORT, HOST: '127.0.0.1', MONGODB_URI: db.getUri('infinite-exped'), TRUST_PROXY: '1', HIDE_FROM_SEARCH: '1' } });
  kids[0] = k; k.on('exit', () => !ending && setTimeout(site, 500));
}
site();
for (let i = 0; i < 120 && !ending; i++) { if (await fetch(`http://127.0.0.1:${PORT}/api/health`).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 250)); }

const tunnel = run('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${PORT}`], { stdio: ['ignore', 'ignore', 'pipe'] });
let shown = false, log = '';
tunnel.stderr.on('data', (d) => { log = (log + d).slice(-20000); const m = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/); if (m && !shown) { shown = true; console.log(`\nPublic link: ${m[0]}\nIt works while this window is open and the computer is awake.\n`); } if (/ ERR /.test(d)) console.error(String(d).trim()); });
