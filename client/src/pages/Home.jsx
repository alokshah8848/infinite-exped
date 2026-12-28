import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { metres, monthsAway, useApi, useTitle } from '../api.js';
import { tr } from '../i18n/index.js';
import { EnquiryForm, Footer, TripRow } from '../ui.jsx';

const MountainScene = lazy(() => import('../three/MountainScene.jsx'));

// Each section sits at a point on the trail (u) and a height (alt).
const STOPS = [
  { id: 'summit', name: 'Summit', u: 0, alt: 8849 },
  { id: 'expeditions', name: 'Expeditions', u: 0.205, alt: 6812 },
  { id: 'treks', name: 'Treks', u: 0.45, alt: 5364 },
  { id: 'religious', name: 'Religious tours', u: 0.54, alt: 3710 },
  { id: 'how', name: 'How it works', u: 0.622, alt: 3440 },
  { id: 'seasonal', name: 'Seasonal events', u: 0.7, alt: 2860 },
  { id: 'activities', name: 'Activities', u: 0.79, alt: 1592 },
  { id: 'tours', name: 'Tours', u: 0.9, alt: 1350 },
  { id: 'plan', name: 'Plan a trip', u: 1, alt: 820 },
];
const interp = (xs, ys, x) => {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1] || 1);
  return ys.at(-1);
};

class SceneGuard extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <img className="scene-fallback" src="/photos/everest_1.jpg" alt="" /> : this.props.children; }
}

function Panel({ stop, title, children }) {
  return <section id={stop} className="stop"><div className="panel"><h2>{tr(title)}</h2>{children}</div></section>;
}

export default function Home() {
  useTitle();
  const { data: trips, error } = useApi('/trips');
  const target = useRef(0), altRef = useRef(), dot = useRef();
  const [active, setActive] = useState(0);
  const device = useMemo(() => ({
    low: matchMedia('(max-width: 820px), (pointer: coarse)').matches,
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
    webgl: (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })(),
  }), []);

  useEffect(() => {
    let marks = [];
    const read = () => { target.current = interp(marks, STOPS.map((s) => s.u), scrollY); };
    const measure = () => {
      if (!document.getElementById(STOPS.at(-1).id)) return; // the page is being left
      const max = document.documentElement.scrollHeight - innerHeight;
      marks = STOPS.map((s, i) => {
        if (i === 0) return 0;
        const r = document.getElementById(s.id).getBoundingClientRect();
        return Math.min(max, r.top + scrollY + Math.max(0, (r.height - innerHeight) / 2));
      });
      read();
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(document.body);
    addEventListener('scroll', read, { passive: true }); addEventListener('resize', measure);
    return () => { ro.disconnect(); removeEventListener('scroll', read); removeEventListener('resize', measure); };
  }, []);

  const onProgress = useCallback((u) => {
    const alt = Math.round(interp(STOPS.map((s) => s.u), STOPS.map((s) => s.alt), u));
    if (altRef.current) altRef.current.textContent = metres(alt);
    const i = STOPS.reduce((b, s, k) => (Math.abs(s.u - u) < Math.abs(STOPS[b].u - u) ? k : b), 0);
    if (dot.current) dot.current.style.transform = `translateY(${interp(STOPS.map((s) => s.u), STOPS.map((_, k) => k), u) * 36}px)`;
    setActive(i);
  }, []);

  // Seasonal events start with whatever comes next in the year
  const list = (category) => trips?.filter((t) => t.category === category).sort((a, b) => (category === 'seasonal' ? monthsAway(a.season) - monthsAway(b.season) : 0)).slice(0, 3).map((t) => <TripRow key={t._id} trip={t} />);
  const block = (category, all) => (<>
    <div className="trip-rows">{error ? <p className="muted">{tr('Trips did not load. Refresh the page to try again.')}</p> : list(category)}</div>
    <Link className="btn quiet" to={`/trips?category=${category}`}>{tr(all)}</Link>
  </>);

  return (
    <main className="home">
      <div className="scene" aria-hidden="true">
        {device.webgl ? <SceneGuard><Suspense fallback={null}><MountainScene target={target} onProgress={onProgress} low={device.low} calm={device.calm} /></Suspense></SceneGuard> : <img className="scene-fallback" src="/photos/everest_1.jpg" alt="" />}
      </div>

      <nav className="gauge" aria-label={tr('Sections by height')}>
        <p className="gauge-now"><strong ref={altRef}>{metres(8849)}</strong><span>{tr(STOPS[active].name)}</span></p>
        <ol><i ref={dot} />{STOPS.map((s, i) => <li key={s.id}><a href={`#${s.id}`} aria-current={i === active ? 'true' : undefined}>{tr(s.name)}</a></li>)}</ol>
      </nav>

      <section id="summit" className="stop hero">
        <div className="hero-copy"><h1>{tr('Start at the top. We’ll walk you down.').match(/[^.।]+[.।]?\s*/g).map((x) => <span key={x}>{x}</span>)}</h1>
        <p>{tr('Infinite Exped runs expeditions, treks, tours and outdoor adventures in Nepal. Scroll to come down the mountain and see what happens at each height.')}</p>
        <div className="actions"><a className="btn" href="#expeditions">{tr('Start walking')}</a><Link className="btn quiet" to="/tour">{tr('Look around in 360°')}</Link></div>
        <p className="note">{tr('Bistari, bistari. Slowly, slowly.')}</p></div>
      </section>

      <Panel stop="expeditions" title="Climb a Himalayan peak">
        <p>{tr('From a first 6,000 m summit to the steep ridge of Ama Dablam. Every climb includes acclimatisation days and time to wait for weather.')}</p>
        {block('expedition', 'See all expeditions')}
      </Panel>
      <Panel stop="treks" title="Walk to base camp">
        <p>{tr('Days on the trail, nights in teahouses, and the big peaks right in front of you.')}</p>
        {block('trek', 'See all treks')}
      </Panel>
      <Panel stop="religious" title="Travel for prayer">
        <p>{tr('Muktinath sits at 3,710 m, about this height. We also go to Pashupatinath, Manakamana, Pathibhara, Halesi and the great Buddhist sites. Most of these trips can go at a gentle pace for older family members.')}</p>
        {block('religious', 'See all religious tours')}
      </Panel>
      <Panel stop="how" title="How a trip comes together">
        <ol className="steps">
          <li><strong>{tr('Tell us your idea')}</strong><span>{tr('Your dates, your group and how much you have walked or climbed before.')}</span></li>
          <li><strong>{tr('We shape the itinerary')}</strong><span>{tr('You get a day-by-day plan with heights, walking hours and a full price.')}</span></li>
          <li><strong>{tr('We sort the paperwork')}</strong><span>{tr('Permits, flights and rooms are arranged before you land.')}</span></li>
          <li><strong>{tr('You walk')}</strong><span>{tr('A guide sets the pace, and rest days are part of the plan.')}</span></li>
        </ol>
        <Link className="btn quiet" to="/guide">{tr('Read the travel guide')}</Link>
      </Panel>
      <Panel stop="seasonal" title="Come for the season">
        <p>{tr('Bike rides in spring, rice planting in the rain, lamps in autumn and quiet wellness hikes in winter. These come round once a year. Here is what is next.')}</p>
        {block('seasonal', 'See the whole year')}
      </Panel>
      <Panel stop="activities" title="Outdoors for a day or a weekend">
        <p>{tr('Raft a river, climb real rock, watch a film from your tent, or fly over Phewa Lake. No long trek needed.')}</p>
        {block('activity', 'See all activities')}
      </Panel>
      <Panel stop="tours" title="See the valleys by road">
        <p>{tr('Old royal squares, the temples of Janakpur, the Buddha’s birthplace and jungle lodges, with a driver and guide.')}</p>
        {block('tour', 'See all tours')}
      </Panel>
      <Panel stop="plan" title="Sit down, tell us your plan">
        <EnquiryForm />
      </Panel>
      <Footer />
    </main>
  );
}
