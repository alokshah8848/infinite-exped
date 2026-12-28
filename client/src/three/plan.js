// Reads an itinerary and decides what the 3D view should show for each day.
// Plain text in, plain data out, so trips added in the admin panel work without extra setup.
import { findPlaces, inRegion, placeNamed, regionFor } from './geo.js';

export const SCENES = { walk: 'Walking', bus: 'By bus', jeep: 'By Mahindra Scorpio', flight: 'Mountain flight', arrive: 'Arriving by plane', depart: 'Flying home', stay: 'Lodge or rest day', camp: 'Tent camp', city: 'City sights', raft: 'Rafting', kayak: 'Kayaking', fly: 'Paragliding', climb: 'Rock climbing', canyon: 'Canyoning', bungee: 'Bungee jump', zip: 'Zipline', bike: 'Mountain biking', film: 'Cinema camp', safari: 'Jungle safari', temple: 'Temple visit', motorbike: 'By motorbike', cable: 'Cable car', yoga: 'Yoga session', sketch: 'Sketching outdoors' };
const KTM = () => placeNamed('Kathmandu');
const name = (p, or = 'the trail') => p?.name ?? or;
const L = (kind, label, o = {}) => ({ kind, label, secs: 12, ...o });

const road = (kind, from, to) => [
  L(kind === 'bus' ? 'buspark' : 'pickup', kind === 'bus' ? 'Wait at the bus park' : 'Meet your Mahindra Scorpio', { at: from ?? KTM(), to: name(to, 'the trailhead'), secs: 9 }),
  L(kind, kind === 'bus' ? 'On the road' : 'On the mountain road', { from, to, title: name(to, 'the trailhead'), secs: 15 })];
const flight = (from, to) => [L('airport', `Wait at ${name(from, 'the')} airport`, { at: from ?? KTM(), secs: 9 }), L('flight', `Fly to ${name(to, 'the mountains')}`, { from, to, secs: 11 }), ...(to ? [L('land', `Land at ${name(to)}`, { at: to, secs: 11 })] : [])];

const HOLY = /temple|stupa|monaster|aarti|puja\b|darshan|pagoda|maya devi/i;
const temple = (text, at) => L('temple', text, { at, style: /janak/i.test(text) ? 'palace' : /stupa|monaster|pagoda|lumbini|namobuddha|swayambhu|maratika/i.test(text) ? 'stupa' : 'pagoda', ...(/lumbini|peace pagoda/i.test(text) && { plain: 1 }), ...(/aarti|night/i.test(text) && { time: 'evening' }) });
function activity(day, trip) {
  const t = `${trip} | ${day.title}`, s = day.title, end = /return|and home|out to/i.test(s), ps = findPlaces(s), at = ps[0] ?? findPlaces(trip)[0] ?? (/cinema|film/i.test(trip) ? placeNamed('Nagarkot') : undefined);
  if (/cinema|film/i.test(trip)) return /drive/i.test(s) ? road('jeep', KTM(), at) : /film/i.test(s) ? [L('film', 'Film under the stars', { at, time: 'night' })] : [L('camp', /sunrise/i.test(s) ? 'Sunrise at camp' : 'Sunset and campfire', { at, time: /sunrise/i.test(s) ? 'morning' : 'evening', fire: 1 })];
  if (/drive|meet and|meet at|bike fitting|check-in at/i.test(s) && !/on the river/i.test(s)) return /raft/i.test(trip) ? road('bus', KTM(), at) : road('jeep', /pokhara|kushma|gandaki|parag/i.test(trip) ? placeNamed('Pokhara') : KTM(), at);
  if (end && !/descent|abseil|climb out|down and/i.test(s)) return /raft/i.test(trip) && /out to/i.test(s) ? [L('raft', 'Last rapids', { at }), ...road('jeep', at, placeNamed('Pokhara')).slice(1)] : road('jeep', at, /pokhara|kushma|gandaki/i.test(trip) ? placeNamed('Pokhara') : KTM()).slice(1);
  if (/raft/i.test(trip)) return /safety|kit/i.test(s) ? [L('camp', 'Riverside briefing', { at })] : [L('raft', 'On the river', { at })];
  if (/kayak/i.test(trip)) return /night/i.test(s) ? [L('camp', 'Lakeside camp', { at: placeNamed('Phewa'), time: 'evening', fire: 1 })] : [L('kayak', s, { at: placeNamed('Phewa'), time: /sunrise/i.test(s) ? 'morning' : 'day' })];
  if (/paraglid/i.test(trip)) return [L('para', /land/i.test(s) ? 'Coming in to land' : /take-off/i.test(s) ? 'Take-off' : 'In the air', { at: placeNamed('Sarangkot'), height: /land/i.test(s) ? 90 : /take/i.test(s) ? 60 : 420 })];
  if (/climb/i.test(trip) && /rock/i.test(trip)) return /ground school/i.test(s) ? [L('climb', 'Ground school', { at, low: 1 })] : [L('climb', s, { at })];
  if (/canyon/i.test(trip)) return /practice/i.test(s) ? [L('climb', 'Dry rope practice', { at, low: 1 })] : [L('canyon', 'Down the waterfall', { at })];
  if (/bungee/i.test(trip)) return /jump/i.test(s) ? [L('bungee', 'The jump', { at })] : [L('camp', s, { at, plain: 1 })];
  if (/zip/i.test(trip)) return /ride/i.test(s) ? [L('zip', 'The ride', { at: placeNamed('Sarangkot') })] : [L('camp', s, { at: placeNamed('Sarangkot'), plain: 1 })];
  if (/bik/i.test(trip)) return [L('bike', s, { at: placeNamed('Shivapuri') })];
  return null;
}
const FORCED = { arrive: 'jet', depart: 'jet', fly: 'para' };

export function planTrip(days, category = 'trek', trip = '') {
  const all = days.flatMap((d) => findPlaces(d.title)), hill = all.filter((p) => !/Kathmandu|Pokhara/.test(p.name)), home = regionFor(hill.length ? hill : all.length ? all : [KTM()]);
  let last = null;
  return days.map((d, i) => {
    const s = d.title ?? '', ps = findPlaces(s, home, last), to = ps.at(-1), alt = Number(d.altitude) || 0, start = ps.length > 1 ? ps[0] : last; let legs = null;
    const roadKind = (a, b) => (/Kathmandu|Pokhara|Chitwan/.test(name(a, 'Kathmandu')) && /Kathmandu|Pokhara|Chitwan/.test(name(b)) ? 'bus' : 'jeep');
    if (d.scene && SCENES[d.scene]) {
      const k = d.scene, from = start, o = { from, to, at: to ?? last };
      legs = k === 'bus' || k === 'jeep' ? road(k, from, to) : k === 'flight' ? flight(from, to) : k === 'depart' ? [L('airport', 'Last wait at the airport', { at: KTM(), big: 1, secs: 9 }), L('jet', 'Fly home', { at: KTM(), up: 1 })] : k === 'temple' ? [{ ...temple(s, to ?? last ?? KTM()), label: s }] : [L(FORCED[k] ?? k, SCENES[k], o)];
    } else if (category === 'activity' && !/summit hike|sunrise hike/i.test(trip)) legs = activity(d, trip);
    if (!legs) {
      if (/^arriv/i.test(s)) legs = [L('jet', 'Landing in Kathmandu', { at: KTM(), secs: 11 }), L('city', 'Your first evening', { at: KTM(), time: 'evening' })];
      else if (/fly home|depart|departure/i.test(s)) legs = [L('airport', 'Last wait at the airport', { at: KTM(), big: 1, secs: 9 }), L('jet', 'Fly home', { at: KTM(), up: 1 })];
      else {
        // Take the title one part at a time: "Fly to Lukla, walk to Phakding"
        legs = []; let here = last ?? KTM(), mode = '';
        const parts = s.split(/,\s*(?:then\s+)?|\s+then\s+|\s+and\s+(?=return|drive|fly|walk)/i);
        for (const part of parts) {
          const p = findPlaces(part, home, here), goal = p.at(-1) ?? (/summit|base camp/i.test(part) ? findPlaces(trip, home)[0] : undefined), from = p.length > 1 ? p[0] : here;
          if (/\bfl(?:y|ight)\b/i.test(part)) { legs.push(...flight(from, goal)); mode = 'fly'; }
          else if (/\bdriv|return to (?:kathmandu|pokhara)|by road|transfer/i.test(part)) { const k = roadKind(from, goal); legs.push(...road(k, from, goal ?? (/home|return/i.test(part) ? KTM() : undefined))); mode = 'road'; }
          else if (/spare day for flights/i.test(part)) legs.push(L('airport', 'Spare day for flights', { at: goal ?? here }));
          else if (['tour', 'religious', 'seasonal'].includes(category) && /cable car|yoga|sketch|studio/i.test(part)) { legs.push(L(/cable/i.test(part) ? 'cable' : /yoga/i.test(part) ? 'yoga' : 'sketch', /cable/i.test(part) ? 'Up by cable car' : part, { at: goal ?? here })); if (HOLY.test(part)) legs.push(temple(`${name(goal)} temple`, goal ?? here)); }
          else if (['tour', 'religious', 'seasonal'].includes(category) && HOLY.test(part) && !/^walk/i.test(part)) { if (/climb/i.test(part)) legs.push(L('walk', `Climb to ${name(goal)}`, { from, to: goal, summit: true, secs: 16 })); legs.push(temple(part, goal ?? here)); }
          else if (/permit|kit check|sights|heritage|patan|bhaktapur|boudha/i.test(part) || (category === 'tour' && /kathmandu/i.test(part))) legs.push(L('city', part, { at: goal ?? KTM(), stupa: /boudha/i.test(part) }));
          else if (/safari/i.test(part)) legs.push(L('safari', 'Jungle safari', { at: goal ?? placeNamed('Chitwan') }));
          else if (/\brest|rotation|practice|training|pack up|spare|explore|base camp$|day at|permit|sunrise$/i.test(part) && p.length < 2 && !/walk to/i.test(part)) legs.push(L(category === 'expedition' && alt > 4500 ? 'camp' : /explore|day at/i.test(part) ? 'walk' : 'stay', part, { at: goal ?? here, to: goal ?? here }));
          else if (/kathmandu|pokhara/i.test(part) && legs.length && !/walk/i.test(part)) legs.push(...road('jeep', from, goal).slice(1));
          else legs.push(L('walk', p.length > 1 ? `${name(from)} to ${name(goal)}` : part, { from, to: goal, summit: /summit|\bla\b|top|peak|kala patthar| ri\b|poon hill|high camp/i.test(part), secs: 16 }));
          here = goal ?? here;
        }
        // A walk into a big city finishes by road
        if (mode === '' && /and (kathmandu|pokhara)$/i.test(s)) legs = [L('walk', 'The last walk', { from: start, to: ps.at(-2) ?? start, secs: 14 }), ...road('jeep', ps.at(-2) ?? start, to).slice(1)];
        const tail = legs.at(-1); if (tail.kind === 'walk' && !tail.summit && legs.length < 5 && to) legs.push(L(category === 'expedition' && alt > 4500 ? 'camp' : 'stay', `Night in ${name(to)}`, { at: to, time: 'evening' }));
      }
    }
    if (to) last = to;
    const sun = /sunrise/i.test(s) ? 'morning' : /sunset/i.test(s) ? 'evening' : null;
    return legs.map((l, k) => {
      const pts = [l.from, l.to?.name ? l.to : null, l.at].filter(Boolean), region = l.kind === 'bus' ? 'trishuli' : ['jet', 'buspark'].includes(l.kind) && !/Pokhara/.test(name(l.at)) ? 'kathmandu' : regionFor(l.at ? [l.at] : l.to?.name ? [l.to] : pts.length ? pts : [KTM()], home);
      return { time: l.kind === 'camp' || l.kind === 'stay' ? 'day' : undefined, ...(sun && { time: sun }), ...l, label: l.label[0].toUpperCase() + l.label.slice(1), region, alt: k === legs.length - 1 || l.kind === 'walk' ? alt : 0, from: inRegion(region, l.from) ? l.from : null, goal: inRegion(region, l.to?.name ? l.to : null) ? l.to : null, at: inRegion(region, l.at) ? l.at : null, seed: i * 7 + k + 3 };
    });
  });
}
