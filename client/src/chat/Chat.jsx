import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api, metres } from '../api.js';
import { SherpaFace, TripRow } from '../ui.jsx';
import { dayLabels } from '../pages/Trip.jsx';
import { tr, useLang } from '../i18n/index.js';
import { answer, greeting } from './brain.js';
import { buttonText, toEnglish } from './words.js';
import './chat.css';

const cache = new Map();
const load = async (slug) => { if (!cache.has(slug)) cache.set(slug, await api(`/trips/${slug}`)); return cache.get(slug); };

function Bubble({ m, onAsk, go }) {
  const labels = m.stages && dayLabels(m.stages);
  return (
    <li className={`msg ${m.from}${m.urgent ? ' urgent' : ''}`}>
      <span className="sr">{tr(m.from === 'you' ? 'You said' : 'SherpaBot said')}</span>
      {m.text.split('\n\n').map((p, i) => <p key={i}>{p}</p>)}
      {m.facts && <dl className="msg-plan">{m.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {m.trips && <div className="msg-trips" onClick={go}>{m.trips.map((t) => <TripRow key={t.slug} trip={t} />)}</div>}
      {m.groups?.map((g) => <details key={g.group}><summary>{tr(g.group)}</summary><ul>{g.items.map((x) => <li key={x}>{tr(x)}</li>)}</ul></details>)}
      {m.stages && <ol className="msg-stages">{m.stages.map((d, i) => <li key={i}><span>{labels[i]}</span><strong>{tr(d.title)}</strong><span>{[metres(d.altitude), d.time].filter(Boolean).join(', ')}</span></li>)}</ol>}
      {m.links && <div className="msg-links" onClick={go}>{m.links.map((l) => <Link key={l.to} className={l.state ? 'btn' : 'btn quiet'} to={l.to} state={l.state}>{l.label}</Link>)}</div>}
      {m.chips && <div className="msg-chips">{m.chips.map((c) => <button key={c} onClick={() => onAsk(c)}>{buttonText(c)}</button>)}</div>}
    </li>);
}

export default function Chat({ open, onClose }) {
  const { pathname } = useLocation(), language = useLang();
  const [log, setLog] = useState(() => [{ from: 'guide', ...greeting() }]);
  const [busy, setBusy] = useState(false), [text, setText] = useState('');
  const base = useRef(null), topic = useRef(null), plan = useRef(null), end = useRef(), input = useRef(), box = useRef();
  const wide = matchMedia('(min-width: 821px)').matches;

  useEffect(() => { if (open) (wide ? input : box).current.focus({ preventScroll: true }); }, [open]);
  useEffect(() => { // on a trip page, questions such as "what should I pack?" mean that trip
    const slug = pathname.match(/^\/trips\/([^/]+)$/)?.[1];
    if (slug) load(slug).then((t) => { topic.current = t; }, () => {});
  }, [pathname]);
  useEffect(() => {
    const last = end.current?.previousElementSibling;
    last?.scrollIntoView({ block: last.offsetHeight > 380 ? 'start' : 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [log]);

  // Before the first question, the greeting follows a change of language
  useEffect(() => { setLog((l) => (l.length === 1 ? [{ from: 'guide', ...greeting() }] : l)); }, [language]);

  async function ask(q) {
    const say = q.trim().slice(0, 300);
    if (!say || busy) return;
    setText(''); setBusy(true);
    setLog((l) => [...l, { from: 'you', text: buttonText(say) }]);
    let r;
    try {
      base.current ??= await Promise.all([api('/trips'), api('/settings')]);
      const [trips, settings] = base.current;
      r = await answer(toEnglish(say), { trips, settings, trip: topic.current, plan: plan.current, load });
      if (r.trip) topic.current = r.trip;
      if (r.plan !== undefined) plan.current = r.plan;
    } catch (e) { r = { text: `${tr('I could not load the trips.')} ${tr(e.message)}`, chips: [say] }; }
    setLog((l) => [...l, { from: 'guide', ...r }]); setBusy(false);
  }

  return (
    <section className="chat" role="dialog" aria-label={tr('SherpaBot chat')} tabIndex={-1} ref={box} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <header><SherpaFace /><div><h2>{tr('SherpaBot')}</h2><p>{tr('Automatic trip planner, not a live person')}</p></div><button className="chat-x" onClick={onClose} aria-label={tr('Close chat')}>&#215;</button></header>
      <ol className="log" aria-live="polite">
        {log.map((m, i) => <Bubble key={i} m={i === log.length - 1 ? m : { ...m, chips: null }} onAsk={ask} go={() => { if (!wide) onClose(); }} />)}
        <li ref={end} className="log-end">{busy ? tr('Looking that up') : ''}</li>
      </ol>
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <input ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder={tr('Type your answer or question')} aria-label={tr('Your message to SherpaBot')} enterKeyHint="send" autoComplete="off" />
        <button className="btn" disabled={busy || !text.trim()}>{tr('Send')}</button>
      </form>
    </section>);
}
