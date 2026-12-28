import { ThemeButton } from '../theme.jsx';
import { useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { api, useTitle } from '../api.js';
import { Logo } from '../Logo.jsx';
import './admin.css';
import Account from './Account.jsx';
import { Activity, Enquiries, SiteDetails, TripList } from './Lists.jsx';
import Overview from './Overview.jsx';
import Prices from './Prices.jsx';
import TripEditor from './TripEditor.jsx';

function SignIn({ onDone }) {
  const [error, setError] = useState(null), [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError(null);
    try { onDone(await api('/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(e.currentTarget)) })); }
    catch (x) { setError(x.message); setBusy(false); }
  }
  return (
    <main className="signin"><Logo full />
      <form className="form" onSubmit={submit}>
        <h1>Sign in to manage trips</h1>
        <label>Username or email<input name="email" required maxLength={200} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></label>
        <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
      </form></main>);
}

export default function Admin() {
  useTitle('Admin');
  const [user, setUser] = useState(undefined);
  const [fresh, setFresh] = useState(0), { pathname } = useLocation();
  useEffect(() => { api('/auth/me').then(setUser, () => setUser(null)); }, []);
  // On a phone the menu scrolls sideways, so bring the current screen's button into view
  useEffect(() => { document.querySelector('.admin aside nav .active')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [user, pathname]);
  // How many enquiries are new: checked on every screen change and once a minute
  useEffect(() => {
    if (!user) return undefined;
    const count = () => api('/admin/enquiries').then((a) => setFresh(a.filter((e) => e.status === 'new').length), (e) => e.status === 401 && setUser(null));
    count(); const timer = setInterval(() => !document.hidden && count(), 60000); addEventListener('enquiries-changed', count);
    return () => { clearInterval(timer); removeEventListener('enquiries-changed', count); };
  }, [user, pathname]);
  if (user === undefined) return null;
  if (!user) return <SignIn onDone={setUser} />;
  return (
    <div className="admin">
      <aside><Logo />
        <nav><NavLink to="/admin/overview">Overview</NavLink><NavLink to="/admin/enquiries">Enquiries{fresh > 0 && <b className="badge" aria-label={`${fresh} new`}>{fresh}</b>}</NavLink><NavLink to="/admin/trips">Trips</NavLink><NavLink to="/admin/prices">Prices</NavLink><NavLink to="/admin/site">Contact details</NavLink><NavLink to="/admin/activity">Activity</NavLink><NavLink to="/admin/account">Account</NavLink></nav>
        <div className="aside-end"><ThemeButton /><a href="/" target="_blank" rel="noreferrer">View site</a><button onClick={async () => { await api('/auth/logout', { method: 'POST' }); setUser(null); }}>Sign out</button></div>
      </aside>
      <main><Routes>
        <Route path="overview" element={<Overview />} /><Route path="prices" element={<Prices />} /><Route path="account" element={<Account user={user} />} />
        <Route path="trips" element={<TripList />} /><Route path="trips/:id" element={<TripEditor />} />
        <Route path="enquiries" element={<Enquiries />} /><Route path="site" element={<SiteDetails />} /><Route path="activity" element={<Activity />} />
        <Route path="*" element={<Navigate to="/admin/overview" replace />} />
      </Routes></main>
    </div>);
}
