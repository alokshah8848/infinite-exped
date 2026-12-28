import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { trips } from '../src/seed-data.js';

const PW = 'test-only-password';
let base, server, db, cookie, Admin, Trip;
const call = (path, { method = 'GET', body, auth, headers } = {}) => fetch(base + path, { method, body: body instanceof FormData ? body : body && JSON.stringify(body), headers: { ...(body && !(body instanceof FormData) && { 'content-type': 'application/json' }), ...(auth && { cookie }), ...headers } });

before(async () => {
  Object.assign(process.env, { JWT_SECRET: 'test-secret', ADMIN_EMAIL: 'admin@test.test', ADMIN_PASSWORD: PW });
  db = await MongoMemoryServer.create(); await mongoose.connect(db.getUri('test'));
  ({ Admin, Trip } = await import('../src/models.js')); await Trip.init();
  await (await import('../src/auth.js')).ensureAdmin();
  await (await import('../src/seed.js')).seed();
  server = (await import('../src/app.js')).createApp().listen(0); base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { server.close(); server.closeAllConnections(); await mongoose.disconnect(); await db.stop(); });

test('visitors see published trips only', async () => {
  const all = await (await call('/trips')).json();
  assert.equal(all.length, trips.length); assert.equal(all[0].itinerary, undefined);
  await Trip.updateOne({ slug: 'mera-peak-climb' }, { published: false });
  assert.equal((await call('/trips/mera-peak-climb')).status, 404);
  assert.equal((await (await call('/trips?category=expedition')).json()).length, 2);
});
test('admin routes refuse visitors', async () => {
  for (const [p, method] of [['/admin/trips', 'GET'], ['/admin/trips', 'POST'], ['/admin/enquiries', 'GET'], ['/admin/settings', 'PUT'], ['/admin/uploads', 'POST']]) assert.equal((await call(p, { method })).status, 401, p);
  assert.equal((await call('/admin/trips', { headers: { cookie: 'ie_admin=eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.' } })).status, 401);
});
test('sign in rejects bad input and accepts the admin', async () => {
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'admin@test.test', password: 'no' } })).status, 401);
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: { $ne: null }, password: { $ne: null } } })).status, 401);
  const r = await call('/auth/login', { method: 'POST', body: { email: 'admin@test.test', password: PW } });
  assert.equal(r.status, 200); const c = r.headers.get('set-cookie'); assert.match(c, /HttpOnly/); assert.match(c, /SameSite=Strict/); cookie = c.split(';')[0];
});
test('a trip can be added, edited, published and deleted', async () => {
  const body = { title: 'Test Lakes trek', category: 'trek', price: 1400, published: false, itinerary: [{ title: 'Walk', altitude: 2610, scene: 'bus' }, { title: 'Up', altitude: 3440, span: 2, distance: 12.5, tip: 'Slow', schedule: [{ time: '08:00', text: 'Leave' }, { time: '', text: '' }] }],
    packing: [{ group: 'Must carry', items: ['Water', ''] }, { group: 'Empty', items: [] }], faqs: [{ q: 'Hard?', a: 'Yes' }], safety: ['Go slow'], routeNote: 'Road closed' };
  const t = await (await call('/admin/trips', { method: 'POST', body, auth: true })).json();
  assert.equal(t.slug, 'test-lakes-trek'); assert.equal((await call('/trips/test-lakes-trek')).status, 404);
  const twin = await (await call('/admin/trips', { method: 'POST', body, auth: true })).json(); assert.equal(twin.slug, 'test-lakes-trek-2');
  const r = await call(`/admin/trips/${t._id}`, { method: 'PUT', auth: true, body: { ...body, price: null, published: true } }); assert.equal(r.status, 200);
  const pub = await (await call('/trips/test-lakes-trek')).json(); assert.equal(pub.price, undefined); assert.equal(pub.itinerary[1].span, 2); assert.equal(pub.itinerary[0].scene, 'bus');
  assert.deepEqual(pub.itinerary[1].schedule, [{ time: '08:00', text: 'Leave' }]); assert.deepEqual(pub.packing, [{ group: 'Must carry', items: ['Water'] }]); assert.equal(pub.routeNote, 'Road closed');
  assert.equal((await call(`/admin/trips/${t._id}`, { method: 'DELETE', auth: true })).status, 200); assert.equal((await call('/trips/test-lakes-trek')).status, 404);
});
test('updating the samples keeps edited trips and restores missing ones', async () => {
  const { updateSamples } = await import('../src/seed.js');
  const edited = await Trip.findOne({ slug: 'langtang-valley-trek' }); edited.price = 999; await new Promise((r) => setTimeout(r, 5)); await edited.save();
  await Trip.deleteOne({ slug: 'rara-lake-trek' }); await Trip.updateOne({ slug: 'pikey-peak-trek' }, { $set: { summary: 'old' } }, { timestamps: false });
  const r = await updateSamples(); assert.equal(r.added, 1); assert.ok(r.kept >= 1);
  assert.equal((await Trip.findOne({ slug: 'langtang-valley-trek' })).price, 999); assert.notEqual((await Trip.findOne({ slug: 'pikey-peak-trek' })).summary, 'old');
});
test('unsafe links are refused', async () => {
  assert.equal((await call('/admin/trips', { method: 'POST', auth: true, body: { title: 'Bad link', category: 'trek', videoUrl: 'javascript:alert(1)' } })).status, 400);
});
test('uploads check the real file type', async () => {
  const f = new FormData(); f.append('image', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'x.png');
  assert.equal((await call('/admin/uploads', { method: 'POST', auth: true, body: f })).status, 400);
});
test('enquiries are saved, validated, and spam is dropped', async () => {
  const ok = { name: 'Test Person', email: 'person@example.com', people: null, message: 'Hello' };
  assert.equal((await call('/enquiries', { method: 'POST', body: ok })).status, 201);
  assert.equal((await call('/enquiries', { method: 'POST', body: { ...ok, email: 'nope' } })).status, 400);
  assert.equal((await call('/enquiries', { method: 'POST', body: { ...ok, website: 'spam' } })).status, 201);
  const list = await (await call('/admin/enquiries', { auth: true })).json(); assert.equal(list.length, 1); assert.equal(list[0].status, 'new');
  assert.equal((await call(`/admin/enquiries/${list[0]._id}`, { method: 'DELETE' })).status, 401);
  await call(`/admin/enquiries/${list[0]._id}`, { method: 'DELETE', auth: true });
  assert.equal((await (await call('/admin/enquiries', { auth: true })).json()).length, 0);
});
