import { Link, useSearchParams } from 'react-router-dom';
import { CATEGORIES, TOURS, tourKind, monthsAway, metres, useApi, useTitle } from '../api.js';
import { tr } from '../i18n/index.js';
import { Footer, Notice, Price } from '../ui.jsx';

const INTRO = {
  religious: 'Hindu and Buddhist pilgrimages, with time for prayer, and vegetarian meals on request. Most can go at a gentle pace for older family members.',
  seasonal: 'Festivals, rides, wellness and art trips that only run at one time of year. Festival dates follow the lunar calendar, so we confirm them for you. The next ones come first.',
  tour: 'Temples, culture, wildlife and hill towns by road and air, with a private vehicle and a local guide.',
  cultural: 'Old royal cities, living crafts and the places where great stories began, with a local guide.',
  other: 'Wildlife, tea gardens, lakes and mixed trips that show you a bit of everything.',
};
function Card({ t }) {
  return (
    <Link to={`/trips/${t.slug}`} className="trip-card">
      {t.cover?.url ? <img src={t.cover.url} alt={t.cover.alt ?? ''} loading="lazy" /> : <span className="no-photo" />}
      <h2>{tr(t.title)}</h2>
      <p>{tr(t.summary)}</p>
      <span className="trip-meta"><span>{tr(t.duration)}</span>{t.category === 'seasonal' ? <span>{tr(t.season)}</span> : t.category !== 'activity' && t.maxAltitude && <span>{metres(t.maxAltitude)}</span>}{t.grade && <span>{tr(t.grade)}</span>}<Price trip={t} /></span>
    </Link>);
}

export default function Trips() {
  const [params, setParams] = useSearchParams();
  const cat = CATEGORIES.find((c) => c.id === params.get('category')), sort = params.get('sort') ?? '';
  // Tours cover religious, cultural and other tours, with a second row of buttons to narrow them down
  const tours = ['tour', 'religious'].includes(cat?.id), kind = !tours ? null : cat.id === 'religious' ? TOURS[0] : TOURS.find((k) => k.id === params.get('kind'));
  const name = kind?.title ?? cat?.name ?? 'All trips';
  useTitle(name);
  const { data, error, reload } = useApi('/trips');
  const set = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); if (k === 'category') p.delete('kind'); setParams(p, { replace: true }); };
  const shown = data?.filter((t) => !cat || (tours ? tourKind(t) && (!kind || tourKind(t) === kind.id) : t.category === cat.id));
  if (shown && cat?.id === 'seasonal' && !sort) shown.sort((a, b) => monthsAway(a.season) - monthsAway(b.season)); // what comes next, first
  if (shown && sort) shown.sort((a, b) => (a[sort] ?? 1e9) - (b[sort] ?? 1e9));
  return (<>
    <main className="page">
      <h1>{tr(name)}</h1>
      {INTRO[kind?.id ?? cat?.id] && <p className="list-intro">{tr(INTRO[kind?.id ?? cat?.id])}</p>}
      <div className="filters">
        <div className="chips" role="group" aria-label={tr('Type of trip')}>
          <button aria-pressed={!cat} onClick={() => set('category')}>{tr('All')}</button>
          {CATEGORIES.filter((c) => c.id !== 'religious').map((c) => <button key={c.id} aria-pressed={c.id === 'tour' ? tours : cat?.id === c.id} onClick={() => set('category', c.id)}>{tr(c.name)}</button>)}
        </div>
        <label className="sort">{tr('Sort by')}<select value={sort} onChange={(e) => set('sort', e.target.value)}><option value="">{tr('Our order')}</option><option value="days">{tr('Shortest first')}</option><option value="maxAltitude">{tr('Lowest first')}</option><option value="price">{tr('Price, low to high')}</option></select></label>
      </div>
      {tours && <nav className="chips subchips" aria-label={tr('Type of tour')}><Link to="/trips?category=tour" replace aria-current={!kind ? 'page' : undefined}>{tr('All tours')}</Link>{TOURS.map((k) => <Link key={k.id} to={k.to} replace aria-current={kind?.id === k.id ? 'page' : undefined}>{tr(k.name)}</Link>)}</nav>}
      {error && <Notice action={<button className="btn quiet" onClick={reload}>{tr('Try again')}</button>}>{tr(error.message)}</Notice>}
      {shown?.length === 0 && <Notice action={<Link className="btn quiet" to="/contact">{tr('Ask us')}</Link>}>{tr('No trips listed here yet. Tell us what you have in mind and we can plan it.')}</Notice>}
      <div className="trip-grid">{shown?.map((t) => <Card key={t._id} t={t} />)}</div>
    </main><Footer />
  </>);
}
