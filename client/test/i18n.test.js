// Nepali and Hindi: nothing left out, placeholders kept, and SherpaBot works in both.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { trips as raw } from '../../server/src/seed-data.js';
import { answer } from '../src/chat/brain.js';
import { buttonText, toEnglish } from '../src/chat/words.js';
import { tr, use } from '../src/i18n/index.js';
import { SCENES, planTrip } from '../src/three/plan.js';

const src = new URL('../src/', import.meta.url);
const files = Object.fromEntries(['ne', 'hi'].map((id) => [id, JSON.parse(fs.readFileSync(new URL(`i18n/${id}.json`, src), 'utf8'))]));
const holes = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
const missing = (words, list) => [...new Set(list)].filter((x) => x && !(x in words));
const trips = raw.map((t) => ({ ...t, slug: t.title }));

function phrases(code) { // every quoted text inside tr( ... ), leaving out the values object
  const out = [];
  for (const m of code.matchAll(/\btr\(/g)) {
    let i = m.index + 2, depth = 0, text = '', quote = '';
    for (; i < code.length; i++) {
      const c = code[i];
      if (quote) { if (c === '\\') { text += c + code[++i]; continue; } if (c === quote) quote = ''; } else if (c === "'") quote = c;
      else if ('([{'.includes(c)) { if (c === '{') break; depth++; } else if (')]}'.includes(c) && --depth === 0) break;
      text += c;
    }
    for (const q of text.matchAll(/(?<!=== |replace\(.*, )'((?:[^'\\]|\\.)*)'/g)) out.push(q[1].replace(/\\'/g, "'").replace(/\\n/g, '\n'));
  }
  return out.filter((q) => /^[\w{(]/.test(q) && q !== 'CC BY 4.0'); // drops bits of code between two quotes
}
const code = fs.readdirSync(src, { recursive: true }).filter((f) => /\.jsx?$/.test(f) && !/admin/.test(f)).map((f) => fs.readFileSync(new URL(f.replaceAll('\\', '/'), src), 'utf8').replace(/^\s*\/\/.*$/gm, '')).join('\n');

for (const [id, words] of Object.entries(files)) {
  test(`${id}: every phrase in the code is translated`, () => { const list = phrases(code); assert.ok(list.length > 250, `found ${list.length}`); assert.deepEqual(missing(words, list), []); });
  test(`${id}: placeholders match, and nothing is empty`, () => { for (const [en, s] of Object.entries(words)) { assert.equal(holes(s), holes(en), en); assert.ok(s.trim(), en); } });
  test(`${id}: the main parts of every sample trip are translated`, () => {
    const list = trips.flatMap((t) => [t.title, t.duration, t.season, t.groupSize, t.grade, t.summary, t.overview, t.fitness, t.gettingThere, t.routeNote, t.permits, t.includes, t.excludes, t.highlights, t.safety, (t.packing ?? []).flatMap((g) => [g.group, ...g.items]), (t.itinerary ?? []).flatMap((d) => [d.title, d.stay, d.meals, d.time]), (t.dailyRhythm ?? []).map((x) => x.text), planTrip(t.itinerary ?? [], t.category, t.title).flat().map((l) => l.label)].flat());
    assert.deepEqual(missing(words, [...list, ...Object.values(SCENES)]), []);
  });
}
test('both files hold the same phrases', () => assert.deepEqual(Object.keys(files.ne), Object.keys(files.hi)));

const typed = {
  ne: [['एभरेस्ट बेस क्याम्पको मूल्य कति हो?', /1,\d{3}/], ['मर्दी हिमाल कति दिन लाग्छ?', /5 दिन/], ['अन्नपूर्ण सर्किटका लागि के के बोक्ने?', /सूची/]],
  hi: [['एवरेस्ट बेस कैंप की कीमत क्या है?', /1,\d{3}/], ['मर्दी हिमाल में कितने दिन लगते हैं?', /5 दिन/], ['अन्नपूर्णा सर्किट के लिए क्या पैक करें?', /सूची/]],
};
const plans = { ne: ['मेरो यात्रा योजना बनाउनुहोस्', 'पदयात्रा', 'अक्टोबर', '१० दिन', 'पहिलो पटक', '२ जना'], hi: ['मेरी यात्रा की योजना बनाएँ', 'ट्रेकिंग', 'अक्टूबर', '10 दिन', 'पहली बार', '2 लोग'] };
const ill = { ne: 'मेरो टाउको दुख्यो', hi: 'मुझे सिर दर्द है' };
// English words may stay only where they are names, addresses or units.
const stray = (s) => (s ?? '').replace(/SherpaBot|WhatsApp|Wi-Fi|eSIM|SIM|ACAP|TIMS|treks under|\S+@\S+|SPF|°C/g, '').match(/[A-Za-z]{3,}/g);
for (const id of ['ne', 'hi']) test(`${id}: SherpaBot answers and plans`, async () => {
  use(id, files[id]);
  try {
    const say = (q, plan = null, trip = null) => answer(toEnglish(q), { trips, settings: {}, trip, plan, load: async (s) => trips.find((t) => t.slug === s) });
    for (const [q, want] of typed[id]) { const r = await say(q); assert.match(r.text, want, q); assert.equal(stray(r.text), null, r.text); }
    assert.ok((await say(ill[id])).urgent);
    let plan = null, r;
    for (const q of plans[id]) { r = await say(q, plan); plan = r.plan ?? plan; assert.equal(stray(r.text), null, r.text); for (const c of r.chips ?? []) assert.equal(stray(buttonText(c)), null, c); }
    assert.equal(r.trips.length, 3); assert.ok(r.trips.every((t) => t.category === 'trek' && t.days <= 10));
    r = await say(r.chips[0], plan);
    assert.equal(stray([r.text, ...r.facts.flat()].join(' ')), null, r.facts.join(' | '));
    assert.ok(trips.some((t) => t.title === r.links[0].state.fill.tripTitle), 'the enquiry keeps the English trip name');
  } finally { use('en', null); }
});
test('English is unchanged, and a trip edited in the admin panel falls back to English', () => {
  assert.equal(tr('{n} days', { n: 3 }), '3 days');
  use('ne', files.ne); try { assert.equal(tr('A brand new trip'), 'A brand new trip'); assert.equal(tr('23 days'), '23 दिन'); } finally { use('en', null); }
});
