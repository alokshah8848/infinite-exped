import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { tripSchema } from '../src/schemas.js';
import { trips } from '../src/seed-data.js';

const photos = JSON.parse(fs.readFileSync(new URL('../src/photos.json', import.meta.url)));
// New trips whose photos are still to be chosen. The site shows a plain tile for these.
const awaiting = new Set(['halesi', 'pathibhara']);
test('every sample trip is complete and would pass the admin form', () => {
  assert.equal(new Set(trips.map((t) => t.title)).size, trips.length);
  for (const t of trips) {
    const r = tripSchema.safeParse(t);
    assert.ok(r.success, `${t.title}: ${r.error?.message}`);
    assert.ok(photos[t.photo]?.length || awaiting.has(t.photo), `${t.title}: no photo`);
    for (const k of ['packing', 'safety', 'faqs', 'includes', 'excludes']) assert.ok(t[k]?.length, `${t.title}: ${k}`);
    for (const k of ['fitness', 'gettingThere', 'season', 'groupSize']) assert.ok(t[k], `${t.title}: ${k}`);
    for (const x of t.itinerary) {
      assert.ok(x.schedule.length, `${t.title}, ${x.title}: no times`);
      assert.ok(x.schedule.every((s) => /^\d\d:\d\d$/.test(s.time)), `${t.title}, ${x.title}: bad time`);
      // Times must run forwards on ordinary single days. Multi-day blocks list several mornings.
      if (x.span === 1) assert.deepEqual(x.schedule.map((s) => s.time), x.schedule.map((s) => s.time).sort(), `${t.title}, ${x.title}: times out of order`);
      assert.ok(x.altitude > 0 && (!x.high || x.high >= x.altitude), `${t.title}, ${x.title}: heights`);
    }
  }
});
