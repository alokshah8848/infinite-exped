import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CATEGORIES, api, money, useApi } from '../api.js';
import { Notice } from '../ui.jsx';

const Retry = ({ error, reload }) => <Notice action={<button className="btn quiet" onClick={reload}>Try again</button>}>{error.message}</Notice>;

const SHOW = { '': () => true, published: (t) => t.published, draft: (t) => !t.published, nophoto: (t) => !t.cover?.url };
export function TripList() {
  const { data, error, reload, setData } = useApi('/admin/trips');
  const [params, setParams] = useSearchParams(), nav = useNavigate(), [q, setQ] = useState(''), [problem, setProblem] = useState(null);
  const cat = params.get('type') ?? '', show = SHOW[params.get('show')] ? params.get('show') : '', set = (k, v) => setParams((p) => { v ? p.set(k, v) : p.delete(k); return p; }, { replace: true });
  const shown = data?.filter((t) => (!cat || t.category === cat) && SHOW[show](t) && t.title.toLowerCase().includes(q.toLowerCase()));
  async function toggle(t) {
    try { const n = await api(`/admin/trips/${t._id}/published`, { method: 'PATCH', body: { published: !t.published } }); setData(data.map((x) => (x._id === n._id ? n : x))); setProblem(null); }
    catch (e) { setProblem(e.message); }
  }
  async function copy(t) {
    try { const n = await api(`/admin/trips/${t._id}/copy`, { method: 'POST' }); nav(`/admin/trips/${n._id}`); }
    catch (e) { setProblem(e.message); }
  }
  return (<>
    <div className="bar"><h1>Trips</h1><Link className="btn" to="/admin/trips/new">Add trip</Link></div>
    <div className="tools two"><input type="search" placeholder="Search trips" aria-label="Search trips" value={q} onChange={(e) => setQ(e.target.value)} />
      <select aria-label="Type" value={cat} onChange={(e) => set('type', e.target.value)}><option value="">All types</option>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <select aria-label="Show" value={show} onChange={(e) => set('show', e.target.value)}><option value="">All trips</option><option value="published">Published</option><option value="draft">Drafts</option><option value="nophoto">No cover photo</option></select></div>
    {error && <Retry error={error} reload={reload} />}{problem && <p className="error" role="alert">{problem}</p>}
    {shown?.length === 0 && <Notice>{data.length ? 'No trips match that search.' : 'No trips yet. Add your first one.'}</Notice>}
    <ul className="rows">{shown?.map((t) => (
      <li key={t._id}>{t.cover?.url ? <img src={t.cover.url} alt="" loading="lazy" /> : <span className="no-photo" />}
        <Link to={`/admin/trips/${t._id}`} className="grow"><strong>{t.title}</strong><span>{CATEGORIES.find((c) => c.id === t.category)?.one}, {t.duration || 'no length set'}</span></Link>
        <span className="row-price">{t.price ? money(t.price) : 'No price'}{t.price && !t.priceConfirmed ? <em>Sample price</em> : null}</span>
        <button className="state" aria-label={`Copy ${t.title}`} onClick={() => copy(t)}>Copy</button>
        <button className={`state ${t.published ? 'on' : ''}`} aria-pressed={t.published} onClick={() => toggle(t)}>{t.published ? 'Published' : 'Draft'}</button></li>))}</ul>
  </>);
}

const STATUS = { new: 'New', replied: 'Replied', closed: 'Closed' };
// A Nepali mobile number typed without its country code still opens in WhatsApp
const waNumber = (p) => { const n = p.replace(/\D/g, '').replace(/^00/, ''); return /^9\d{9}$/.test(n) ? `977${n}` : n; };
function Enquiry({ e, patch, remove }) {
  const [note, setNote] = useState(e.note ?? ''), changed = note.trim() !== (e.note ?? ''), trip = e.tripTitle || 'your trip to Nepal', hello = `Hello ${e.name},\n\nThank you for asking Infinite Exped about ${trip}.\n\n`;
  return (
    <li className={e.status === 'new' ? 'is-new' : undefined}><div className="enq-head"><div><strong>{e.name}</strong><span>{new Date(e.createdAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span></div>
      <select aria-label={`Status of enquiry from ${e.name}`} value={e.status} onChange={(x) => patch(e, { status: x.target.value })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
      <p>{[e.tripTitle || 'No trip chosen', e.travelMonth, e.people && `${e.people} ${e.people === 1 ? 'person' : 'people'}`].filter(Boolean).join(', ')}</p>{e.message && <p className="msg">{e.message}</p>}
      <p>{e.email}{e.phone && <> or {e.phone}</>}</p>
      <div className="actions"><a className="btn" href={`mailto:${e.email}?subject=${encodeURIComponent(`Infinite Exped: ${trip}`)}&body=${encodeURIComponent(hello)}`}>Reply by email</a>
        {waNumber(e.phone ?? '').length > 9 && <a className="btn quiet" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${waNumber(e.phone)}?text=${encodeURIComponent(hello)}`}>WhatsApp</a>}{e.phone && <a className="btn quiet" href={`tel:${e.phone.replace(/[^\d+]/g, '')}`}>Call</a>}</div>
      <label className="note">Private note<textarea rows={2} maxLength={2000} value={note} onChange={(x) => setNote(x.target.value)} placeholder="Only your team sees this" /></label>
      <div className="actions">{changed && <button className="btn quiet" onClick={() => patch(e, { note })}>Save note</button>}<button className="link" onClick={() => remove(e)}>Delete enquiry</button></div>{e.mail === 'waiting' && <p className="muted">Email to the office not sent yet</p>}</li>);
}
export function Enquiries() {
  const { data, error, reload, setData } = useApi('/admin/enquiries');
  const [params, setParams] = useSearchParams(), show = STATUS[params.get('show')] ? params.get('show') : '', q = params.get('q') ?? '', [problem, setProblem] = useState(null);
  const set = (k, v) => setParams((p) => { v ? p.set(k, v) : p.delete(k); return p; }, { replace: true });
  const shown = data?.filter((e) => (!show || e.status === show) && [e.name, e.email, e.phone, e.tripTitle, e.message, e.note].join(' ').toLowerCase().includes(q.toLowerCase()));
  async function patch(e, body) {
    try { const n = await api(`/admin/enquiries/${e._id}`, { method: 'PATCH', body }); setData(data.map((x) => (x._id === n._id ? n : x))); setProblem(null); dispatchEvent(new Event('enquiries-changed')); }
    catch (x) { setProblem(x.message); }
  }
  async function remove(e) {
    if (!confirm(`Delete the enquiry from ${e.name}? This cannot be undone.`)) return;
    try { await api(`/admin/enquiries/${e._id}`, { method: 'DELETE' }); setData(data.filter((x) => x._id !== e._id)); dispatchEvent(new Event('enquiries-changed')); }
    catch (x) { setProblem(x.message); }
  }
  return (<>
    <div className="bar"><h1>Enquiries</h1></div>
    <div className="tools"><input type="search" placeholder="Search name, trip or message" aria-label="Search enquiries" value={q} onChange={(e) => set('q', e.target.value)} />
      <select aria-label="Show" value={show} onChange={(e) => set('show', e.target.value)}><option value="">All enquiries</option>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
    {error && <Retry error={error} reload={reload} />}{problem && <p className="error" role="alert">{problem}</p>}
    {shown?.length === 0 && <Notice>{data.length ? 'No enquiries match.' : 'No enquiries yet. They appear here when someone sends the form on the site.'}</Notice>}
    <ul className="enquiries">{shown?.map((e) => <Enquiry key={e._id} e={e} patch={patch} remove={remove} />)}</ul>
  </>);
}

const FIELDS = [['phone', 'Phone', 'tel'], ['phone2', 'Second phone', 'tel'], ['whatsapp', 'WhatsApp number', 'tel'], ['email', 'Email', 'email'], ['address', 'Office address', 'text'], ['instagram', 'Instagram link', 'url'], ['facebook', 'Facebook link', 'url'], ['linkedin', 'LinkedIn link', 'url'], ['youtube', 'YouTube link', 'url']];
export function SiteDetails() {
  const { data, error, reload } = useApi('/settings');
  const [msg, setMsg] = useState(null);
  async function save(e) {
    e.preventDefault(); setMsg(null);
    try { await api('/admin/settings', { method: 'PUT', body: Object.fromEntries(new FormData(e.currentTarget)) }); setMsg({ ok: true, text: 'Contact details saved.' }); }
    catch (x) { setMsg({ text: x.message }); }
  }
  return (<><div className="bar"><h1>Contact details</h1></div><p className="muted">Anything you leave empty stays hidden on the site.</p>
    {error && <Retry error={error} reload={reload} />}
    {data && <form className="form narrow" onSubmit={save}>{FIELDS.map(([k, l, t]) => <label key={k}>{l}<input name={k} type={t} defaultValue={data[k] ?? ''} /></label>)}
      <label>About the company<textarea name="about" rows={5} defaultValue={data.about ?? ''} /></label>
      {msg && <p className={msg.ok ? 'ok' : 'error'} role="status">{msg.text}</p>}<button className="btn">Save contact details</button></form>}</>);
}

const DID = { 'login.ok': 'Signed in', 'login.failed': 'Failed sign-in', logout: 'Signed out', 'trip.create': 'Added trip', 'trip.update': 'Edited trip', 'trip.publish': 'Published trip', 'trip.unpublish': 'Unpublished trip', 'trip.delete': 'Deleted trip', 'enquiry.status': 'Changed enquiry', 'enquiry.delete': 'Deleted enquiry', 'settings.update': 'Changed contact details', 'photo.upload': 'Uploaded photo', 'trip.price': 'Changed price', 'enquiry.note': 'Edited enquiry note', 'password.change': 'Changed password', 'username.change': 'Changed username', 'password.failed': 'Failed password change' };
export function Activity() {
  const { data, error, reload } = useApi('/admin/audit');
  return (<><div className="bar"><h1>Activity</h1></div><p className="muted">The last 200 sign-ins and changes. Entries are kept for a year and cannot be edited here.</p>
    {error && <Retry error={error} reload={reload} />}{data?.length === 0 && <p>Nothing yet. Sign-ins and changes will appear here.</p>}
    {data?.length > 0 && <ul className="activity">{data.map((x) => <li key={x._id} className={x.action.endsWith('.failed') ? 'bad' : undefined}><strong>{DID[x.action] ?? x.action}</strong><span>{x.target}</span><small>{x.email || 'Unknown person'} from {x.ip}</small><time dateTime={x.at}>{new Date(x.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</time></li>)}</ul>}</>);
}
