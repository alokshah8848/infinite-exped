import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CATEGORIES, api, useApi } from '../api.js';
import { Notice } from '../ui.jsx';

function PriceRow({ trip, onSaved, onDirty }) {
  const [price, setPrice] = useState(trip.price ?? ''), [ok, setOk] = useState(!!trip.priceConfirmed), [state, setState] = useState({});
  const changed = String(price) !== String(trip.price ?? '') || (price !== '' && ok !== !!trip.priceConfirmed);
  useEffect(() => { onDirty(trip._id, changed); return () => onDirty(trip._id, false); }, [changed]);
  async function save(e) {
    e.preventDefault(); setState({ busy: true });
    try { const t = await api(`/admin/trips/${trip._id}/price`, { method: 'PATCH', body: { price: price === '' ? null : Number(price), priceConfirmed: price !== '' && ok } }); setPrice(t.price ?? ''); setOk(!!t.priceConfirmed); onSaved(t); setState({ ok: true }); }
    catch (x) { setState({ error: x.message }); }
  }
  const edit = (f) => (v) => { f(v); setState({}); };
  return (
    <li><form onSubmit={save}>
      <div className="grow"><strong>{trip.title}</strong><span>{CATEGORIES.find((c) => c.id === trip.category)?.one}{trip.duration && `, ${trip.duration}`}{!trip.published && ', draft'}</span></div>
      <label className="money"><span>US$</span><input type="number" min="0" max="500000" step="any" inputMode="decimal" aria-label={`Price per person for ${trip.title}`} placeholder="No price" value={price} onChange={(e) => { edit(setPrice)(e.target.value); setOk(e.target.value !== ''); }} /></label>
      <label className="check"><input type="checkbox" checked={price !== '' && ok} disabled={price === ''} onChange={(e) => edit(setOk)(e.target.checked)} />Confirmed</label>
      <button className="btn" disabled={!changed || state.busy}>{state.busy ? 'Saving' : state.ok && !changed ? 'Saved' : 'Save'}</button>
      {state.error && <p className="error" role="alert">{state.error}</p>}
    </form></li>);
}

const SHOW = { '': () => true, sample: (t) => t.price && !t.priceConfirmed, none: (t) => !t.price };
export default function Prices() {
  const { data, error, reload } = useApi('/admin/trips');
  const [params, setParams] = useSearchParams(), show = SHOW[params.get('show')] ? params.get('show') : '', [q, setQ] = useState(''), [trips, setTrips] = useState(null), [ids, setIds] = useState([]);
  const dirty = useRef(new Set());
  useEffect(() => { setTrips(data); }, [data]);
  // Rows stay in the list after saving, so they don't jump away under your finger
  useEffect(() => { if (data) setIds((trips ?? data).filter(SHOW[show]).map((t) => t._id)); }, [data, show]);
  useEffect(() => { const warn = (e) => { if (dirty.current.size) e.preventDefault(); }; addEventListener('beforeunload', warn); return () => removeEventListener('beforeunload', warn); }, []);
  const shown = trips?.filter((t) => ids.includes(t._id) && t.title.toLowerCase().includes(q.toLowerCase()));
  return (<>
    <div className="bar"><h1>Prices</h1></div>
    <p className="muted">Per person, in US dollars. A price that isn&rsquo;t confirmed is marked as a sample on the site.</p>
    <div className="tools"><input type="search" placeholder="Search trips" aria-label="Search trips" value={q} onChange={(e) => setQ(e.target.value)} />
      <select aria-label="Show" value={show} onChange={(e) => setParams(e.target.value ? { show: e.target.value } : {}, { replace: true })}><option value="">All trips</option><option value="sample">Sample prices</option><option value="none">No price</option></select></div>
    {error && <Notice action={<button className="btn quiet" onClick={reload}>Try again</button>}>{error.message}</Notice>}
    {shown?.length === 0 && <Notice>{q ? 'No trips match that search.' : 'Nothing left in this list.'}</Notice>}
    <ul className="prices">{shown?.map((t) => <PriceRow key={t._id} trip={t} onDirty={(id, on) => dirty.current[on ? 'add' : 'delete'](id)} onSaved={(n) => setTrips((a) => a.map((x) => (x._id === n._id ? n : x)))} />)}</ul>
  </>);
}
