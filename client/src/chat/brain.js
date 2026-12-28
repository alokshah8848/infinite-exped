// SherpaBot's answers. Everything comes from the published trips and settings, so it cannot invent
// a price, a height or a phone number. No outside service is called.
import { CATEGORIES, metres, money } from '../api.js';
import { tr } from '../i18n/index.js';
import { findTrips, inSeason, inline, list, monthName, monthOf, tripDays } from './find.js';
import { planner } from './planner.js';

const priceText = (t, title) => (!t.price ? tr('{title} is priced on request, so send us an enquiry.', { title }) : tr(t.priceConfirmed ? '{title} is {price} per person.' : '{title} is {price} per person. That is a sample price, so ask us for the current one.', { title, price: money(t.price) }));
const TOPICS = [
  ['pack', /\b(pack|packing|carry|bring|gear|kit|equipment|wear|clothes|clothing|boots|sleeping bag|checklist)\b/],
  ['price', /\b(price|prices|cost|costs|fee|budget|expensive|cheap|cheapest|how much)\b/],
  ['season', /\b(season|weather|when|month|monsoon|winter|spring|autumn|temperature|cold)\b/],
  ['permit', /\b(permit|permits|tims|visa|paperwork|entry fee)\b/],
  ['route', /\b(itinerary|route|schedule|plan|day by day|stages|timing|timings|hours|distance)\b/],
  ['safety', /\b(altitude|ams|sick|sickness|safe|safety|danger|dangerous|insurance|rescue|oxygen|flood|floods|road|open|closed)\b/],
  ['fitness', /\b(hard|difficult|difficulty|fit|fitness|training|beginner|beginners|experience|easy|easiest|grade|children|kids|family|old)\b/],
  ['getting', /\b(get there|getting there|reach|flight|fly|drive|transport|start point|pick ?up)\b/],
  ['included', /\b(include|included|includes|food|meals|eat|guide|porter|hotel)\b/],
  ['length', /\b(how long|how many days|duration|length)\b/],
  ['contact', /\b(contact|phone|call|whatsapp|email|book|booking|enquire|enquiry|human|person|talk|office|address)\b/],
];
const topicOf = (s) => TOPICS.find(([, re]) => re.test(s))?.[0];
const chipsFor = (t) => [`Plan ${t.title}`, `What should I carry for ${t.title}?`, `Show the route for ${t.title}`, `When is the best time for ${t.title}?`, `What does ${t.title} cost?`];
const START = ['Plan my trip', 'Religious tours', 'Seasonal events', 'Outdoor activities', 'What should I pack?', 'Altitude sickness'];
export const greeting = () => ({ text: tr('Namaste, I am SherpaBot. Answer a few short questions and I will build a trip plan with you, or ask me about routes, kit, seasons and permits.'), chips: START });

const contact = (settings) => {
  const ways = [(settings?.phone || settings?.phone2) && tr('phone {number}', { number: [settings.phone, settings.phone2].filter(Boolean).join(' / ') }), settings?.whatsapp && tr('WhatsApp {number}', { number: settings.whatsapp }), settings?.email && tr('email {address}', { address: settings.email })].filter(Boolean);
  return { text: ways.length ? tr('You can reach the team by {ways}, or send an enquiry with your dates and group size, and a person will reply by email.', { ways: list(ways) }) : tr('You can send an enquiry with your dates and group size, and a person will reply by email.'), links: [{ to: '/contact', label: tr('Send an enquiry') }] };
};

// ctx: { trips, settings, trip (the one being discussed), plan (the plan being made), load(slug) → full trip }
// A reply with `plan` set replaces the plan being made; null ends it.
export async function answer(raw, ctx) {
  const planned = isUrgent(raw) ? null : await planner(raw, ctx);
  if (planned) return planned;
  const r = await reply(raw, ctx);
  // A question in the middle of planning gets its answer, then a way back.
  return ctx.plan?.ask && !r.urgent ? { ...r, chips: ['Back to my plan', ...(r.chips ?? []).slice(0, 3)] } : r;
}
const UNWELL = /\b(i|we|he|she|they|my \w+)('m| am| are| is| have| has| feel| feels)\b.*\b(headache|dizzy|vomit\w*|confused|breathless|can'?t breathe|sick)\b/;
const isUrgent = (raw) => UNWELL.test(raw.toLowerCase());

async function reply(raw, ctx) {
  const s = raw.toLowerCase(), { trips } = ctx;
  if (/^\s*(hi|hello|hey|namaste|good (morning|evening|afternoon))\b[\s!.]*$/.test(s)) return { ...greeting(), text: tr('Namaste! Shall we plan your trip, or do you have a question?') };
  if (/\b(360|virtual tour|summit view|view from the (top|summit))\b/.test(s)) return { text: tr('You can stand on top of Everest here and look all the way around. Kala Patthar, Gokyo Ri, Island Peak and Ama Dablam are there too.'), links: [{ to: '/tour', label: tr('Open the 360 view') }] };
  if (/^\s*(thanks|thank you|thx|ok thanks|great)\b/.test(s)) return { text: tr('You are welcome. Ask me anything else, or send an enquiry when you are ready.'), links: [{ to: '/contact', label: tr('Send an enquiry') }] };
  // Feeling unwell on a mountain is not something to look up in a trip list.
  if (UNWELL.test(s)) return { text: tr('If anyone is unwell at altitude right now, stop climbing, tell your guide and do not leave them alone. If they are getting worse, confused, unsteady or breathless at rest, go down at once and call for rescue. I cannot assess symptoms, so contact a doctor.'), urgent: true };

  const topic = topicOf(s), found = findTrips(raw, trips);
  const named = found.length === 1 ? found[0] : null;
  const month = monthOf(s);
  const cat = /\b(religious|pilgrim\w*|yatra|temples?|spiritual|darshan|holy)\b/.test(s) ? 'religious' : /\b(seasonal|events?|festivals?|yoga|wellness|retreats?|artist\w*)\b/.test(s) ? 'seasonal' : /\b(activit\w*|outdoor|adventure sports?)\b/.test(s) ? 'activity' : /\b(expeditions?|summits?|mountaineering)\b/.test(s) ? 'expedition' : /\b(treks?|trekking|hikes?|hiking)\b/.test(s) ? 'trek' : /\b(tours?|sightseeing|cultur\w*)\b/.test(s) ? 'tour' : null;
  const maxDays = Number(s.match(/\b(\d{1,2})\s*-?\s*(?:days?|nights?)\b/)?.[1]) || (/\bone week\b|\ba week\b/.test(s) ? 7 : /\btwo weeks\b/.test(s) ? 14 : null);
  const budget = Number(s.match(/(?:under|below|less than|max(?:imum)?|budget(?: of)?)\s*(?:us)?\$?\s*(\d[\d,]*)(?![\d,]|[\s-]*(?:days?|nights?|m\b|people))/)?.[1]?.replace(/,/g, '')) || null;
  const easy = /\b(easy|easiest|beginners?|first[- ]time|family|kids|children)\b/.test(s), kids = /\b(family|kids|children)\b/.test(s), cheap = /\b(cheap\w*|budget)\b/.test(s);

  if (topic === 'contact' && !named) return contact(ctx.settings);

  // Several trips share the name: let the visitor choose.
  if (found.length > 1 && !maxDays && !budget && month < 0) return { text: tr('I found {n} trips that match. Which one do you mean?', { n: found.length }), trips: found.slice(0, 5) };

  const wantsList = !named && (cat || maxDays || budget || easy || cheap || month >= 0);
  const about = named ?? (!wantsList && topic ? ctx.trip : null);

  if (about) {
    const t = await ctx.load(about.slug), title = tr(t.title), links = [{ to: `/trips/${t.slug}`, label: tr('Open {title}', { title }) }], base = { trip: about, links };
    const chips = chipsFor(t).filter((c) => !topicOf(c.toLowerCase()) || topicOf(c.toLowerCase()) !== topic).slice(0, 3);
    if (month >= 0) return { ...base, chips, text: tr(inSeason(t.season, month) ? 'Yes, {month} is in season for {title}. The full season is {season}.' : '{month} is outside the usual season for {title}. We suggest {season}.', { month: monthName(month), title, season: tr(t.season) }) };
    switch (topic) {
      case 'pack': return t.packing?.length ? { ...base, chips, text: tr('Here is the kit list for {title}.', { title }), groups: t.packing, links: [{ to: `/trips/${t.slug}#pack`, label: tr('Open the checklist') }] } : { ...base, chips, text: tr('There is no kit list for {title} yet. Send us an enquiry and we will share one.', { title }) };
      case 'price': return { ...base, chips, text: priceText(t, title) };
      case 'season': return { ...base, chips, text: t.season ? tr('The best time for {title} is {season}.', { title, season: tr(t.season) }) : tr('The best time for {title} is not listed yet, so ask us.', { title }) };
      case 'permit': return { ...base, chips, text: t.permits?.length ? tr('For {title} you need: {permits}. Permit rules change, so we confirm them when you book.', { title, permits: list(t.permits.map((x) => tr(x))) }) : tr('No permit is listed for {title}. We confirm this when you book.', { title }) };
      case 'route': return { ...base, chips, text: tr('{title} takes {time}.', { title, time: tr(t.duration) }), stages: t.itinerary, links: [{ to: `/trips/${t.slug}#itinerary`, label: tr('See times for each day') }] };
      case 'safety': return { ...base, chips, text: [tr(t.routeNote), t.safety?.slice(0, 3).map((x) => tr(x)).join(' ')].filter(Boolean).join('\n\n') || tr('Send us an enquiry and we will go through safety for this trip.') };
      case 'fitness': return { ...base, chips, text: [t.grade && tr('{title} is graded {grade}.', { title, grade: inline(t.grade) }), tr(t.fitness)].filter(Boolean).join(' ') || tr('Send us an enquiry and we will tell you how fit you need to be.') };
      case 'getting': return { ...base, chips, text: tr(t.gettingThere) || tr('Send us an enquiry and we will explain how to get there.') };
      case 'included': return { ...base, chips, text: tr('Included: {yes}.\n\nNot included: {no}.', { yes: list((t.includes ?? []).map((x) => tr(x))) || tr('ask us'), no: list((t.excludes ?? []).map((x) => tr(x))) || tr('ask us') }) };
      case 'length': return { ...base, chips, text: tr('{title} takes {time}.', { title, time: tr(t.duration) }) };
      case 'contact': return { ...base, text: tr('To book {title}, send an enquiry from its page with your dates and group size. A person will reply by email.', { title }), links: [{ to: `/trips/${t.slug}#enquire`, label: tr('Ask about this trip') }] };
      default: return { ...base, chips: chipsFor(t).slice(0, 3), text: `${title}: ${tr(t.summary)}\n\n${[tr(t.duration), t.category !== 'activity' && t.maxAltitude && tr('up to {height}', { height: metres(t.maxAltitude) }), tr(t.grade)].filter(Boolean).join(', ')}${tr('.')}` };
    }
  }

  if (wantsList) {
    let hit = trips.filter((t) => (!cat || t.category === cat) && (!maxDays || tripDays(t) <= maxDays) && (!budget || (t.price && t.price <= budget)) && (!easy || (kids ? ['Easy'] : ['Easy', 'Moderate']).includes(t.grade)) && (month < 0 || inSeason(t.season, month)));
    if (cheap) hit = hit.filter((t) => t.price).sort((a, b) => a.price - b.price);
    else if (maxDays && !cat) hit.sort((a, b) => tripDays(b) - tripDays(a));
    const name = cat ? CATEGORIES.find((c) => c.id === cat).name.toLowerCase() : 'trips';
    if (!hit.length) return { text: tr('Nothing listed fits that. Tell the team what you have in mind and we can plan it.'), links: [{ to: '/contact', label: tr('Send an enquiry') }] };
    const filters = [maxDays && tr('up to {n} days', { n: maxDays }), budget && tr('up to {height}', { height: money(budget) }), easy && tr(kids ? 'easy enough for a family' : 'easy to moderate'), month >= 0 && tr('in season in {month}', { month: monthName(month) })].filter(Boolean);
    return { text: `${[tr('I found {n} {what}', { n: hit.length, what: tr(hit.length === 1 ? name.replace(/ies$/, 'y').replace(/s$/, '') : name) }), ...filters].join(', ')}${tr('.')}${hit.length > 5 ? ` ${tr('Here are five of them.')}` : ''}`, trips: hit.slice(0, 5), links: [{ to: cat ? `/trips?category=${cat}` : '/trips', label: tr('See all {what}', { what: tr(name) }) }] };
  }

  switch (topic) {
    case 'pack': return { text: tr('For most treks: worn-in boots, warm layers, a down jacket, rain shell, sun protection, head torch, two water bottles, your own medicines, cash and your passport. Name a trip and I will show its full list.'), chips: ['What should I carry for Everest Base Camp?', 'What should I carry for rafting?', 'What should I carry for cinema camping?'] };
    case 'price': return { text: tr('Every trip page shows a price per person. Name a trip, or give me a budget such as "treks under $700".'), chips: ['Treks under $700', 'Activities under $80'] };
    case 'season': return { text: tr('October and November bring the clearest skies, and March to May is warmer with flowers in bloom. From June to September it rains on most routes, though Upper Mustang stays fairly dry. Winter is cold but quiet at lower heights.'), chips: ['What can I do in July?', 'What can I do in December?'] };
    case 'permit': return { text: tr('Most treks need a park or conservation area permit, and some areas such as Manaslu, Tsum, Upper Mustang and Kanchenjunga need a restricted area permit with a licensed guide. Rules change, so we confirm them when you book. Name a trip to see its list.') };
    case 'safety': return { text: tr('Altitude sickness often starts with a headache, nausea, dizziness or poor sleep. Tell your guide straight away, do not go higher with symptoms, and go down if they get worse. Our high treks include rest days. Ask your doctor about medicine before you travel, and carry insurance that covers helicopter rescue. Some roads changed after the August 2026 flood, and those trip pages carry a route note.'), chips: ['Is Langtang open?', 'Is Trishuli rafting open?'] };
    case 'fitness': return { text: tr('It depends on the trip. I can show easy ones, or tell you how hard a certain trip is.'), chips: ['Easy treks', 'How hard is Everest Base Camp?'] };
    case 'route': case 'length': case 'getting': case 'included': return { text: tr('Which trip do you mean? Name one and I will look it up.'), chips: ['Show the route for Annapurna Circuit', 'Show the route for Mardi Himal'] };
    default: return { text: tr('I do not have an answer for that. I can help with trips, kit lists, routes, seasons, permits and prices, or you can ask the team.'), chips: START, links: [{ to: '/contact', label: tr('Send an enquiry') }] };
  }
}
