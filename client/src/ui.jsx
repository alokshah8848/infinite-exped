import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { CATEGORIES, TOURS, api, metres, money, useApi } from './api.js';
import { tr, useLang } from './i18n/index.js';
import { LangMenu } from './i18n/ui.jsx';
import { Logo } from './Logo.jsx';
import { ThemeButton } from './theme.jsx';

// SherpaBot: a guide in a dhaka topi.
export const SherpaFace = () => (
  <svg className="sherpa" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="#24405b" /><path d="M9 43c2-8 8-11 15-11s13 3 15 11a24 24 0 0 1-30 0Z" fill="#b3392f" /><path d="m18 32 6 7 6-7Z" fill="#fff" />
    <path d="M14 20h20v5c0 6-4.5 11-10 11s-10-5-10-11Z" fill="#d49a6a" /><circle cx="20" cy="26" r="1.5" fill="#2a1a12" /><circle cx="28" cy="26" r="1.5" fill="#2a1a12" /><path d="M20.5 30.5q3.5 2.800 7 0" fill="none" stroke="#2a1a12" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M13 21c0-3 .5-6 2-9l15-4c3 3 4.5 8 5 13Z" fill="#e9dcc3" /><path d="m17 17 3-4 3 4-3 3Zm7-1 3-4 3 4-3 3Z" fill="#b3392f" /><path d="M12.5 19.5h23v3h-23Z" fill="#33424f" />
  </svg>);

const Chat = lazy(() => import('./chat/Chat.jsx'));
export function ChatButton() {
  const [open, setOpen] = useState(false), [used, setUsed] = useState(false), btn = useRef();
  const close = () => { setOpen(false); btn.current?.focus({ preventScroll: true }); };
  return (<>
    <button ref={btn} className={`chat-open ${open ? 'is-hidden' : ''}`} aria-expanded={open} onClick={() => { setUsed(true); setOpen(true); }}>
      <SherpaFace /><span>{tr('Ask SherpaBot')}</span>
    </button>
    {used && <div hidden={!open}><Suspense fallback={null}>{<Chat key="chat" open={open} onClose={close} />}</Suspense></div>}
  </>);
}

const toTop = () => scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
// Opens on hover, with the arrow button for touch and keyboard. In the folded phone menu the options are always listed.
function ToursMenu({ loc }) {
  const [open, setOpen] = useState(false), box = useRef(), q = new URLSearchParams(loc.search), here = loc.pathname === '/trips' ? q.get('category') : null;
  const now = here === 'religious' ? 'religious' : here === 'tour' ? q.get('kind') : null;
  useEffect(() => setOpen(false), [loc]);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false), esc = (e) => e.key === 'Escape' && setOpen(false);
    addEventListener('pointerdown', away); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', esc); };
  }, [open]);
  const mouse = (v) => (e) => e.pointerType === 'mouse' && setOpen(v);
  return (
    <div ref={box} className={`nav-group ${open ? 'is-open-group' : ''}`} onPointerEnter={mouse(true)} onPointerLeave={mouse(false)} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <Link to="/trips?category=tour" aria-current={here === 'tour' || here === 'religious' ? 'page' : undefined}>{tr('Tours')}</Link>
      <button type="button" className="nav-arrow" aria-expanded={open} aria-controls="tours-menu" aria-label={tr('Types of tour')} onClick={(e) => setOpen(e.nativeEvent.pointerType === 'mouse' || !open)}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 4.5 3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
      <div className="nav-sub" id="tours-menu"><div>{TOURS.map((t) => <Link key={t.id} to={t.to} aria-current={now === t.id ? 'page' : undefined}>{tr(t.name)}</Link>)}</div></div>
    </div>);
}
export function Header() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const cat = new URLSearchParams(loc.search).get('category');
  useEffect(() => setOpen(false), [loc]);
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, []);
  return (
    <header className={`header ${open ? 'is-open' : ''}`}>
      <Logo />
      <Link to="/" className="home-btn" aria-label={tr('Home')} onClick={toTop}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.2 12 4.5l8 6.7V19a1.5 1.5 0 0 1-1.5 1.5H14.5v-5.5h-5v5.5H5.5A1.5 1.5 0 0 1 4 19Z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg></Link>
      <ThemeButton />
      <button className="menu-btn" aria-expanded={open} aria-controls="nav" aria-label={tr(open ? 'Close menu' : 'Open menu')} onClick={() => setOpen(!open)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={open ? 'm6 6 12 12M18 6 6 18' : 'M4 6.5h16M4 12h16M4 17.5h16'} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg></button>
      <nav id="nav">
        <NavLink to="/" end onClick={toTop}>{tr('Home')}</NavLink>
        {CATEGORIES.filter((c) => c.id !== 'religious').map((c) => (c.id === 'tour' ? <ToursMenu key={c.id} loc={loc} /> : <Link key={c.id} to={`/trips?category=${c.id}`} aria-current={loc.pathname === '/trips' && cat === c.id ? 'page' : undefined}>{tr(c.menu ?? c.name)}</Link>))}
        <NavLink to="/tour">{tr('360° view')}</NavLink>
        <NavLink to="/guide">{tr('Guide')}</NavLink>
        <NavLink to="/contact" className="btn">{tr('Plan a trip')}</NavLink>
        <LangMenu />
      </nav>
    </header>
  );
}

const ICONS = {
  Facebook: <path d="M13.6 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21Z" fill="currentColor" />,
  Instagram: <g fill="none" stroke="currentColor" strokeWidth="1.9"><rect x="4" y="4" width="16" height="16" rx="4.6" /><circle cx="12" cy="12" r="3.7" /><circle cx="16.6" cy="7.4" r=".6" fill="currentColor" strokeWidth="1" /></g>,
  LinkedIn: <path d="M5 9.4h3V19H5ZM6.5 4.6a1.75 1.75 0 1 1 0 3.5 1.75 1.75 0 0 1 0-3.5ZM10 9.4h2.9v1.3c.5-.9 1.5-1.6 3-1.6 3 0 3.6 1.9 3.6 4.5V19h-3v-4.8c0-1.2 0-2.6-1.6-2.6s-1.9 1.2-1.9 2.5V19h-3Z" fill="currentColor" />,
  YouTube: <path d="M20.6 7.6a2.3 2.3 0 0 0-1.6-1.6C17.600 5.600 12 5.600 12 5.600s-5.600 0-7 .4a2.300 2.300 0 0 0-1.600 1.600A24 24 0 0 0 3 12c0 1.5.1 3 .4 4.400A2.300 2.300 0 0 0 5 18c1.400.4 7 .4 7 .4s5.600 0 7-.4a2.300 2.300 0 0 0 1.600-1.600c.3-1.400.4-2.900.4-4.400s-.1-3-.4-4.400ZM10.200 14.700V9.300l4.700 2.700Z" fill="currentColor" />,
};
export function Social({ settings: s }) {
  const links = [['Facebook', s?.facebook], ['Instagram', s?.instagram], ['LinkedIn', s?.linkedin], ['YouTube', s?.youtube]].filter(([, url]) => url);
  return links.length > 0 && <div className="social">{links.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer" aria-label={tr('{name}, opens in a new tab', { name })} title={name}><svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg></a>)}</div>;
}

export function Footer() {
  useLang();
  const { data: s } = useApi('/settings');
  return (
    <footer className="footer">
      <div><Logo full /><p>{tr('Expeditions, treks, tours, pilgrimages and outdoor days in Nepal.')}</p><Social settings={s} /></div>
      <div className="footer-links">
        <Link to="/" onClick={toTop}>{tr('Home')}</Link><Link to="/tour">{tr('360° summit view')}</Link>{CATEGORIES.map((c) => <Link key={c.id} to={`/trips?category=${c.id}`}>{tr(c.name)}</Link>)}
        <Link to="/guide">{tr('Travel guide')}</Link><Link to="/contact">{tr('Contact')}</Link><Link to="/credits">{tr('Credits')}</Link>
      </div>
      {s && (s.phone || s.phone2 || s.email || s.address) && <div className="footer-links">{[s.phone, s.phone2].filter(Boolean).map((p) => <a key={p} href={`tel:${p.replace(/[^\d+]/g, '')}`}>{p}</a>)}{s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}{s.address && <span>{s.address}</span>}</div>}
    </footer>
  );
}

export const Price = ({ trip }) => trip.price
  ? <span className="price"><strong>{money(trip.price)}</strong> {tr(trip.priceConfirmed ? 'per person' : 'sample price')}</span>
  : <span className="price">{tr('Ask for a price')}</span>;

export function TripRow({ trip }) {
  return (
    <Link to={`/trips/${trip.slug}`} className="trip-row">
      {trip.cover?.url ? <img src={trip.cover.url} alt="" loading="lazy" /> : <span className="no-photo" />}
      <span className="trip-row-text"><strong>{tr(trip.title)}</strong><span>{[tr(trip.duration), trip.category === 'seasonal' ? tr(trip.season) : trip.category !== 'activity' && trip.maxAltitude && tr('up to {height}', { height: metres(trip.maxAltitude) })].filter(Boolean).join(', ')}</span></span>
    </Link>
  );
}

export const Notice = ({ children, action }) => <div className="notice" role="status"><p>{children}</p>{action}</div>;

// fill: a plan made with SherpaBot, sent along by the link.
export function EnquiryForm({ trip = null, fill }) {
  trip ??= fill?.tripTitle;
  useLang();
  const { data: trips } = useApi('/trips');
  const [state, setState] = useState({ busy: false, error: null, sent: false });
  async function submit(e) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setState({ busy: true });
    try { await api('/enquiries', { method: 'POST', body: { ...f, people: f.people || null } }); setState({ sent: true }); }
    catch (error) { setState({ error }); }
  }
  if (state.sent) return <div className="sent" role="status"><h3>{tr('Enquiry sent')}</h3><p>{tr('We have your details and will reply by email.')}</p><button className="btn quiet" onClick={() => setState({})}>{tr('Send another enquiry')}</button></div>;
  return (
    <form className="form" onSubmit={submit}>
      <label>{tr('Name')}<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
      <label>{tr('Email')}<input name="email" type="email" required autoComplete="email" /></label>
      <label>{tr('Phone or WhatsApp (optional)')}<input name="phone" type="tel" maxLength={40} autoComplete="tel" /></label>
      <label>{tr('Trip')}<select name="tripTitle" defaultValue={trip ?? ''} key={trips ? 'ready' : 'loading'}><option value="">{tr('Not sure yet')}</option>{trip && !trips && <option value={trip}>{tr(trip)}</option>}{trips?.map((t) => <option key={t._id} value={t.title}>{tr(t.title)}</option>)}</select></label>
      <div className="two"><label>{tr('Month')}<input name="travelMonth" placeholder={tr('October 2027')} maxLength={40} defaultValue={fill?.travelMonth} /></label><label>{tr('People')}<input name="people" type="number" min="1" max="200" inputMode="numeric" defaultValue={fill?.people ?? undefined} /></label></div>
      <label>{tr('Message')}<textarea name="message" rows={fill ? 7 : 3} defaultValue={fill?.message} maxLength={3000} placeholder={tr('Your experience, dates or questions')} /></label>
      <input name="website" className="trap" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {state.error && <p className="error" role="alert">{tr(state.error.message)}</p>}
      <button className="btn" disabled={state.busy}>{tr(state.busy ? 'Sending' : 'Send enquiry')}</button>
    </form>
  );
}
