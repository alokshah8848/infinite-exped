// The chat guide, checked against the real sample trips.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trips as raw } from '../../server/src/seed-data.js';
import { answer } from '../src/chat/brain.js';
import { findTrips, inSeason } from '../src/chat/find.js';

const trips = raw.map((t) => ({ ...t, slug: t.title }));
const ctx = (trip) => ({ trips, settings: {}, trip, load: async (s) => trips.find((t) => t.slug === s) });
const ask = (q, trip) => answer(q, ctx(trip));
const T = (s) => trips.find((t) => t.title.startsWith(s));

test('finds the trip people mean', () => {
  const cases = { 'what should I carry for ebc': 'Everest Base Camp trek', 'Annapurna base camp cost': 'Annapurna Base Camp trek', 'annapurna circuit route': 'Annapurna Circuit trek', 'is langtang open?': 'Langtang Valley trek', 'three passes': 'Everest Three Passes trek', 'cinema camping': 'Cinema camping under the stars', 'movie night camp': 'Cinema camping under the stars', 'rock climbing': 'Rock climbing at Nagarjun', 'bungy': 'Bungee jump at Kushma', 'kanchanjunga trek': 'Kanchenjunga North Base Camp trek', 'island peak climb': 'Island Peak climb', 'poon hill': 'Poon Hill sunrise hike', 'manaslu circuit': 'Manaslu Circuit trek', 'mera peak': 'Mera Peak climb', 'trishuli rafting': 'Trishuli river rafting' };
  for (const [q, title] of Object.entries(cases)) assert.deepEqual(findTrips(q, trips).map((t) => t.title), [title], q);
  assert.equal(findTrips('rafting', trips).length, 2); assert.equal(findTrips('what should I pack', trips).length, 0);
});
test('answers from trip data', async () => {
  assert.equal((await ask('What should I carry for Everest Base Camp trek?')).groups, T('Everest Base').packing);
  assert.equal((await ask('Show the route for Mardi Himal trek')).stages.length, 5);
  assert.match((await ask('what does the pikey peak trek cost')).text, /650.*sample price/s);
  assert.match((await ask('Is Trishuli rafting open?')).text, /flood of 26 August 2026/);
  assert.match((await ask('can I do upper mustang in july')).text, /^Yes/); assert.match((await ask('everest base camp in january')).text, /outside/);
  assert.match((await ask('permits for manaslu')).text, /restricted area permit/i);
});
test('remembers the trip on screen', async () => {
  assert.equal((await ask('what should I pack?', T('Rara'))).groups, T('Rara').packing);
  assert.ok((await ask('show me outdoor activities', T('Rara'))).trips.every((t) => t.category === 'activity'));
});
test('filters by length, budget, month and level', async () => {
  assert.ok((await ask('Treks under 8 days')).trips.every((t) => t.category === 'trek' && t.days <= 8));
  assert.ok((await ask('Treks under $700')).trips.every((t) => t.price <= 700));
  assert.ok((await ask('Easy treks')).trips.every((t) => t.grade !== 'Strenuous'));
  assert.ok((await ask('What can I do in July?')).trips.length > 0);
  assert.ok(inSeason('September to May', 0)); assert.ok(!inSeason('March to May, October to November', 6));
});
test('does not make things up', async () => {
  assert.match((await ask('who won the football')).text, /do not have an answer/);
  assert.doesNotMatch((await ask('what is your phone number')).text, /\d{5}/);
  assert.ok((await ask('I have a headache and feel dizzy')).urgent);
});
test('every suggestion button leads to a real answer', async () => {
  const seen = new Set(), todo = ['hello', 'pack', 'price', 'season', 'safety', 'fitness', 'route', 'help me choose', 'zzz', 'langtang valley'].map((q) => [q, null]);
  while (todo.length) { // each button is pressed with the plan it was offered in, as in the chat
    const [q, plan] = todo.pop(); if (seen.has(q)) continue; seen.add(q);
    const r = await answer(q, { ...ctx(), plan }); if (q !== 'zzz') assert.doesNotMatch(r.text, /do not have an answer/, q);
    todo.push(...(r.chips ?? []).map((c) => [c, r.plan === undefined ? plan : r.plan]));
  }
  assert.ok(seen.size > 20);
});
test('knows religious tours and seasonal events', async () => {
  for (const [q, cat] of [['religious tours', 'religious'], ['Seasonal events', 'seasonal'], ['any festivals?', 'seasonal'], ['temple visits', 'religious']]) { const r = await ask(q); assert.ok(r.trips.length && r.trips.every((t) => t.category === cat), q); }
  for (const [q, title] of [['muktinath price', 'Muktinath yatra'], ['pashupati', 'Pashupatinath and valley temples'], ['how do I get to janakpur', 'Janakpur and Mithila culture tour'], ['lumbini', 'Lumbini and Tansen heritage tour'], ['tiji', 'Tiji festival in Lo Manthang']]) assert.deepEqual(findTrips(q, trips).map((t) => t.title), [title], q);
  assert.match((await ask('is manakamana open')).text, /landslide/);
  assert.ok((await ask('what can I do in winter')).trips.length);
});
