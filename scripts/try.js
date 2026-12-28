// Runs the site with an empty temporary database, so changes can be tried without touching the real one: node scripts/try.js
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const { MongoMemoryServer } = createRequire(new URL('../server/package.json', import.meta.url))('mongodb-memory-server');
const db = await MongoMemoryServer.create(), env = { ...process.env, MONGODB_URI: db.getUri('try'), PORT: '5060', API_URL: 'http://localhost:5060', SMTP_USER: '', SMTP_PASS: '', ADMIN_EMAIL: 'try@example.com', ADMIN_PASSWORD: 'try-only-password' }; // a made-up login that only exists in the temporary database
const run = (args, cwd) => spawn(process.execPath, args, { cwd: root + cwd, env, stdio: 'inherit' });
const all = [run(['src/index.js'], 'server'), run(['node_modules/vite/bin/vite.js'], 'client')];
const stop = async () => { all.forEach((p) => p.kill()); await db.stop(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
