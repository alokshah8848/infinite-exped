// The everyday admin tools: prices, copies, enquiry notes and changing the password
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

const PW = 'test-only-password', NEXT = 'another-test-password';
let base, server, db, cookie, M;
const call = (path, { method = 'GET', body, as = cookie } = {}) => fetch(base + path, { method, body: body && JSON.stringify(body), headers: { ...(body && { 'content-type': 'application/json' }), ...(as && { cookie: as }) } });
const signIn = async (password) => { const r = await call('/auth/login', { method: 'POST', as: '', body: { email: 'admin@test.test', password } }); return r.ok ? r.headers.get('set-cookie').split(';')[0] : null; };

before(async () => {
  Object.assign(process.env, { JWT_SECRET: 'test-secret', ADMIN_EMAIL: 'admin@test.test', ADMIN_PASSWORD: PW });
  db = await MongoMemoryServer.create(); await mongoose.connect(db.getUri('test'));
  M = await import('../src/models.js'); await M.Trip.init();
  await (await import('../src/auth.js')).ensureAdmin();
  server = (await import('../src/app.js')).createApp().listen(0); base = `http://127.0.0.1:${server.address().port}/api`; cookie = await signIn(PW);
});
after(async () => { server.close(); server.closeAllConnections(); await mongoose.disconnect(); await db.stop(); });

test('visitors cannot use the new tools', async () => {
  const id = 'a'.repeat(24);
  for (const [p, method] of [[`/admin/trips/${id}/price`, 'PATCH'], [`/admin/trips/${id}/copy`, 'POST'], [`/admin/enquiries/${id}`, 'PATCH'], ['/auth/password', 'POST']]) assert.equal((await call(p, { method, as: '', body: {} })).status, 401, p);
});
test('a price can be set, confirmed and cleared without touching the rest', async () => {
  const t = await M.Trip.create({ title: 'Priced', slug: 'priced', category: 'trek', summary: 'Keep me', price: 100, published: true }), url = `/admin/trips/${t.id}/price`;
  let r = await (await call(url, { method: 'PATCH', body: { price: 1250, priceConfirmed: true, title: 'Hacked' } })).json(); assert.equal(r.price, 1250); assert.equal(r.priceConfirmed, true); assert.equal(r.title, 'Priced'); assert.equal(r.summary, 'Keep me');
  for (const price of [-5, 'abc', { $gt: 0 }, 9e9]) assert.equal((await call(url, { method: 'PATCH', body: { price } })).status, 400);
  r = await (await call(url, { method: 'PATCH', body: { price: null, priceConfirmed: true } })).json(); assert.equal(r.price, undefined); assert.equal(r.priceConfirmed, false, 'no price means nothing to confirm');
});
test('a copy is a hidden draft with its own address', async () => {
  const t = await M.Trip.create({ title: 'Original', slug: 'original', category: 'trek', published: true, featured: true, price: 10, priceConfirmed: true, itinerary: [{ title: 'Walk', schedule: [{ time: '08:00', text: 'Go' }] }] });
  const c = await (await call(`/admin/trips/${t.id}/copy`, { method: 'POST' })).json();
  assert.notEqual(c._id, t.id); assert.equal(c.title, 'Original (copy)'); assert.equal(c.published, false); assert.equal(c.priceConfirmed, false); assert.equal(c.itinerary[0].schedule[0].text, 'Go'); assert.equal((await call(`/trips/${c.slug}`)).status, 404);
  assert.equal((await call(`/admin/trips/${'b'.repeat(24)}/copy`, { method: 'POST' })).status, 404);
});
test('enquiry notes and status are saved separately and stay private', async () => {
  const e = await M.Enquiry.create({ name: 'Guest', email: 'g@example.com' }), url = `/admin/enquiries/${e.id}`;
  assert.equal((await (await call(url, { method: 'PATCH', body: { note: 'Call on Monday' } })).json()).status, 'new');
  const r = await (await call(url, { method: 'PATCH', body: { status: 'replied' } })).json(); assert.equal(r.note, 'Call on Monday'); assert.equal(r.status, 'replied');
  for (const body of [{}, { status: 'x' }, { note: { $ne: 1 } }, { note: 'x'.repeat(2001) }]) assert.equal((await call(url, { method: 'PATCH', body })).status, 400);
  assert.doesNotMatch(await (await call('/admin/audit')).text(), /Call on Monday/);
});
test('a short username works, in any letter case, but only with the right password', async () => {
  const a = await M.Admin.findOne(), old = a.email; a.email = 'shortname'; await a.save();
  const go = (email, password) => call('/auth/login', { method: 'POST', as: '', body: { email, password } }).then((r) => r.status);
  assert.equal(await go(' ShortName ', PW), 200); assert.equal(await go('shortname', 'shortname'), 401); assert.equal(await go(old, PW), 401);
  a.email = old; await a.save();
});
test('changing the password needs the current one and signs out other devices', async () => {
  const other = await signIn(PW), change = (current, next) => call('/auth/password', { method: 'POST', body: { current, next } });
  assert.equal((await change('wrong', NEXT)).status, 400); assert.equal((await change(PW, 'short')).status, 400); assert.equal((await change(PW, PW)).status, 400); assert.equal((await change({ $ne: null }, NEXT)).status, 400);
  assert.ok(await signIn(PW), 'the password must not have changed yet');
  assert.equal((await change(PW, NEXT)).status, 200);
  assert.equal((await call('/auth/me')).status, 200, 'this device stays signed in'); assert.equal((await call('/auth/me', { as: other })).status, 401, 'other devices are signed out');
  assert.equal(await signIn(PW), null); assert.ok(await signIn(NEXT));
  assert.doesNotMatch(await (await call('/admin/audit')).text(), /test-only-password|another-test-password/);
});
