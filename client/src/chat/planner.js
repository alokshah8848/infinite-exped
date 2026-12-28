// SherpaBot's trip planner: up to five short questions, then trips that fit, then a plan for the one chosen.
// Like brain.js it only uses the published trips, and never hides why a trip does not fit.
import { metres, money } from '../api.js';
import { tr } from '../i18n/index.js';
import { findTrips, inSeason, inline, list, monthName, monthOf, tripDays } from './find.js';

const GRADES = ['Easy', 'Moderate', 'Challenging', 'Strenuous', 'Technical'];
const KINDS = [ // order matters: the first match wins
  ['religious', 'Religious tour', /\b(religious|pilgrim\w*|yatra|temples?|darshan)\b/],
  ['seasonal', 'Festival or event', /\b(festivals?|events?|seasonal)\b/],
  ['expedition', 'Climb a peak', /\b(climb a|peaks?|expeditions?|summits?|mountaineering|climbing)\b/],
  ['activity', 'Outdoor activity', /\b(activit\w*|outdoor|adventure sports?)\b/],
  ['trek', 'Trekking', /\b(treks?|trekking|hikes?|hiking)\b/],
  ['tour', 'Culture and sights', /\b(tours?|sightseeing|sights|cultur\w*)\b/],
];
const LEVELS = [ // the hardest grade we suggest for each
  ['New to trekking', 1], ['I hike often', 2], ['I have trekked above 4,000 m', 3], ['I have climbed with ropes', 4],
];
const UNSURE = /\b(not sure|unsure|don'?t know|no idea|any|anything|anytime|flexible|open to ideas|skip|whatever)\b/;
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
const num = (x) => NUM[x] ?? Number(x);

const QUESTIONS = {
  kind: { text: 'What would you like to do in Nepal?', chips: ['Trekking', 'Climb a peak', 'Culture and sights', 'Religious tour', 'Festival or event', 'Outdoor activity', 'Not sure yet'] },
  month: { text: 'Which month would you like to travel? You can type any month.', chips: ['October', 'November', 'December', 'March', 'April', 'May', 'Not sure yet'] },
  days: { text: 'How many days can you give the trip itself? Leave out your flights to and from Nepal.', chips: ['Up to 7 days', 'Up to 10 days', 'Up to 14 days', 'Up to 21 days', 'Not sure yet'] },
  level: { text: 'How much walking or climbing have you done before? Go by the least experienced person in your group.', chips: LEVELS.map((l) => l[0]) },
  people: { text: 'How many people are coming?', chips: ['Just me', '2 people', '4 people', '6 people', 'Family with children'] },
};

// Reads whatever the visitor says into the plan. Bare answers such as "10" only count for the question being asked.
function read(s, plan) {
  const got = {}, ask = plan.ask, unsure = UNSURE.test(s);
  const kind = KINDS.find((k) => k[2].test(s));
  if (kind && (ask === 'kind' || !plan.ask)) got.kind = kind[0]; else if (ask === 'kind' && unsure) got.kind = null;
  const m = monthOf(s);
  if (m >= 0) got.month = m; else if (ask === 'month' && unsure) got.month = null;
  const weeks = s.match(/\b(\d+|a|one|two|three|four)\s*-?\s*weeks?\b/), days = s.match(/\b(\d{1,2})\s*-?\s*(?:days?|nights?)\b/) ?? (ask === 'days' && s.match(/^\D*(\d{1,2})\D*$/));
  if (weeks || days) got.days = Math.max(1, weeks ? num(weeks[1]) * 7 : Number(days[1])); else if (ask === 'days' && unsure) got.days = null;
  if (ask === 'level') {
    if (/\b(ropes?|climbed|crampons?|mountaineer\w*)\b/.test(s)) got.level = 3;
    else if (/\b(altitude|above|4,?000|high)\b/.test(s)) got.level = 2;
    else if (/\b(new|never|none|no|beginners?|first|little|unfit)\b/.test(s) || unsure) got.level = 0;
    else if (/\b(often|regular\w*|hike|fit|some|sometimes|yes)\b/.test(s)) got.level = 1;
  } else if (/\b(beginners?|first[- ]time|new to trekking|never trekked)\b/.test(s)) got.level = 0;
  const friends = s.match(/\bwith (\d+|a|one|two|three|four|five|six) friends?\b/), group = s.match(/\b(\d{1,3}|one|two|three|four|five|six)\s*(?:people|persons?|adults|of us|travell?ers)\b/) ?? (ask === 'people' && s.match(/^\D*(\d{1,3})\D*$/));
  if (/\b(family|kids?|child|children)\b/.test(s)) { got.people = null; got.kids = true; }
  else if (/\b(just me|solo|alone|myself|only me)\b/.test(s)) got.people = 1;
  else if (/\b(couple|(two|2) of us|my (wife|husband|partner|friend))\b/.test(s)) got.people = 2;
  else if (friends) got.people = num(friends[1]) + 1;
  else if (group && num(group[1]) > 0) got.people = Math.min(200, num(group[1]));
  else if (ask === 'people' && unsure) got.people = null;
  return got;
}

const needsLevel = (kind) => !['tour', 'religious'].includes(kind);
function nextQuestion(p) {
  const order = p.trip ? ['month', needsLevel(p.trip.category) && 'level', 'people'] : ['kind', 'month', p.kind !== 'activity' && 'days', needsLevel(p.kind) && 'level', 'people'];
  return order.find((k) => k && p[k] === undefined);
}
const ask = (plan, key, lead = '') => ({ text: lead + tr(QUESTIONS[key].text), chips: QUESTIONS[key].chips, plan: { ...plan, ask: key } });

const levelOk = (t, p) => {
  if (p.kids) return t.grade === 'Easy' && (t.maxAltitude ?? 0) <= 3500;
  return p.level == null || !t.grade || GRADES.indexOf(t.grade) <= LEVELS[p.level][1];
};
const daysOk = (t, p) => !p.days || tripDays(t) <= p.days;
const monthOk = (t, p) => p.month == null || inSeason(t.season, p.month);
const kindOk = (t, p) => !p.kind || t.category === p.kind;

// Experience and children are never relaxed. Days, month and type can be, and the reply says so.
export function pickTrips(p, trips) {
  const tries = [
    [[kindOk, daysOk, monthOk], ''],
    [[kindOk, monthOk], tr('Nothing we list fits into {n} days, so these run longer.', { n: p.days })],
    [[kindOk, daysOk], p.month != null && tr('{month} is out of season for these, so check the best months before you choose.', { month: monthName(p.month) })],
    [[kindOk], tr('These fit your experience, but need more days or another month.')],
    [[daysOk, monthOk], tr(p.kids ? 'We have nothing of that type that suits children yet, so here are gentler trips that do.' : 'We have nothing of that type that suits your experience yet, so here are gentler trips that do.')],
    [[monthOk], tr('Nothing matched everything, so these are the closest trips that suit your group.')],
  ];
  const fill = (t) => (p.days ? Math.min(1, tripDays(t) / p.days) : 0) + (t.featured ? 0.3 : 0) - (p.level === 0 && t.maxAltitude > 4000 ? 0.5 : 0);
  for (const [tests, note] of tries) {
    const hit = trips.filter((t) => levelOk(t, p) && tests.every((f) => f(t, p)));
    if (hit.length) return { trips: hit.sort((a, b) => (note && p.days ? tripDays(a) - tripDays(b) : fill(b) - fill(a))).slice(0, 3), note: note || '' };
  }
  return { trips: [], note: '' };
}

const who = (p) => (p.kids ? tr('a family with children') : p.people === 1 ? tr('one person') : p.people ? tr('{n} people', { n: p.people }) : null);
const SEND = () => tr('Send this plan to the team');

function suggest(plan, trips) {
  const hit = pickTrips(plan, trips), p = { ...plan, ask: null };
  if (!hit.trips.length) return { text: tr('I could not find a trip that fits. Send your answers to the team and a person will work one out with you.'), plan: p, links: [{ to: '/contact', label: SEND(), state: { fill: enquiry(p) } }], chips: ['Start again'] };
  const asked = [who(p) && tr('for {who}', { who: who(p) }), p.month != null && tr('in {month}', { month: monthName(p.month) }), p.days && tr('within {n} days', { n: p.days })].filter(Boolean).join(', ');
  return { text: `${hit.note || (asked ? tr('These suit you best, {asked}.', { asked }) : tr('These suit you best.'))}\n\n${tr('Choose one and I will build your plan.')}`, trips: hit.trips, chips: [...hit.trips.map((t) => `Plan ${t.title}`), 'Start again'], plan: p };
}

const enquiry = (p, t, facts) => ({
  tripTitle: t?.title ?? '', travelMonth: p.month != null ? monthName(p.month) : '', people: p.people ?? null,
  message: [tr('Plan made with SherpaBot'), p.kids && tr('Travelling as a family with children'), p.days && `${tr('Days available')}: ${p.days}`, p.level != null && `${tr('Experience')}: ${tr(LEVELS[p.level][0])}`, ...(facts ?? []).map(([k, v]) => `${k}: ${v}`)].filter(Boolean).join('\n').slice(0, 2900),
});

function finish(plan, t) {
  const p = { ...plan, ask: null }, season = tr(t.season), title = tr(t.title), high = t.maxAltitude > 3000, hard = GRADES.indexOf(t.grade) >= 1 && ['trek', 'expedition'].includes(t.category);
  const warn = [
    p.month != null && !inSeason(t.season, p.month) && tr('{month} is outside the usual season. We suggest {season}.', { month: monthName(p.month), season }),
    p.days && tripDays(t) > p.days && tr('It takes {time}, which is more than the {n} days you have.', { time: tr(t.duration), n: p.days }),
    !levelOk(t, p) && (p.kids ? tr('We would not choose this one for children without talking it through with you first.') : tr('It is graded {grade}, which is a big step from your experience. Do an easier trip first, or ask us how to prepare.', { grade: inline(t.grade) })),
  ].filter(Boolean);
  const facts = [
    ['When', p.month != null ? tr('{month} (season: {season})', { month: monthName(p.month), season }) : tr('Best in {season}', { season })],
    ['Length', t.category === 'activity' ? tr(t.duration) : tr('{time}, plus a spare day or two for weather and roads', { time: tr(t.duration) })],
    ['Level', [tr(t.grade), t.maxAltitude && t.category !== 'activity' && tr('up to {height}', { height: metres(t.maxAltitude) })].filter(Boolean).join(', ')],
    ['Getting there', tr(t.gettingThere)],
    ['Permits', t.permits?.length ? tr('{permits}. We confirm these when you book.', { permits: list(t.permits.map((x) => tr(x))) }) : null],
    ['Price', t.price ? [p.people > 1 ? tr('{price} per person, about {total} for {n}.', { price: money(t.price), total: money(t.price * p.people), n: p.people }) : tr('{price} per person.', { price: money(t.price) }), !t.priceConfirmed && tr('This is a sample price, so ask us for the current one.')].filter(Boolean).join(' ') : tr('On request')],
    ['Before you go', [hard && tr('Start regular hill walks with a loaded pack at least 8 weeks ahead.'), high && tr('See a doctor about altitude, and buy insurance that covers helicopter rescue at this height.'), tr('Check your passport and visa, and wear in your boots or shoes.')].filter(Boolean).join(' ')],
  ].filter((f) => f[1]).map(([k, v]) => [tr(k), v]);
  return {
    text: `${who(p) ? tr('Your plan: {title} for {who}.', { title, who: who(p) }) : tr('Your plan: {title}.', { title })}${warn.length ? `\n\n${tr('Please note:')} ${warn.join(' ')}` : ''}`, facts, trip: plan.trip, plan: p,
    links: [{ to: '/contact', label: SEND(), state: { fill: enquiry(p, t, [...facts.filter(([k]) => [tr('When'), tr('Length')].includes(k)), ...(warn.length ? [[tr('Noted'), warn.join(' ')]] : [])]) } }, { to: `/trips/${t.slug}`, label: tr('Open the trip page') }],
    chips: [`Show the route for ${t.title}`, `What should I carry for ${t.title}?`, 'Change the month', 'Change the group', 'Start again'],
  };
}

const advance = async (plan, ctx, lead) => {
  const q = nextQuestion(plan);
  if (q) return ask(plan, q, lead);
  return plan.trip ? finish(plan, await ctx.load(plan.trip.slug)) : suggest(plan, ctx.trips);
};

// Returns a reply, or null when the message is an ordinary question for brain.js.
export async function planner(raw, ctx) {
  const s = raw.toLowerCase().replace(/’/g, "'").trim(), plan = ctx.plan;
  if (plan) {
    if (/^(stop|cancel|quit|exit)( planning| my plan)?\W*$/.test(s)) return { text: tr('I have stopped planning. Ask me anything, or start a new plan when you like.'), chips: ['Plan my trip'], plan: null };
    if (/^(start again|start over|restart|new plan)\W*$/.test(s)) return ask({}, 'kind');
    if (/^back to my plan\W*$/.test(s)) return advance(plan, ctx);
    if (/^change (the |my )?(month|dates?)\W*$/.test(s)) return ask({ ...plan, month: undefined }, 'month');
    if (/^change (the |my )?(group|people)\W*$/.test(s)) return ask({ ...plan, people: undefined, kids: undefined }, 'people');
  }
  const wants = /^(please |can you |could you |i want to |i'd like to |help me |let'?s )*(to )?plan\b(?! b\b)/.test(s) || /\bhelp me (to )?(plan|choose|decide|pick)\b/.test(s) || /^(recommend|suggest)( me)?( a| some)?( trips?| treks?)?\W*$/.test(s) || /\bplan (my|a|an|our|this) (\S+ ){0,3}(trip|trek|tour|holiday|expedition|visit)\b/.test(s);
  if (wants) {
    // "Plan Mardi Himal trek" keeps the answers already given.
    const found = findTrips(raw, ctx.trips), trip = found.length === 1 ? found[0] : /\b(this|it)\b/.test(s) ? ctx.trip : null;
    if (found.length > 1 && !trip) return { text: tr('Which of these shall we plan?'), trips: found.slice(0, 5), chips: found.slice(0, 5).map((t) => `Plan ${t.title}`), plan: plan ? { ...plan, ask: null } : null };
    const next = trip ? { ...plan, trip } : {};
    delete next.ask;
    return advance({ ...next, ...read(s, next), ...(trip && { trip }) }, ctx, plan ? '' : `${tr('Good, let us plan it.')} `);
  }
  if (!plan?.ask) return null;
  if (/\?|^(what|how|when|is|are|can|could|do|does|where|which|why|show|tell)\b/.test(s)) return null;
  const got = read(s, plan);
  if (!(plan.ask in got)) return null;
  return advance({ ...plan, ...got }, ctx);
}
