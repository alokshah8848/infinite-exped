import { Suspense, lazy, useDeferredValue, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CATEGORIES, api } from '../api.js';
import { dayLabels } from '../pages/Trip.jsx';
import { SCENES } from '../three/plan.js';
import { Notice } from '../ui.jsx';

const Route3D = lazy(() => import('../three/Route3D.jsx'));
const GRADES = ['Easy', 'Moderate', 'Challenging', 'Strenuous', 'Technical'];
let nextKey = 1;
// Timetables are typed as lines such as "08:00 Leave Namche".
const toLines = (a) => (a ?? []).map((x) => `${x.time} ${x.text}`.trim()).join('\n');
const toSlots = (s) => s.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const m = l.match(/^(\d{1,2}[:.]\d{2})\s+(.*)$/); return m ? { time: m[1].replace('.', ':').padStart(5, '0'), text: m[2] } : { time: '', text: l }; });
const newDay = (x = {}) => ({ title: '', detail: '', altitude: '', high: '', time: '', stay: '', meals: '', span: 1, distance: '', tip: '', scene: '', ...x, schedule: toLines(x.schedule), _k: nextKey++ });
const EMPTY = { title: '', slug: '', category: 'trek', region: '', summary: '', overview: '', duration: '', days: '', maxAltitude: '', grade: 'Moderate', season: '', groupSize: '', price: '', priceConfirmed: false, cover: null, gallery: [], videoUrl: '', highlights: [], includes: [], excludes: [], permits: [], routeNote: '', gettingThere: '', fitness: '', dailyRhythm: '', packing: [], safety: [], faqs: [], itinerary: [], featured: false, published: false, order: 100 };

function PhotoPicker({ label, onDone }) {
  const [state, setState] = useState({});
  async function pick(e) {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    const body = new FormData(); body.append('image', file); setState({ busy: true });
    try { const { url } = await api('/admin/uploads', { method: 'POST', body }); onDone({ url, alt: '', credit: '', license: '', source: '' }); setState({}); } catch (x) { setState({ error: x.message }); }
  }
  return <div><label className="btn quiet file">{state.busy ? 'Uploading' : label}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={pick} /></label>{state.error && <p className="error" role="alert">{state.error}</p>}</div>;
}

export default function TripEditor() {
  const { id } = useParams(), isNew = id === 'new', nav = useNavigate();
  const [t, setT] = useState(null), [status, setStatus] = useState({}), [day, setDay] = useState(0), [ask, setAsk] = useState(false);
  const dirty = useRef(false);
  useEffect(() => {
    setStatus({}); setAsk(false); setDay(0); dirty.current = false;
    if (isNew) return setT({ ...EMPTY });
    setT(null);
    api(`/admin/trips/${id}`).then((x) => setT({ ...EMPTY, ...x, dailyRhythm: toLines(x.dailyRhythm), itinerary: x.itinerary.map(newDay) }), (e) => setStatus({ load: e.message }));
  }, [id, isNew]);
  useEffect(() => { const warn = (e) => { if (dirty.current) e.preventDefault(); }; addEventListener('beforeunload', warn); return () => removeEventListener('beforeunload', warn); }, []);
  const route = useDeferredValue(t?.itinerary);
  if (status.load) return <Notice action={<Link className="btn quiet" to="/admin/trips">Back to trips</Link>}>{status.load}</Notice>;
  if (!t) return null;

  const put = (x) => { dirty.current = true; setStatus({}); setT((o) => ({ ...o, ...x })); };
  const setDays = (itinerary) => {
    const alts = itinerary.flatMap((d) => [+d.altitude || 0, +d.high || 0]), n = itinerary.reduce((a, d) => a + (+d.span || 1), 0);
    put({ itinerary, maxAltitude: Math.max(0, ...alts) || '', ...(t.category !== 'activity' && { days: n || '', duration: n ? `${n} ${n === 1 ? 'day' : 'days'}` : '' }) });
  };
  const edit = (i, x) => setDays(t.itinerary.map((d, k) => (k === i ? { ...d, ...x } : d)));
  const move = (i, by) => { const a = [...t.itinerary], [d] = a.splice(i, 1); a.splice(i + by, 0, d); setDays(a); setDay(i + by); };
  const add = () => { const last = t.itinerary.at(-1); setDays([...t.itinerary, newDay({ altitude: last?.altitude ?? '', stay: last?.stay ?? '', meals: last?.meals ?? '' })]); setDay(t.itinerary.length); };

  async function save(published) {
    setStatus({ busy: true });
    const num = (v) => (v === '' || v == null ? null : Number(v));
    const { _id, __v, createdAt, updatedAt, ...rest } = t;
    const body = { ...rest, published, cover: t.cover ?? undefined, days: num(t.days), maxAltitude: num(t.maxAltitude), price: num(t.price), order: num(t.order), dailyRhythm: toSlots(t.dailyRhythm), itinerary: t.itinerary.map(({ _k, ...d }) => ({ ...d, altitude: num(d.altitude), high: num(d.high), distance: num(d.distance), span: num(d.span) || 1, schedule: toSlots(d.schedule) })) };
    try {
      const s = await api(isNew ? '/admin/trips' : `/admin/trips/${id}`, { method: isNew ? 'POST' : 'PUT', body });
      dirty.current = false;
      if (isNew) nav(`/admin/trips/${s._id}`, { replace: true });
      else { setT((o) => ({ ...o, slug: s.slug, published: s.published })); setStatus({ ok: published ? 'Published. The site is up to date.' : 'Saved as a draft. It is hidden on the site.' }); }
    } catch (e) {
      const m = e.field?.match(/^itinerary\.(\d+)/);
      if (m) setDay(+m[1]);
      setStatus({ error: m ? `Stage ${+m[1] + 1}: ${e.message}` : e.message });
    }
  }
  async function remove() { try { await api(`/admin/trips/${id}`, { method: 'DELETE' }); dirty.current = false; nav('/admin/trips'); } catch (e) { setStatus({ error: e.message }); } }

  const F = (k, label, props = {}) => <label>{label}<input value={t[k] ?? ''} onChange={(e) => put({ [k]: e.target.value })} {...props} /></label>;
  const L = (k, label) => <label>{label}<textarea rows={5} value={t[k].join('\n')} onChange={(e) => put({ [k]: e.target.value.split('\n') })} /><small>One per line</small></label>;
  const A = (k, label, hint, rows = 3) => <label>{label}<textarea rows={rows} value={t[k] ?? ''} onChange={(e) => put({ [k]: e.target.value })} />{hint && <small>{hint}</small>}</label>;
  const item = (k, i, x) => put({ [k]: t[k].map((v, n) => (n === i ? { ...v, ...x } : v)) }), drop = (k, i) => put({ [k]: t[k].filter((_, n) => n !== i) });
  const labels = dayLabels(t.itinerary.map((d) => ({ span: +d.span || 1 })));
  const show3D = route?.some((d) => d.title);

  return (
    <div className="editor">
      <div className="bar"><h1>{isNew ? 'Add trip' : t.title || 'Untitled trip'}</h1>{!isNew && t.published && <a className="btn quiet" href={`/trips/${t.slug}`} target="_blank" rel="noreferrer">View on site</a>}</div>

      <section><h2>Basics</h2>
        {F('title', 'Title', { maxLength: 120 })}
        <div className="three"><label>Type<select value={t.category} onChange={(e) => put({ category: e.target.value })}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.one}</option>)}</select></label>
          {t.category === 'tour' && <label>Tours menu<select value={t.tourType || 'cultural'} onChange={(e) => put({ tourType: e.target.value })}><option value="cultural">Cultural</option><option value="other">Others</option></select></label>}
          <label>Grade<select value={t.grade ?? ''} onChange={(e) => put({ grade: e.target.value })}>{GRADES.map((g) => <option key={g}>{g}</option>)}</select></label>{F('region', 'Region')}</div>
        <label>Short summary<textarea rows={2} maxLength={400} value={t.summary} onChange={(e) => put({ summary: e.target.value })} /><small>Shown on cards and at the top of the trip page</small></label>
        <label>Overview<textarea rows={5} value={t.overview} onChange={(e) => put({ overview: e.target.value })} /></label>
        <div className="three">{F('season', 'Best season')}{F('groupSize', 'Group size', { placeholder: '2 to 12' })}{F('duration', 'Length shown', { placeholder: 'Half day' })}</div>
        <div className="three">{F('price', 'Price per person, US$', { type: 'number', min: 0, inputMode: 'numeric' })}{F('order', 'Position in list', { type: 'number', min: 0, inputMode: 'numeric' })}{F('slug', 'Web address', { placeholder: 'Made from the title' })}</div>
        <label className="check"><input type="checkbox" checked={t.priceConfirmed} onChange={(e) => put({ priceConfirmed: e.target.checked })} />Price is confirmed (removes the &ldquo;sample price&rdquo; label on the site)</label>
      </section>

      <section><h2>Itinerary</h2>
        {show3D ? <div className="mini3d"><Suspense fallback={null}><Route3D days={route} active={Math.min(day, route.length - 1)} category={t.category} trip={t.title} /></Suspense></div>
          : <p className="muted">Add a stage with a title to see its 3D scene here.</p>}
        <ol className="stages">{t.itinerary.map((d, i) => (
          <li key={d._k} className={i === day ? 'on' : ''}>
            <div className="stage-head"><button type="button" className="grow" aria-expanded={i === day} onClick={() => setDay(i === day ? -1 : i)}><span>{labels[i]}</span><strong>{d.title || 'Untitled stage'}</strong></button>
              <button type="button" className="mini" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${labels[i]} up`}>&#8593;</button>
              <button type="button" className="mini" disabled={i === t.itinerary.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${labels[i]} down`}>&#8595;</button></div>
            {i === day && <div className="stage-body">
              <label>Title<input value={d.title} onChange={(e) => edit(i, { title: e.target.value })} placeholder="Namche to Tengboche" /></label>
              <label>What happens<textarea rows={3} value={d.detail} onChange={(e) => edit(i, { detail: e.target.value })} /></label>
              <div className="three"><label>Sleeping altitude, m<input type="number" min="0" max="8849" inputMode="numeric" value={d.altitude ?? ''} onChange={(e) => edit(i, { altitude: e.target.value })} /></label>
                <label>Highest point, m<input type="number" min="0" max="8849" inputMode="numeric" value={d.high ?? ''} onChange={(e) => edit(i, { high: e.target.value })} /></label>
                <label>Lasts, days<input type="number" min="1" max="60" inputMode="numeric" value={d.span} onChange={(e) => edit(i, { span: e.target.value })} /></label></div>
              <div className="three"><label>Time<input value={d.time} onChange={(e) => edit(i, { time: e.target.value })} placeholder="5 to 6 hours" /></label><label>Distance on foot, km<input type="number" min="0" max="1000" step="0.1" inputMode="decimal" value={d.distance ?? ''} onChange={(e) => edit(i, { distance: e.target.value })} /></label><label>Stay<input value={d.stay} onChange={(e) => edit(i, { stay: e.target.value })} placeholder="Teahouse" /></label><label>Meals<input value={d.meals} onChange={(e) => edit(i, { meals: e.target.value })} /></label></div>
              <label>Times of the day<textarea rows={5} value={d.schedule} onChange={(e) => edit(i, { schedule: e.target.value })} placeholder={'08:00 Leave Namche\n12:00 Lunch by the river'} /><small>One per line, starting with the time</small></label>
              <label>Good to know<input value={d.tip ?? ''} maxLength={500} onChange={(e) => edit(i, { tip: e.target.value })} /></label>
              <label>3D scene<select value={d.scene ?? ''} onChange={(e) => edit(i, { scene: e.target.value })}><option value="">Choose from the title</option>{Object.entries(SCENES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><small>The title also sets the place, for example &ldquo;Drive to Pokhara&rdquo;</small></label>
              <button type="button" className="btn danger" onClick={() => { setDays(t.itinerary.filter((_, k) => k !== i)); setDay(-1); }}>Remove stage</button></div>}
          </li>))}</ol>
        <button type="button" className="btn quiet" onClick={add}>Add stage</button>
      </section>

      <section><h2>Photos and video</h2>
        <div className="photos">{t.cover?.url ? <figure><img src={t.cover.url} alt="" /><figcaption>Cover<input aria-label="Describe the cover photo" placeholder="Describe the photo" value={t.cover.alt ?? ''} onChange={(e) => put({ cover: { ...t.cover, alt: e.target.value } })} /></figcaption></figure> : <p className="muted">No cover photo yet.</p>}
          {t.gallery.map((p, i) => <figure key={p.url}><img src={p.url} alt="" /><figcaption><input aria-label={`Describe photo ${i + 1}`} placeholder="Describe the photo" value={p.alt ?? ''} onChange={(e) => put({ gallery: t.gallery.map((x, k) => (k === i ? { ...x, alt: e.target.value } : x)) })} /><button type="button" className="link" onClick={() => put({ gallery: t.gallery.filter((_, k) => k !== i) })}>Remove photo</button></figcaption></figure>)}</div>
        <div className="actions"><PhotoPicker label={t.cover?.url ? 'Replace cover' : 'Add cover'} onDone={(cover) => put({ cover })} /><PhotoPicker label="Add photo" onDone={(p) => put({ gallery: [...t.gallery, p] })} /></div>
        {F('videoUrl', 'YouTube or Vimeo link', { type: 'url', placeholder: 'https://' })}
      </section>

      <section><h2>Route update</h2>{A('routeNote', 'Notice shown at the top of the trip page', 'Use it for closed roads, changed trailheads or weather damage. Leave it empty to hide it.')}</section>

      <section><h2>Before they go</h2>
        <div className="pair">{A('fitness', 'How fit they need to be', '', 5)}{A('gettingThere', 'Getting there', '', 5)}{A('dailyRhythm', 'A normal day', 'One per line, starting with the time', 6)}{L('safety', 'Staying safe')}</div>
      </section>

      <section><h2>What to carry</h2><p className="muted">Name a group &ldquo;Must carry&rdquo; to highlight it on the site.</p>
        <div className="pair">{t.packing.map((g, i) => <div key={i} className="block"><label>Group name<input value={g.group} maxLength={80} onChange={(e) => item('packing', i, { group: e.target.value })} /></label><label>Items<textarea rows={6} value={g.items.join('\n')} onChange={(e) => item('packing', i, { items: e.target.value.split('\n') })} /><small>One per line</small></label><button type="button" className="link" onClick={() => drop('packing', i)}>Remove group</button></div>)}</div>
        <button type="button" className="btn quiet" onClick={() => put({ packing: [...t.packing, { group: '', items: [] }] })}>Add group</button>
      </section>

      <section><h2>Questions people ask</h2>
        {t.faqs.map((f, i) => <div key={i} className="block"><label>Question<input value={f.q} maxLength={200} onChange={(e) => item('faqs', i, { q: e.target.value })} /></label><label>Answer<textarea rows={2} value={f.a} maxLength={1000} onChange={(e) => item('faqs', i, { a: e.target.value })} /></label><button type="button" className="link" onClick={() => drop('faqs', i)}>Remove question</button></div>)}
        <button type="button" className="btn quiet" onClick={() => put({ faqs: [...t.faqs, { q: '', a: '' }] })}>Add question</button>
      </section>

      <section><h2>Details</h2><div className="pair">{L('highlights', 'Highlights')}{L('permits', 'Permits and entry')}{L('includes', 'Included')}{L('excludes', 'Not included')}</div></section>

      {!isNew && <section><h2>Delete trip</h2>{ask ? <div className="actions"><p>Delete &ldquo;{t.title}&rdquo; for good? This cannot be undone.</p><button className="btn danger" onClick={remove}>Delete trip</button><button className="btn quiet" onClick={() => setAsk(false)}>Keep trip</button></div> : <button className="btn danger" onClick={() => setAsk(true)}>Delete trip</button>}</section>}

      <div className="savebar"><p role="status" className={status.error ? 'error' : 'ok'}>{status.error ?? status.ok ?? ''}</p>
        <button className="btn quiet" disabled={status.busy} onClick={() => save(false)}>{t.published ? 'Unpublish' : 'Save draft'}</button><button className="btn" disabled={status.busy} onClick={() => save(true)}>{t.published ? 'Save changes' : 'Publish'}</button></div>
    </div>);
}
