import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trips } from '../../server/src/seed-data.js';
import { SCENES, planTrip } from '../src/three/plan.js';
import { findPlaces } from '../src/three/geo.js';

const kinds = (title, category = 'trek', trip = '', before = []) => planTrip([...before, { title, altitude: 3000 }], category, trip).at(-1).map((l) => l.kind).join(' ');
test('travel days show the real vehicle and the wait before it', () => {
  assert.equal(kinds('Drive to Pokhara'), 'buspark bus');
  assert.equal(kinds('Drive from Kathmandu to Machha Khola'), 'pickup jeep');
  assert.equal(kinds('Fly to Lukla, walk to Phakding'), 'airport flight land walk stay');
  assert.equal(kinds('Arrive in Kathmandu'), 'jet city');
  assert.equal(kinds('Fly home'), 'airport jet');
});
test('walking days are placed on the real map', () => {
  const [walk] = planTrip([{ title: 'Namche to Tengboche', altitude: 3860 }], 'trek', '')[0];
  assert.equal(walk.region, 'khumbu'); assert.equal(walk.from.name, 'Namche'); assert.equal(walk.goal.name, 'Tengboche');
  assert.deepEqual(findPlaces('Himalaya to Annapurna Base Camp', 'annapurna').map((p) => p.name).at(-1), 'Annapurna Base Camp');
});
test('the admin choice wins', () => assert.equal(planTrip([{ title: 'Anything', scene: 'raft' }])[0][0].kind, 'raft'));
test('every stage of every trip gets a scene in a known area', () => {
  for (const t of trips) planTrip(t.itinerary, t.category, t.title).forEach((legs, i) => { assert.ok(legs.length, `${t.title} ${i + 1}`); for (const l of legs) { assert.ok(l.kind && l.label && l.region, `${t.title} ${i + 1}`); } });
});

test('the scene names match the server list', async () => {
  const { readFile } = await import('node:fs/promises'); const src = await readFile(new URL('../../server/src/models.js', import.meta.url), 'utf8');
  const names = [...src.match(/SCENES = \[([^\]]+)\]/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual(names, Object.keys(SCENES));
});
