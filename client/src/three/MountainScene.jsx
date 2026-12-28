// Home page: real places from the summit of Everest to the lake at Pokhara. Scrolling walks the trekker.
import { useEffect, useRef } from 'react';
import { clamp, smooth } from './geo.js';
import { placeNamed } from './geo.js';
import { World } from './world.js';

const P = (n) => placeNamed(n);
const STAGES = [
  { u: 0, spec: { kind: 'walk', region: 'khumbu', goal: P('Everest summit'), peak: 1, exact: 1, alt: 8849, top: 1, topAt: 0.07, length: 90, dist: 6.2 } },
  { u: 0.205, spec: { kind: 'walk', region: 'khumbu', goal: { name: 'High camp', lat: 27.968, lon: 86.905 }, alt: 6500, length: 110, down: 1, extras: ['tents'] } },
  { u: 0.45, spec: { kind: 'walk', region: 'khumbu', goal: P('Everest Base Camp'), alt: 5364, snow: 6000, length: 110, down: 1, extras: ['tents'] } },
  { u: 0.54, spec: { kind: 'walk', region: 'mustang', goal: P('Muktinath'), alt: 3710, length: 110, down: 1, forest: 0.05, extras: ['temple'] } },
  { u: 0.622, spec: { kind: 'walk', region: 'khumbu', goal: P('Tengboche'), alt: 3860, length: 110, down: 1, extras: ['lodge'] } },
  { u: 0.7, spec: { kind: 'walk', region: 'annapurna', goal: P('Ghorepani'), alt: 2860, length: 110, down: 1, forest: 0.4, extras: ['lodge'] } },
  { u: 0.79, spec: { kind: 'walk', region: 'annapurna', goal: P('Sarangkot'), alt: 1592, length: 110, down: 1, extras: ['gliders'], forest: 0.3 } },
  { u: 0.9, spec: { kind: 'walk', region: 'kathmandu', goal: P('Kathmandu'), alt: 1310, rough: 0.12, length: 80, down: 1, extras: ['houses', 'temple'], solo: false } },
  { u: 1, spec: { kind: 'camp', region: 'annapurna', at: P('Phewa'), alt: 800, time: 'evening', fire: 1 } },
].map((s, i) => ({ ...s, spec: { ...s.spec, seed: i + 2, ahead: 1 } }));
// Where one place gives way to the next. On a phone the panels hide the view, so change while a panel is still in front.
const edgeAt = (i, k) => (i < 0 ? 0 : i >= STAGES.length - 1 ? 1 : STAGES[i].u + (STAGES[i + 1].u - STAGES[i].u) * k);

export default function MountainScene({ target, onProgress, low, calm }) {
  const box = useRef(), mist = useRef();
  useEffect(() => {
    const canvas = document.createElement('canvas'), el = box.current; el.prepend(canvas);
    const w = new World(canvas, { low, calm }), built = new Map(); let u = target.current, busy = false, gone = false, shown = -1; w.ctl = { s: 0 }; const edge = (i) => edgeAt(i, w.w < 820 ? 0.24 : 0.5);
    const stage = (v) => { let i = 0; while (i < STAGES.length - 1 && v > edge(i)) i++; return i; };
    const far = low ? 1 : STAGES.length; // phones keep only the nearest places in memory
    const get = async (i) => {
      busy = true;
      try { const s = await w.build(STAGES[i].spec); if (gone) { w.free(s); return; } built.set(i, s); for (const [k, v] of built) if (Math.abs(k - stage(u)) > far && v !== w.now) { built.delete(k); w.free(v); } } catch (e) { console.error(e); STAGES[i].tried = (STAGES[i].tried ?? 0) + 1; } finally { busy = false; }
    };
    const theme = () => w.setDark(document.documentElement.dataset.theme === 'dark'); theme(); addEventListener('themechange', theme);
    let raf, last = performance.now();
    const tick = (ms) => {
      raf = requestAnimationFrame(tick); const dt = Math.min(0.25, (ms - last) / 1000), goal = target.current; last = ms;
      u = calm ? goal : u + (goal - u) * (1 - Math.exp(-10 * dt)); if (Math.abs(goal - u) < 0.00002) u = goal;
      const i = stage(u), a = edge(i - 1), b = edge(i), scene = built.get(i);
      if (scene && w.now !== scene) w.use(scene, { keep: true });
      if (scene || !w.now) w.ctl.s = Math.max(0.0001, clamp((u - a) / (b - a)));
      // Cloud drifts across while one height changes to the next. If the next place is not ready, the last one stays in view.
      const near = Math.min(i ? u - a : 1, i < STAGES.length - 1 ? b - u : 1), m = !w.now ? 1 : scene ? 1 - smooth(0.001, 0.014, near) : 0; if (m !== shown) { shown = m; mist.current.style.opacity = m; }
      if (!busy) { let want = -1; for (let k = 0; k <= far && want < 0; k++) want = [i + k, i - k].find((n) => STAGES[n] && !built.has(n) && (STAGES[n].tried ?? 0) < 3) ?? -1; if (want >= 0) get(want); }
      const tall = w.w < 820; w.shift = tall ? [0, 0.23 - 0.24 * smooth(0.02, 0.12, u)] : [-0.2, 0]; onProgress?.(u);
    };
    raf = requestAnimationFrame(tick);
    return () => { gone = true; cancelAnimationFrame(raf); removeEventListener('themechange', theme); for (const s of built.values()) if (s !== w.now) w.free(s); w.dispose(); canvas.remove(); };
  }, [low, calm, target, onProgress]);
  return <div className="peak" ref={box}><div className="mist" ref={mist} /></div>;
}
