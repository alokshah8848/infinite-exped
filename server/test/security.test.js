// Attacks the API the way an outsider would. Runs on a throwaway database.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

const PW = 'test-only-password', SECRET = 'test-secret', here = path.dirname(fileURLToPath(import.meta.url));
let origin, base, server, db, cookie, M;
const call = (p, { method = 'GET', body, auth, headers } = {}) => fetch(base + p, { method, redirect: 'manual', body: body instanceof FormData ? body : body && JSON.stringify(body), headers: { ...(body && !(body instanceof FormData) && { 'content-type': 'application/json' }), ...(auth && { cookie }), ...headers } });
// fetch() tidies paths up, so send these exactly as written
const raw = (p) => new Promise((ok, no) => http.get({ host: '127.0.0.1', port: server.address().port, path: p }, (r) => { let t = ''; r.on('data', (d) => { t += d; }); r.on('end', () => ok({ status: r.statusCode, to: r.headers.location, text: t })); }).on('error', no));
const signIn = async () => { const r = await call('/auth/login', { method: 'POST', body: { email: 'admin@test.test', password: PW } }); assert.equal(r.status, 200); return r.headers.get('set-cookie').split(';')[0]; };
const trip = { title: 'Safe trek', category: 'trek' };

before(async () => {
  Object.assign(process.env, { JWT_SECRET: SECRET, ADMIN_EMAIL: 'admin@test.test', ADMIN_PASSWORD: PW });
  db = await MongoMemoryServer.create(); await mongoose.connect(db.getUri('test'));
  M = await import('../src/models.js'); await M.Trip.init();
  await (await import('../src/auth.js')).ensureAdmin();
  server = (await import('../src/app.js')).createApp().listen(0); origin = `http://127.0.0.1:${server.address().port}`; base = `${origin}/api`; cookie = await signIn();
});
after(async () => { server.close(); server.closeAllConnections(); await mongoose.disconnect(); await db.stop(); });

test('database injection: query operators do nothing', async () => {
  await M.Trip.create({ title: 'Hidden', slug: 'hidden', category: 'trek', published: false });
  for (const q of ['?category[$ne]=x', '?published=false', '?published[$ne]=true', '?$where=1', '?category=trek&category[$gt]=']) assert.ok(!(await (await call(`/trips${q}`)).text()).includes('Hidden'), q);
  for (const s of ['[$ne]', '%7B%22$ne%22:1%7D', "' OR 1=1--", 'hidden']) assert.equal((await call(`/trips/${encodeURIComponent(s)}`)).status, 404, s);
  for (const id of ['[$ne]', '%7B%7D', "1' OR '1'='1"]) assert.equal((await call(`/admin/trips/${encodeURIComponent(id)}`, { auth: true })).status, 404, id);
});
test('drafts, enquiries and passwords stay private', async () => {
  assert.equal((await call('/trips/hidden')).status, 404); assert.equal((await call('/admin/enquiries')).status, 401);
  for (const p of ['/trips', '/settings', '/health']) assert.doesNotMatch(await (await call(p)).text(), /passwordHash|\$2[aby]\$/);
});
test('mass assignment: extra fields are dropped', async () => {
  await call('/enquiries', { method: 'POST', body: { name: 'Mass Test', email: 'm@example.com', status: 'closed', createdAt: '2001-01-01', role: 'admin', _id: '0'.repeat(24) } });
  const e = await M.Enquiry.findOne({ name: 'Mass Test' }).lean(); assert.equal(e.status, 'new'); assert.equal(e.role, undefined); assert.ok(e.createdAt.getFullYear() > 2020); assert.notEqual(String(e._id), '0'.repeat(24));
  const t = await (await call('/admin/trips', { method: 'POST', auth: true, body: { ...trip, _id: '1'.repeat(24), isAdmin: true, __proto__: { x: 1 } } })).json(); assert.notEqual(t._id, '1'.repeat(24)); assert.equal(t.isAdmin, undefined);
  await call('/admin/settings', { method: 'PUT', auth: true, body: { phone: '1', key: 'other' } }); assert.equal((await M.Settings.findOne({ phone: '1' }).lean()).key, 'site');
});
test('forged and expired sign-ins are refused', async () => {
  const id = String((await M.Admin.findOne())._id), enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const bad = [jwt.sign({ sub: id }, 'wrong-secret'), jwt.sign({ sub: id }, SECRET, { expiresIn: -10 }), `${enc({ alg: 'none' })}.${enc({ sub: id })}.`, jwt.sign({ sub: id }, SECRET, { algorithm: 'HS512' }), jwt.sign({ sub: id, email: 'admin@test.test' }, SECRET)];
  for (const [i, t] of bad.entries()) assert.equal((await call('/auth/me', { headers: { cookie: `ie_admin=${t}` } })).status, 401, `token ${i}`);
});
test('signing out ends the session on the server', async () => {
  const c = await signIn(), h = { headers: { cookie: c } }; assert.equal((await call('/auth/me', h)).status, 200);
  await call('/auth/logout', { method: 'POST', ...h }); assert.equal((await call('/auth/me', h)).status, 401, 'a copied cookie still works after sign out');
});
test('a removed admin loses access at once', async () => {
  const a = await M.Admin.findOne().lean(), c = await signIn(); await M.Admin.deleteOne({ _id: a._id });
  try { assert.equal((await call('/auth/me', { headers: { cookie: c } })).status, 401); } finally { await M.Admin.create(a); }
});
test('every change is written to the audit log', async () => {
  cookie = await signIn(); const t = await (await call('/admin/trips', { method: 'POST', auth: true, body: { ...trip, title: 'Logged trek' } })).json();
  await call(`/admin/trips/${t._id}/published`, { method: 'PATCH', auth: true, body: { published: true } }); await call(`/admin/trips/${t._id}`, { method: 'DELETE', auth: true });
  await call('/auth/login', { method: 'POST', body: { email: 'admin@test.test', password: 'secret-typed-wrong' } });
  assert.equal((await call('/admin/audit')).status, 401); const r = await call('/admin/audit', { auth: true }); assert.equal(r.status, 200); const text = await r.text(), log = JSON.parse(text);
  for (const w of ['trip.create', 'trip.publish', 'trip.delete', 'login.failed', 'login.ok']) assert.ok(log.some((x) => x.action === w), w);
  assert.doesNotMatch(text, /secret-typed-wrong|test-only-password/); assert.equal((await call('/admin/audit', { method: 'DELETE', auth: true })).status, 404);
});
test('no open redirects or path escapes', async () => {
  for (const p of ['//evil.example', '//evil.example/%2e%2e', '/%5cevil.example', '/\\evil.example', '/assets//evil.example/..', '/?next=https://evil.example', '/admin?redirect=//evil.example']) { const r = await raw(p); assert.ok(!r.to || !/^(https?:)?[\\/]{2}/.test(r.to), `${p} -> ${r.to}`); }
  for (const p of ['/uploads/../.env', '/uploads/..%2f.env', '/uploads/%2e%2e/.env', '/uploads/..%5c.env', '/.env', '/../server/.env']) assert.doesNotMatch((await raw(p)).text, /JWT_SECRET|ADMIN_PASSWORD/, p);
});
test('security headers are strict', async () => {
  const h = (await call('/trips')).headers, csp = h.get('content-security-policy'); assert.match(csp, /script-src 'self'(;|$)/); assert.match(csp, /object-src 'none'/); assert.match(csp, /frame-ancestors 'none'/); assert.match(csp, /base-uri 'self'/); assert.match(csp, /connect-src 'self' blob:(;|$)/);
  assert.equal(h.get('x-frame-options'), 'DENY'); assert.equal(h.get('x-content-type-options'), 'nosniff'); assert.equal(h.get('x-powered-by'), null); assert.equal(h.get('access-control-allow-origin'), null);
  assert.match((await call('/admin/enquiries', { auth: true })).headers.get('cache-control') ?? '', /no-store/);
});
test('bad requests give a short error, never code details', async () => {
  const f = new FormData(); f.append('wrong', new Blob(['x']), 'x.png');
  for (const r of [await fetch(`${base}/trips/%E0%A4%A`), await call('/admin/uploads', { method: 'POST', auth: true, body: f }), await fetch(`${base}/enquiries`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' }), await call('/enquiries', { method: 'POST', body: { name: 'a'.repeat(200000) } })]) { assert.ok(r.status >= 400 && r.status < 500, `${r.url} ${r.status}`); assert.doesNotMatch(await r.text(), /node_modules|at .*\.js|Error:/); }
});
test('uploads get a new safe name and are never listed', async () => {
  const f = new FormData(); f.append('image', new Blob([Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')], { type: 'text/html' }), '../../evil.html;rm -rf.html');
  const { url } = await (await call('/admin/uploads', { method: 'POST', auth: true, body: f })).json(); assert.match(url, /^\/uploads\/[0-9a-f-]{36}\.png$/);
  try { const r = await fetch(origin + url); assert.match(r.headers.get('content-type'), /^image\/png/); assert.ok(!(await raw('/uploads/')).text.includes(path.basename(url))); } finally { fs.unlinkSync(path.join(here, '..', url)); }
});
test('the live site refuses to start with weak or missing secrets', () => {
  const start = (env, args = []) => spawnSync(process.execPath, ['-e', "import('./src/config.js').then((m) => console.log('production', m.config.production), (e) => { console.error(e.message); process.exit(3); })", ...args], { cwd: path.join(here, '..'), encoding: 'utf8', env: { ...process.env, NODE_ENV: 'production', MONGODB_URI: 'mongodb://x/y', JWT_SECRET: 'k'.repeat(48), ADMIN_PASSWORD: 'a-long-admin-password', ...env } });
  assert.equal(start({}).status, 0); for (const env of [{ JWT_SECRET: 'use-a-long-random-string' }, { JWT_SECRET: 'short' }, { ADMIN_PASSWORD: 'use-a-long-random-password' }, { ADMIN_PASSWORD: 'admin' }]) assert.equal(start(env).status, 3, JSON.stringify(env));
  assert.match(JSON.parse(fs.readFileSync(path.join(here, '../package.json'))).scripts.start, /--production/); assert.match(start({ NODE_ENV: '' }, ['--', '--production']).stdout, /production true/);
});
test('an enquiry is emailed to the office, and a mail failure never loses it', async () => {
  const { sendWaiting, useTransport } = await import('../src/mail.js'), { config } = await import('../src/config.js'), sent = [];
  Object.assign(config.mail, { user: 'site@test.test', pass: 'x', to: 'office@test.test', cc: 'boss@test.test' }); await M.Enquiry.deleteMany({});
  useTransport({ sendMail: async () => { throw new Error('mail server down'); } });
  const r = await call('/enquiries', { method: 'POST', body: { name: 'Eve\r\nBcc: spam@evil.example', email: 'eve@example.com', phone: '123', tripTitle: 'Everest\nX', message: '<b>Hi</b>', mail: 'sent' } }); assert.equal(r.status, 201);
  await new Promise((k) => setTimeout(k, 200)); assert.equal((await M.Enquiry.findOne()).mail, 'waiting');
  useTransport({ sendMail: async (m) => { sent.push(m); } }); await Promise.all([sendWaiting(), sendWaiting()]); await new Promise((k) => setTimeout(k, 200)); await sendWaiting();
  assert.equal(sent.length, 1, 'sent exactly once'); const m = sent[0]; assert.equal(m.to, 'office@test.test'); assert.equal(m.cc, 'boss@test.test'); assert.equal(m.replyTo.address, 'eve@example.com');
  assert.doesNotMatch(m.subject + m.replyTo.name, /[\r\n]/); assert.equal(m.html, undefined); assert.match(m.text, /Phone: 123/); assert.equal((await M.Enquiry.findOne()).mail, 'sent');
});
test('password guessing is slowed down', async () => {
  let last; for (let i = 0; i < 12; i++) last = await call('/auth/login', { method: 'POST', body: { email: 'x@test.test', password: 'guess' } }); assert.equal(last.status, 429);
});
