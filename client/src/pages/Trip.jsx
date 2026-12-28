import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { metres, useApi, useTitle } from '../api.js';
import { has, tr } from '../i18n/index.js';
import { EnquiryForm, Footer, Notice, Price } from '../ui.jsx';

const Route3D = lazy(() => import('../three/Route3D.jsx'));

function embed(url) {
  const yt = url?.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/), vm = url?.match(/vimeo\.com\/(\d+)/);
  return yt ? `https://www.youtube-nocookie.com/embed/${yt[1]}` : vm ? `https://player.vimeo.com/video/${vm[1]}` : null;
}
export function dayLabels(itinerary) {
  let n = 1;
  return itinerary.map((d) => { const a = n, b = n + (d.span || 1) - 1; n = b + 1; return a === b ? tr('Day {n}', { n: a }) : tr('Days {a} to {b}', { a, b }); });
}

// Ticks are kept on the visitor's own device.
function Packing({ slug, groups }) {
  const key = `packing:${slug}`;
  const [done, setDone] = useState(() => { try { return new Set(JSON.parse(localStorage.getItem(key)) ?? []); } catch { return new Set(); } });
  const save = (next) => { setDone(next); try { localStorage.setItem(key, JSON.stringify([...next])); } catch { /* private mode: ticks last until the page closes */ } };
  const all = groups.flatMap((g) => g.items.map((x) => `${g.group}: ${x}`)), n = all.filter((x) => done.has(x)).length;
  const toggle = (id) => { const next = new Set(done); next.has(id) ? next.delete(id) : next.add(id); save(next); };
  return (
    <section className="pack" id="pack">
      <div className="pack-head"><h2>{tr('What to carry')}</h2><p role="status">{tr('{n} of {total} packed', { n, total: all.length })}</p>
        <div className="actions"><button className="btn quiet" onClick={() => print()}>{tr('Print this trip')}</button>{n > 0 && <button className="btn quiet" onClick={() => save(new Set())}>{tr('Clear ticks')}</button>}</div></div>
      <div className="pack-groups">{groups.map((g) => (
        <fieldset key={g.group} className={/^must carry/i.test(g.group) ? 'must' : ''}><legend>{tr(g.group)}</legend>
          {g.items.map((x) => { const id = `${g.group}: ${x}`; return <label key={x} className="tick"><input type="checkbox" checked={done.has(id)} onChange={() => toggle(id)} /><span>{tr(x)}</span></label>; })}
        </fieldset>))}</div>
    </section>);
}
// Marks text that is still in English on a Nepali or Hindi page, for screen readers
const own = (s) => (has(s) ? undefined : 'en');
const Slots = ({ list }) => <ol className="slots">{list.map((x, i) => <li key={i}><time>{x.time}</time><span lang={own(x.text)}>{tr(x.text)}</span></li>)}</ol>;

// Trips that pass one of the 360 viewpoints
const TOURS = { 'everest-base-camp-trek': 'kala-patthar', 'everest-three-passes-trek': 'kala-patthar', 'gokyo-lakes-trek': 'gokyo-ri', 'island-peak-climb': 'island-peak', 'ama-dablam-expedition': 'ama-dablam' };

export default function Trip() {
  const { slug } = useParams(), { hash } = useLocation();
  const { data: t, error } = useApi(`/trips/${slug}`);
  const [active, setActive] = useState(0), [all, setAll] = useState(false);
  const speech = useTitle(t?.title);
  useEffect(() => { setActive(0); setAll(false); }, [slug]);
  useEffect(() => { if (t && hash) document.getElementById(hash.slice(1))?.scrollIntoView(); }, [t, hash]);
  const days = t?.itinerary ?? [];
  const labels = useMemo(() => dayLabels(days), [days, speech]);
  if (error) return <main className="page"><Notice action={<Link className="btn quiet" to="/trips">{tr('See all trips')}</Link>}>{tr(error.message)}</Notice></main>;
  if (!t) return <main className="page" aria-busy="true" />;
  const steps = t.category === 'activity' && t.days == null, km = t.category === 'expedition' ? 0 : Math.round(days.reduce((n, x) => n + (x.distance || 0), 0)), video = embed(t.videoUrl), d = days[active];
  const facts = [['Length', tr(t.duration)], ['Highest point', !steps && metres(t.maxAltitude)], ['Grade', tr(t.grade)], ['On foot', !steps && km > 0 && tr('about {n} km', { n: km })], ['Season', tr(t.season)], ['Group', t.groupSize && tr('{n} people', { n: tr(t.groupSize) })]].filter(([, v]) => v);
  const label = (i) => (steps ? tr('Step {n}', { n: i + 1 }) : labels[i]);
  return (<>
    <main className="page trip">
      <div className="trip-hero">
        {t.cover?.url && <img src={t.cover.url} alt={t.cover.alt ?? ''} />}{/^example photo/i.test(t.cover?.alt ?? '') && <span className="example">{tr('Example photo')}</span>}
        <div className="trip-title"><h1>{tr(t.title)}</h1><p>{tr(t.summary)}</p></div>
      </div>
      <dl className="facts">{facts.map(([k, v]) => <div key={k}><dt>{tr(k)}</dt><dd>{v}</dd></div>)}</dl>
      {t.routeNote && <div className="route-note" role="note"><h2>{tr('Route update')}</h2><p lang={own(t.routeNote)}>{tr(t.routeNote)}</p></div>}
      <nav className="jump" aria-label={tr('On this page')}>{[['itinerary', 'Itinerary', days.length], ['pack', 'What to carry', t.packing?.length], ['ready', 'Fitness and travel', t.fitness || t.gettingThere], ['safety', 'Safety', t.safety?.length], ['included', 'What is included', t.includes?.length], ['faqs', 'Questions', t.faqs?.length], ['enquire', 'Ask about this trip', 1]].filter((x) => x[2]).map(([id, l]) => <a key={id} href={`#${id}`}>{tr(l)}</a>)}</nav>
      <div className="split">
        <div className="lead"><p lang={own(t.overview)}>{tr(t.overview)}</p></div>
        {t.highlights?.length > 0 && <ul className="ticks">{t.highlights.map((h) => <li key={h}>{tr(h)}</li>)}</ul>}
      </div>

      {days.length > 0 && (
        <section className="route" id="itinerary" aria-label={tr('Itinerary')}>
          <div className="route-view">
            <Suspense fallback={<div className="world" />}><Route3D days={days} active={active} category={t.category} trip={t.title} /></Suspense>
            {TOURS[t.slug] && <Link className="route-tour" to={`/tour?from=${TOURS[t.slug]}`}>{tr('Look around in 360°')}</Link>}
            <div className="route-now" aria-live="polite">
              <button className="round" onClick={() => setActive(active - 1)} disabled={active === 0} aria-label={tr('Previous stage')}>&#8249;</button>
              <p><strong>{label(active)}</strong><span>{tr(d.title)}</span></p>
              <button className="round" onClick={() => setActive(active + 1)} disabled={active === days.length - 1} aria-label={tr('Next stage')}>&#8250;</button>
            </div>
          </div>
          <div className="route-list">
            <div className="route-head"><h2>{tr(steps ? 'How it goes' : 'Day by day')}</h2><button className="btn quiet" aria-pressed={all} onClick={() => setAll(!all)}>{tr(all ? 'Show one at a time' : 'Open all with times')}</button></div>
            {!has(days[0].detail) && <p className="muted">{tr('The day-by-day details are in English for now.')}</p>}
            <ol>{days.map((x, i) => (
              <li key={i} className={i === active || all ? 'on' : ''}>
                <button aria-expanded={i === active || all} onClick={() => setActive(i)}><span className="day-n">{label(i)}</span><span className="day-t">{tr(x.title)}</span><span className="day-a">{metres(x.altitude)}</span></button>
                {(i === active || all) && <div className="day-body"><p lang={own(x.detail)}>{tr(x.detail)}</p>{x.schedule?.length > 0 && <Slots list={x.schedule} />}{x.tip && <p className="tip"><strong>{tr('Good to know:')} </strong><span lang={own(x.tip)}>{tr(x.tip)}</span></p>}<dl>{[['Time', x.time && tr(x.time)], ['Distance', x.distance && tr('about {n} km', { n: x.distance })], ['High point', x.high > x.altitude && metres(x.high)], ['Stay', x.stay !== 'None' && tr(x.stay)], ['Meals', x.meals !== 'None' && tr(x.meals)]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{tr(k)}</dt><dd>{v}</dd></div>)}</dl></div>}
              </li>))}</ol>
            <p className="muted scene-hint">{tr('The 3D scenes use real terrain, or a similar area where we have no map of the place. Paths, buildings and vehicles are illustrations. Do not use them to find your way.')}</p>
          </div>
        </section>)}

      {t.dailyRhythm?.length > 0 && <section className="rhythm"><div><h2>{tr('A normal day')}</h2><p>{tr('Times shift with the weather, the season and how the group feels. Your guide confirms them each evening.')}</p></div><Slots list={t.dailyRhythm} /></section>}
      {t.packing?.length > 0 && <Packing key={t.slug} slug={t.slug} groups={t.packing} />}
      {(t.fitness || t.gettingThere) && <section className="ready" id="ready">{t.fitness && <div><h2>{tr('How fit you need to be')}</h2><p lang={own(t.fitness)}>{tr(t.fitness)}</p></div>}{t.gettingThere && <div><h2>{tr('Getting there')}</h2><p lang={own(t.gettingThere)}>{tr(t.gettingThere)}</p></div>}</section>}

      {video && <div className="video"><iframe src={video} title={tr('Video of {title}', { title: tr(t.title) })} loading="lazy" allow="fullscreen; picture-in-picture" allowFullScreen /></div>}
      {t.gallery?.length > 0 && <div className={`gallery n${Math.min(3, t.gallery.length)}`}>{t.gallery.map((p) => <figure key={p.url}><img src={p.url} alt={p.alt ?? ''} loading="lazy" /></figure>)}</div>}

      {t.safety?.length > 0 && <section className="safety" id="safety"><h2>{tr('Staying safe')}</h2><ul>{t.safety.map((x) => <li key={x} lang={own(x)}>{tr(x)}</li>)}</ul></section>}
      <section className="lists" id="included">
        {[['Included', t.includes], ['Not included', t.excludes], ['Permits and entry', t.permits]].map(([h, l]) => l?.length > 0 && <div key={h}><h2>{tr(h)}</h2><ul>{l.map((x) => <li key={x}>{tr(x)}</li>)}</ul></div>)}
      </section>
      {t.faqs?.length > 0 && <section className="faqs" id="faqs"><h2>{tr('Questions people ask')}</h2>{t.faqs.map((f) => <details key={f.q} lang={own(f.a)}><summary>{tr(f.q)}</summary><p>{tr(f.a)}</p></details>)}</section>}
      <section className="ask" id="enquire"><div><h2>{tr('Ask about this trip')}</h2><p><Price trip={t} /></p><p>{tr('Dates, group size and route can all change to suit you.')}</p></div><EnquiryForm trip={t.title} /></section>
    </main>
    <div className="stickybar"><Price trip={t} /><a className="btn" href="#enquire">{tr('Ask about this trip')}</a></div>
    <Footer />
  </>);
}
