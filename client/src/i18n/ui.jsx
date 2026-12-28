import { useEffect, useRef, useState } from 'react';
import { LANGS, choose, tr, useLang } from './index.js';

// Opens on click. In the folded phone menu the languages are always listed.
export function LangMenu() {
  const now = useLang(), [open, setOpen] = useState(false), [error, setError] = useState(false), box = useRef();
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !box.current?.contains(e.target) && setOpen(false), esc = (e) => e.key === 'Escape' && setOpen(false);
    addEventListener('pointerdown', away); addEventListener('keydown', esc);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', esc); };
  }, [open]);
  const pick = (id) => { setOpen(false); setError(false); choose(id).catch(() => setError(true)); };
  const cur = LANGS.find((l) => l.id === now);
  return (
    <div ref={box} className={`nav-group lang ${open ? 'is-open-group' : ''}`} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button type="button" className="lang-btn" aria-expanded={open} aria-controls="lang-menu" aria-label={`${tr('Language')}: ${cur.name}`} title={tr('Language')} onClick={() => setOpen(!open)}>{cur.short}</button>
      <div className="nav-sub" id="lang-menu"><div role="group" aria-label={tr('Language')}>{LANGS.map((l) => <button key={l.id} type="button" lang={l.id} aria-pressed={l.id === now} onClick={() => pick(l.id)}>{l.name}</button>)}</div></div>
      {error && <p className="error" role="alert">Could not load that language. Check your connection and try again.</p>}
    </div>);
}
