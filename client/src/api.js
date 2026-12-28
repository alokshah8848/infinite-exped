import { useEffect, useState } from 'react';
import { tr, useLang } from './i18n/index.js';

export async function api(path, { method = 'GET', body } = {}) {
  const form = body instanceof FormData;
  let res;
  try {
    res = await fetch(`/api${path}`, { method, credentials: 'same-origin', headers: body && !form ? { 'Content-Type': 'application/json' } : undefined, body: form ? body : body && JSON.stringify(body) });
  } catch { throw new Error('Could not reach the server. Check your connection and try again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again.'), { status: res.status, field: data.field });
  return data;
}

export function useApi(path) {
  const [s, set] = useState({ data: null, error: null });
  const [n, bump] = useState(0);
  useEffect(() => {
    let live = true; set({ data: null, error: null });
    api(path).then((data) => live && set({ data, error: null }), (error) => live && set({ data: null, error }));
    return () => { live = false; };
  }, [path, n]);
  return { ...s, reload: () => bump((x) => x + 1), setData: (data) => set({ data, error: null }) };
}

export const CATEGORIES = [
  { id: 'expedition', name: 'Expeditions', one: 'Expedition' },
  { id: 'trek', name: 'Treks', one: 'Trek' },
  { id: 'tour', name: 'Tours', one: 'Tour' },
  { id: 'religious', name: 'Religious tours', menu: 'Religious', one: 'Religious tour' },
  { id: 'seasonal', name: 'Seasonal events', menu: 'Seasonal', one: 'Seasonal event' },
  { id: 'activity', name: 'Activities', one: 'Activity' },
];
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
// Months until a trip next starts. Trips running now come first.
export function monthsAway(season = '', now = new Date().getMonth()) {
  const m = season.toLowerCase().match(new RegExp(MONTHS.join('|'), 'g'))?.map((x) => MONTHS.indexOf(x)) ?? [0, 11], a = m[0], b = m[1] ?? a;
  return (now - a + 12) % 12 <= (b - a + 12) % 12 ? 0 : (a - now + 12) % 12;
}
// The Tours menu. Religious tours are their own type of trip; the rest are split by tourType.
export const TOURS = [
  { id: 'religious', name: 'Religious', title: 'Religious tours', to: '/trips?category=religious' },
  { id: 'cultural', name: 'Cultural', title: 'Cultural tours', to: '/trips?category=tour&kind=cultural' },
  { id: 'other', name: 'Others', title: 'Other tours', to: '/trips?category=tour&kind=other' },
];
export const tourKind = (t) => (t.category === 'religious' ? 'religious' : t.category === 'tour' ? t.tourType || 'cultural' : null);
export const metres = (n) => (n || n === 0 ? tr('{n} m', { n: Number(n).toLocaleString('en-US') }) : '');
export const money = (n) => `US$ ${Number(n).toLocaleString('en-US')}`;
// Every visitor page calls this, which also redraws the page when the language changes. Returns the language.
export function useTitle(t) { const l = useLang(); useEffect(() => { document.title = t ? `${tr(t)} | Infinite Exped` : `Infinite Exped | ${tr('Expeditions, treks and tours in Nepal')}`; }, [t, l]); return l; }
