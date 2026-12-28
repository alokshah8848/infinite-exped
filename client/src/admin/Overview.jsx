import { Link } from 'react-router-dom';
import { CATEGORIES, useApi } from '../api.js';
import { Notice } from '../ui.jsx';

const when = (d) => new Date(d).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
export default function Overview() {
  const trips = useApi('/admin/trips'), enq = useApi('/admin/enquiries'), error = trips.error ?? enq.error;
  if (error) return <><div className="bar"><h1>Overview</h1></div><Notice action={<button className="btn quiet" onClick={() => { trips.reload(); enq.reload(); }}>Try again</button>}>{error.message}</Notice></>;
  if (!trips.data || !enq.data) return <div className="bar"><h1>Overview</h1></div>;
  const n = (f) => trips.data.filter(f).length, fresh = enq.data.filter((e) => e.status === 'new').length;
  const todo = [
    [fresh, 'New enquiries', 'Waiting for a reply', '/admin/enquiries?show=new'],
    [n((t) => t.price && !t.priceConfirmed), 'Sample prices', 'Shown as samples on the site until you confirm them', '/admin/prices?show=sample'],
    [n((t) => !t.price), 'Trips without a price', 'Visitors are asked to contact you', '/admin/prices?show=none'],
    [n((t) => !t.cover?.url), 'Trips without a cover photo', 'They show a plain picture on the site', '/admin/trips?show=nophoto'],
    [n((t) => !t.published), 'Drafts', 'Hidden from visitors', '/admin/trips?show=draft'],
  ].filter(([c]) => c > 0);
  return (<>
    <div className="bar"><h1>Overview</h1><Link className="btn" to="/admin/trips/new">Add trip</Link></div>
    <section className="over"><h2>Needs your attention</h2>
      {todo.length ? <ul className="todo">{todo.map(([c, name, why, to]) => <li key={name}><Link to={to}><b>{c}</b><span><strong>{name}</strong><small>{why}</small></span></Link></li>)}</ul> : <p>Nothing right now. Every trip has a photo and a confirmed price, and every enquiry is answered.</p>}
    </section>
    <section className="over"><h2>Latest enquiries</h2>
      {enq.data.length ? <ul className="latest">{enq.data.slice(0, 5).map((e) => <li key={e._id}><Link to={`/admin/enquiries?q=${encodeURIComponent(e.email)}`}><strong>{e.name}</strong><span>{e.tripTitle || 'No trip chosen'}</span><time dateTime={e.createdAt}>{when(e.createdAt)}</time></Link></li>)}</ul> : <p>No enquiries yet. They appear here when someone sends the form on the site.</p>}
    </section>
    <section className="over"><h2>Trips on the site</h2>
      <ul className="counts">{CATEGORIES.map((c) => <li key={c.id}><Link to={`/admin/trips?type=${c.id}`}>{c.name}<b>{n((t) => t.category === c.id && t.published)}</b></Link></li>)}</ul>
    </section>
  </>);
}
