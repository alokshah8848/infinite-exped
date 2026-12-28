// Sample trips for the draft. Routes and sleeping altitudes follow commonly published
// itineraries. Times, kit lists and prices are a starting point: confirm each one in the admin panel.
import activities from './trips/activities.js';
import { trekExcludes, trekFaqs, trekIncludes, trekRhythm, trekSafety } from './trips/common.js';
import expeditions from './trips/expeditions.js';
import culture from './trips/culture.js';
import religious from './trips/religious.js';
import seasonal from './trips/seasonal.js';
import tours from './trips/tours.js';
import treks from './trips/treks.js';

export const trips = [...expeditions, ...treks, ...tours, ...culture, ...religious, ...seasonal, ...activities].map(({ safetyExtra = [], ...t }) => {
  const days = t.duration ? undefined : t.itinerary.reduce((n, x) => n + x.span, 0);
  return {
    includes: trekIncludes, excludes: trekExcludes, dailyRhythm: trekRhythm, permits: [], ...t,
    days, duration: t.duration ?? `${days} ${days === 1 ? 'day' : 'days'}`,
    maxAltitude: Math.max(...t.itinerary.flatMap((x) => [x.altitude, x.high ?? 0])),
    safety: [...(t.safety ?? trekSafety), ...safetyExtra],
    faqs: [...(t.faqs ?? []), ...(['trek', 'expedition'].includes(t.category) ? trekFaqs : [])],
  };
});
