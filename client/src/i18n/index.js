import { useSyncExternalStore } from 'react';

// The site's languages. English is the source: every phrase, and every trip, is looked up in ne.json or hi.json
// by its English wording. A phrase that is not there, such as a trip just edited in the admin panel, shows in English.
// Put a value in with {braces}: tr('Day {n}', { n: 3 }). Add a language by adding a file and a line to LANGS.
export const LANGS = [{ id: 'en', name: 'English', short: 'EN' }, { id: 'ne', name: 'नेपाली', short: 'ने' }, { id: 'hi', name: 'हिन्दी', short: 'हि' }];
const FILES = { ne: () => import('./ne.json'), hi: () => import('./hi.json') };
// IBM Plex Sans keeps its Devanagari letters in a separate font, as does the handwriting font Kalam. These are only fetched for Nepali and Hindi.
const font = () => Promise.all([import('@fontsource/ibm-plex-sans-devanagari/devanagari-400.css'), import('@fontsource/ibm-plex-sans-devanagari/devanagari-500.css'), import('@fontsource/ibm-plex-sans-devanagari/devanagari-600.css'), import('@fontsource/ibm-plex-sans-devanagari/devanagari-700.css'), import('@fontsource/kalam/devanagari-400.css')]);

let now = 'en', words = null;
const watchers = new Set();
export const lang = () => now;
export const watch = (f) => { watchers.add(f); return () => watchers.delete(f); };
export const useLang = () => useSyncExternalStore(watch, lang); // redraws the component when the language changes
export function use(id, dictionary) { now = id; words = dictionary; if (typeof document !== 'undefined') document.documentElement.lang = id; watchers.forEach((f) => f()); }

const fill = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m) : s);
export const has = (s) => !words || typeof s !== 'string' || s in words;
export function tr(s, values) {
  if (!words || typeof s !== 'string') return typeof s === 'string' ? fill(s, values) : s;
  if (s in words) return fill(words[s], values);
  const days = s.match(/^(\d+) days?$/); // a length typed in the admin panel
  return days && words['{n} days'] ? fill(words['{n} days'], { n: days[1] }) : fill(s, values);
}

const known = (id) => LANGS.some((l) => l.id === id);
export function saved() { // ?lang=ne in a link wins, then the visitor's last choice
  const asked = new URLSearchParams(location.search).get('lang');
  if (known(asked)) return asked;
  try { const s = localStorage.getItem('lang'); return known(s) ? s : 'en'; } catch { return 'en'; }
}
let wanted = 'en';
export async function choose(id) {
  wanted = id;
  if (id === 'en') use('en', null);
  else { const [file] = await Promise.all([FILES[id](), font()]); if (wanted !== id) return; use(id, file.default); }
  try { localStorage.setItem('lang', id); } catch { /* storage is off: lasts for this visit */ }
}
export function english() { wanted = 'en'; if (now !== 'en') use('en', null); } // for the admin panel; keeps the visitor's choice
