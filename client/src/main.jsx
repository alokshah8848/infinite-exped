import '@fontsource-variable/ibm-plex-sans';
import '@fontsource-variable/roboto-slab';
import '@fontsource/kalam/latin-400.css';
import { Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import Contact from './pages/Contact.jsx';
import Guide from './pages/Guide.jsx';
import Credits from './pages/Credits.jsx';
import Home from './pages/Home.jsx';
import Trip from './pages/Trip.jsx';
import Trips from './pages/Trips.jsx';
import { useTitle } from './api.js';
import { choose, english, lang, saved, tr, useLang } from './i18n/index.js';
import './styles.css';
import { ChatButton, Header } from './ui.jsx';

const Tour = lazy(() => import('./pages/Tour.jsx'));
const AdminPages = lazy(() => import('./admin/Admin.jsx'));
function Admin() { useState(english); return <AdminPages />; } // the admin panel is in English only
function Missing() { useTitle('Page not found'); return <main className="page"><h1>{tr('This trail ends here')}</h1><p>{tr('The page you asked for does not exist.')}</p><Link className="btn" to="/">{tr('Go to the home page')}</Link></main>; }

function Site() {
  const { pathname } = useLocation(), [ready, setReady] = useState(() => saved() === lang());
  useLang();
  useEffect(() => { if (!ready) choose(saved()).catch(() => {}).then(() => setReady(true)); }, [ready]);
  useEffect(() => { if (!location.hash) scrollTo({ top: 0, behavior: 'instant' }); }, [pathname]);
  if (!ready) return null; // a moment, while the visitor's language loads
  return <><a className="skip" href="#content">{tr('Skip to content')}</a><Header /><div id="content"><Outlet /></div><ChatButton /></>;
}
createRoot(document.getElementById('root')).render(
  <BrowserRouter><Suspense fallback={null}><Routes>
    <Route path="/admin/*" element={<Admin />} />
    <Route element={<Site />}>
      <Route index element={<Home />} /><Route path="trips" element={<Trips />} /><Route path="trips/:slug" element={<Trip />} />
      <Route path="tour" element={<Tour />} />
      <Route path="guide" element={<Guide />} /><Route path="contact" element={<Contact />} /><Route path="credits" element={<Credits />} />
      <Route path="*" element={<Missing />} />
    </Route>
  </Routes></Suspense></BrowserRouter>
);
