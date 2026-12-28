import { useEffect, useState } from 'react';
import { tr } from './i18n/index.js';

const read = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
function set(theme) {
  document.documentElement.dataset.theme = theme; try { localStorage.setItem('theme', theme); } catch { /* storage is off: lasts for this visit */ }
  dispatchEvent(new Event('themechange'));
}
export function ThemeButton() {
  const [theme, setTheme] = useState(read), dark = theme === 'dark', label = tr(dark ? 'Switch to light mode' : 'Switch to dark mode');
  useEffect(() => { const on = () => { setTheme(read()); document.querySelector('meta[name=theme-color]')?.setAttribute('content', read() === 'dark' ? '#0d1721' : '#eaf2f8'); }; on(); addEventListener('themechange', on); return () => removeEventListener('themechange', on); }, []);
  return (
    <button type="button" className="theme-btn" aria-label={label} title={label} onClick={() => set(dark ? 'light' : 'dark')}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">{dark
        ? <><circle cx="12" cy="12" r="4.4" /><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4" /></>
        : <path d="M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2Z" />}</svg>
    </button>);
}
