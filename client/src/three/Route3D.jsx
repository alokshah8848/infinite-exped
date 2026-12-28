// The itinerary in 3D: each day plays as short scenes (wait for the bus, ride, walk, rest).
import { useEffect, useMemo, useRef, useState } from 'react';
import { tr } from '../i18n/index.js';
import { planTrip } from './plan.js';
import { World, device } from './world.js';

export default function Route3D({ days, active, category, trip }) {
  const box = useRef(), world = useRef(), [leg, setLeg] = useState(0), [state, setState] = useState('loading'), pinned = useRef(false);
  const plan = useMemo(() => planTrip(days, category, trip), [days, category, trip]);
  const legs = plan[active] ?? [], day = useRef(active), index = day.current === active ? Math.min(leg, legs.length - 1) : 0, now = legs[index];
  useEffect(() => { day.current = active; pinned.current = false; setLeg(0); }, [active, plan]);
  useEffect(() => {
    const canvas = document.createElement('canvas'), el = box.current; el.append(canvas); let w, from = null;
    try { w = new World(canvas, device()); } catch { setState('failed'); return undefined; } world.current = w;
    const down = (e) => { from = { x: e.clientX, d: w.dragTo }; }, move = (e) => { if (from) { w.dragTo = from.d - (e.clientX - from.x) * 0.008; w.dirty = true; } }, up = () => { from = null; };
    canvas.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); w.dispose(); canvas.remove(); world.current = null; };
  }, []);
  const key = now && JSON.stringify(now);
  useEffect(() => {
    const w = world.current; if (!w || !now) return undefined; let live = true, timer; setState((s) => (s === 'failed' ? s : 'loading')); w.dragTo = w.drag = 0;
    const wait = new Promise((r) => { setTimeout(r, w.now ? 260 : 0); }); // let the fade finish first
    wait.then(() => live && w.show(now)).then((ok) => { if (!live || !ok) return; setState('ready'); if (!w.calm && !pinned.current && index < legs.length - 1) timer = setTimeout(() => setLeg(index + 1), now.secs * 1000); }).catch((e) => { console.error(e); if (live) setState('failed'); });
    return () => { live = false; clearTimeout(timer); };
  }, [key, active]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="world" data-state={state}>
      <div className="world-view" ref={box} role="img" aria-label={now ? `${tr('3D view')}: ${tr(now.label)}` : tr('3D view')} />
      {state === 'failed' ? <p className="world-note">{tr('The 3D view could not load on this device.')}</p> : state === 'loading' && <p className="world-note">{tr('Loading the view')}</p>}
      {legs.length > 0 && <div className="legs" role="group" aria-label={tr('Parts of this day')}>{legs.map((l, i) => <button key={`${l.kind}${i}`} aria-pressed={i === index} onClick={() => { pinned.current = true; setLeg(i); }}>{tr(l.label)}</button>)}</div>}
    </div>);
}
