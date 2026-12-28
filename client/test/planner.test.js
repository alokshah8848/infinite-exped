// SherpaBot's planner, checked against the real sample trips.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { trips as raw } from '../../server/src/seed-data.js';
import { enquirySchema } from '../../server/src/schemas.js';
import { answer } from '../src/chat/brain.js';
import { pickTrips } from '../src/chat/planner.js';

const trips = raw.map((t) => ({ ...t, slug: t.title }));
async function talk(...says) { // one conversation, keeping state as Chat.jsx does
  let plan = null, trip = null, r;
  for (const q of says) { r = await answer(q, { trips, settings: {}, trip, plan, load: async (s) => trips.find((t) => t.slug === s) }); if (r.trip) trip = r.trip; if (r.plan !== undefined) plan = r.plan; }
  return { ...r, plan };
}
test('five questions lead to trips that fit, then a plan', async () => {
  const says = ['Plan my trip', 'Trekking', 'October', 'Up to 10 days', 'New to trekking', '2 people'];
  for (const [i, k] of ['kind', 'month', 'days', 'level', 'people'].entries()) assert.equal((await talk(...says.slice(0, i + 1))).plan.ask, k);
  const r = await talk(...says);
  assert.equal(r.trips.length, 3); assert.ok(r.trips.every((t) => t.category === 'trek' && t.days <= 10 && t.grade === 'Moderate'));
  const done = await talk(...says, r.chips[0]), f = Object.fromEntries(done.facts), fill = done.links[0].state.fill;
  assert.match(f.When, /October/); assert.match(f.Price, /for 2.*sample price/s);
  assert.equal(fill.people, 2); assert.equal(fill.tripTitle, r.trips[0].title);
  assert.ok(enquirySchema.safeParse({ ...fill, name: 'Test Person', email: 'test@example.com' }).success);
});
test('takes everything from one sentence', async () => {
  const { plan } = await talk('Plan a 12 day trek in November for 3 people');
  assert.deepEqual([plan.kind, plan.month, plan.days, plan.people, plan.ask], ['trek', 10, 12, 3, 'level']);
  assert.equal((await talk('plan everest base camp in april with 2 friends', 'I hike often')).facts.length, 7);
});
test('understands typed answers', async () => {
  assert.equal((await talk('plan my trip', 'trek', 'may', 'two weeks')).plan.days, 14);
  assert.equal((await talk('plan my trip', 'trek', 'may', '9')).plan.days, 9);
  assert.equal((await talk('plan my trip', 'anything', 'not sure', 'no idea', 'never', 'solo')).trips.length, 3);
});
test('a question in the middle is answered, and planning carries on', async () => {
  const r = await talk('Plan my trip', 'Trekking', 'What does Mardi Himal trek cost?');
  assert.match(r.text, /420/); assert.equal(r.chips[0], 'Back to my plan'); assert.equal(r.plan.ask, 'month');
  assert.equal((await talk('Plan my trip', 'Trekking', 'What does Mardi Himal trek cost?', 'Back to my plan')).plan.ask, 'month');
  assert.ok((await talk('Plan my trip', 'I have a headache and feel dizzy')).urgent);
  assert.equal((await talk('Plan my trip', 'cancel')).plan, null);
});
test('is honest when a trip does not fit', async () => {
  assert.match((await talk('Plan Ama Dablam expedition', 'July', 'New to trekking', 'Just me')).text, /outside the usual season.*technical.*big step/s);
  assert.match((await talk('Plan my trip', 'Climb a peak', 'October', 'Up to 21 days', 'New to trekking', '2 people')).text, /nothing of that type/);
  const again = await talk('Plan Mardi Himal trek', 'October', 'I hike often', '2 people', 'Change the month', 'July');
  assert.match(again.text, /July is outside/);
});
test('never suggests a trip beyond the group, for any mix of answers', () => {
  const max = { 0: 1, 1: 2, 2: 3, 3: 4 }, G = ['Easy', 'Moderate', 'Challenging', 'Strenuous', 'Technical'];
  for (const kind of [null, 'trek', 'expedition', 'tour', 'religious', 'seasonal', 'activity']) for (let month = 0; month < 12; month++) for (const days of [null, 1, 7, 14, 21]) for (const level of [0, 1, 2, 3]) for (const kids of [false, true]) {
    const r = pickTrips({ kind, month, days, level, kids }, trips);
    assert.ok(r.trips.length); assert.ok(r.trips.every((t) => G.indexOf(t.grade) <= (kids ? 0 : max[level])));
    if (!r.note) assert.ok(r.trips.every((t) => (!kind || t.category === kind) && (!days || (t.days ?? 1) <= days)));
  }
});
test('every planner button works', async () => {
  const todo = [['Plan my trip']]; let n = 0;
  while (todo.length && n < 400) { const path = todo.pop(), r = await talk(...path); n++; assert.doesNotMatch(r.text, /do not have an answer|undefined|null|NaN/, path.join(' > ')); assert.doesNotMatch(JSON.stringify(r.facts ?? ''), /undefined|null|NaN/); if (path.length < 8 && !r.facts) for (const c of r.chips.filter((x, i) => x !== 'Start again' && (i + n) % 2 === 0)) todo.push([...path, c]); }
  assert.ok(n > 100);
});
