// Shared by the answers (brain.js) and the trip planner (planner.js).
import { lang, tr } from '../i18n/index.js';

const STOP = new Set('under over near sunrise a an and any are at be can climb climbing do does for from give go going have hike hiking how i in is it like me my need of on or please show tell the there this to tour tours trek trekking treks trip trips want we what when where which with would you your camp base peak lake valley expedition about best days day long much many nepal temple temples festival festivals pilgrimage religious culture around spring winter autumn event events season seasonal ride price prices cost costs'.split(' '));
const words = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
const ALIASES = { ebc: 'everest base camp', abc: 'annapurna base camp', movie: 'cinema', film: 'cinema', bungy: 'bungee', bunjee: 'bungee', raft: 'rafting', kayak: 'kayaking', motorcycle: 'motorbike', motorcycling: 'motorbike', pashupati: 'pashupatinath', manokamana: 'manakamana', muktinatha: 'muktinath', maratika: 'halesi', deepawali: 'tihar', diwali: 'tihar', painting: 'artists', sketching: 'artists', boudhanath: 'buddhist', buddha: 'buddhist', bike: 'biking', cycling: 'biking', paraglide: 'paragliding', zip: 'zipline', canyon: 'canyoning', chitwan: 'chitwan', safari: 'chitwan', kangchenjunga: 'kanchenjunga', poonhill: 'poon hill', annapurnas: 'annapurna', gosainkunda: 'gosaikunda' };
const expand = (s) => words(s).map((w) => ALIASES[w] ?? w).join(' ').split(' ');

function near(a, b) { // one typo allowed in longer words
  if (a === b) return true;
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, miss = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++miss > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return miss + (a.length - i) + (b.length - j) <= 1;
}

export function findTrips(text, trips) {
  const q = expand(text);
  const key = q.filter((w) => !STOP.has(w));
  if (!key.length) return [];
  const scored = trips.map((t) => {
    const title = words(t.title), region = words(t.region ?? '');
    let score = 0;
    for (const w of key) {
      if (title.some((x) => near(w, x))) score += 3;
      else if (region.some((x) => near(w, x))) score += 1;
    }
    // Common words such as "base camp" only break ties between trips that already match.
    if (score >= 3) score += q.filter((w) => STOP.has(w) && title.includes(w)).length * 0.5 - title.length * 0.05;
    return { t, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  return scored.filter((x) => x.score > scored[0].score - 0.3).map((x) => x.t);
}

export const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
export function inSeason(season = '', m) {
  if (/all year/i.test(season)) return true;
  const s = season.toLowerCase();
  return s.split(',').some((part) => {
    const found = [...part.matchAll(new RegExp(MONTHS.join('|'), 'g'))].map((x) => MONTHS.indexOf(x[0]));
    if (!found.length) return false;
    const [a, b = a] = found;
    return a <= b ? m >= a && m <= b : m >= a || m <= b;
  });
}

// The month a visitor means, 0 to 11, or -1. "may" only counts as a month when it clearly is one.
export function monthOf(s) {
  const said = MONTHS.findIndex((m) => new RegExp(m === 'may' ? '\\b(in|during|for|this|next) may\\b|^\\s*may\\W*$' : `\\b(${m}|${m.slice(0, 3)})\\b`).test(s));
  if (said >= 0) return said;
  return /\bin (the )?spring\b/.test(s) ? 3 : /\b(in|during) (the )?(monsoon|summer)\b/.test(s) ? 6 : /\bin (the )?autumn\b/.test(s) ? 9 : /\bin (the )?winter\b/.test(s) ? 0 : -1;
}
export const monthName = (m) => tr(MONTHS[m][0].toUpperCase() + MONTHS[m].slice(1));
// A word such as a grade inside a sentence: small letters in English
export const inline = (s) => (lang() === 'en' ? s.toLowerCase() : tr(s));
export const tripDays = (t) => t.days ?? (Number(t.duration?.match(/^(\d+) day/)?.[1]) || 1);
export const list = (a) => (a.length < 2 ? a.join('') : tr('{first} and {last}', { first: a.slice(0, -1).join(', '), last: a.at(-1) }));
