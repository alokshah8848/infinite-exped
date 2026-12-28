// 360 degree tour: stand on a summit or viewpoint and look all the way around.
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import * as THREE from 'three';
import { metres, useTitle } from '../api.js';
import { tr } from '../i18n/index.js';
import { clamp } from '../three/geo.js';
import { World, device } from '../three/world.js';

const VIEWS = [
  { id: 'everest', name: 'Everest summit', at: { lat: 27.9881, lon: 86.925 }, alt: 8849, peak: 1, start: 'Lhotse' },
  { id: 'ama-dablam', name: 'Ama Dablam summit', at: { lat: 27.8612, lon: 86.8614 }, alt: 6812, peak: 1, start: 'Everest' },
  { id: 'island-peak', name: 'Island Peak summit', at: { lat: 27.9226, lon: 86.9361 }, alt: 6189, peak: 1, start: 'Lhotse' },
  { id: 'kala-patthar', name: 'Kala Patthar', at: { lat: 27.9956, lon: 86.8285 }, alt: 5545, start: 'Everest' },
  { id: 'gokyo-ri', name: 'Gokyo Ri', at: { lat: 27.9617, lon: 86.6829 }, alt: 5357, start: 'Everest' },
];
const PEAKS = [['Everest', 27.9881, 86.925, 8849], ['Lhotse', 27.9617, 86.933, 8516], ['Makalu', 27.8897, 87.0888, 8485], ['Cho Oyu', 28.0942, 86.6608, 8188], ['Gyachung Kang', 28.0981, 86.7422, 7952], ['Nuptse', 27.9664, 86.89, 7861], ['Changtse', 28.0247, 86.9142, 7543], ['Baruntse', 27.8717, 86.9797, 7162], ['Pumori', 28.0147, 86.8281, 7161], ['Ama Dablam', 27.8612, 86.8614, 6812], ['Kangtega', 27.795, 86.818, 6782], ['Thamserku', 27.7903, 86.7869, 6608], ['Cholatse', 27.9169, 86.7667, 6440]].map(([name, lat, lon, alt]) => ({ name, lat, lon, alt }));
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export default function Tour() {
  useTitle('360 degree summit view');
  const [params, setParams] = useSearchParams(), view = VIEWS.find((v) => v.id === params.get('from')) ?? VIEWS[0];
  const box = useRef(), names = useRef(), compass = useRef(), w = useRef(), look = useRef({ yaw: 0, pitch: 0, yawTo: 0, pitchTo: 0, fov: 62, idle: 0, sensor: null }), [state, setState] = useState('loading'), [sensor, setSensor] = useState(false);
  const canSense = typeof DeviceOrientationEvent !== 'undefined' && window.isSecureContext && matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    const canvas = document.createElement('canvas'), el = box.current, L = look.current; el.prepend(canvas); let world;
    try { world = new World(canvas, device()); } catch { setState('failed'); return undefined; } w.current = world;
    const f = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), tilt = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2), z = new THREE.Vector3(0, 0, 1); let last = performance.now();
    world.aim = (cam) => {
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (!world.calm && !L.sensor && now > L.idle) L.yawTo -= dt * 0.035; // slow turn until someone takes over
      const k = 1 - Math.exp(-9 * dt); L.yaw += (L.yawTo - L.yaw) * k; L.pitch += (L.pitchTo - L.pitch) * k; const wide = world.w > world.h ? L.fov * 0.8 : L.fov; if (cam.fov !== wide) { cam.fov = wide; cam.updateProjectionMatrix(); }
      if (L.sensor) { const s = L.sensor, r = THREE.MathUtils.degToRad; e.set(r(s.beta), r(s.alpha), -r(s.gamma), 'YXZ'); cam.quaternion.setFromEuler(e).multiply(tilt).multiply(q.setFromAxisAngle(z, -r(screen.orientation?.angle ?? 0))); cam.getWorldDirection(f); L.yaw = L.yawTo = Math.atan2(f.x, f.z); L.pitch = L.pitchTo = Math.asin(f.y); } else { f.set(Math.sin(L.yaw) * Math.cos(L.pitch), Math.sin(L.pitch), Math.cos(L.yaw) * Math.cos(L.pitch)).add(cam.position); cam.lookAt(f); }
    };
    world.onFrame = () => {
      const { camera, w: W, h: H } = world; camera.updateMatrixWorld(); const used = [];
      for (const n of names.current.children) { const d = n.peak; let on = d?.seen; if (on) { f.copy(d.pos).multiplyScalar(1000).add(camera.position).project(camera); on = f.z < 1 && Math.abs(f.x) < 0.96 && Math.abs(f.y) < 0.92; if (on) { const x = ((f.x + 1) / 2) * W, y = ((1 - f.y) / 2) * H; let up = 46; while (used.some((u) => Math.abs(u[0] - x) < 104 && Math.abs(u[1] - (y - up)) < 40)) up += 44; used.push([x, y - up]); n.style.transform = `translate(${x}px, ${y}px)`; n.style.setProperty('--up', `${up}px`); } } n.style.visibility = on ? 'visible' : 'hidden'; }
      const deg = ((180 - (L.yaw * 180) / Math.PI) % 360 + 360) % 360; if (compass.current) compass.current.textContent = tr(`Looking ${DIRS[Math.round(deg / 45) % 8]}`);
    };
    const pts = new Map(); let pinch = 0; const touch = () => { L.idle = performance.now() + 12000; world.dirty = true; };
    const down = (ev) => { pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); canvas.setPointerCapture(ev.pointerId); touch(); };
    const move = (ev) => { const p = pts.get(ev.pointerId); if (!p) return; const dx = ev.clientX - p.x, dy = ev.clientY - p.y; p.x = ev.clientX; p.y = ev.clientY; if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoom((pinch - d) * 0.12); pinch = d; } else { const s = (L.fov / 62) * 0.0032; L.yawTo += dx * s; L.pitchTo = clamp(L.pitchTo + dy * s, -1.35, 1.35); } touch(); };
    const up = (ev) => { pts.delete(ev.pointerId); pinch = 0; }; const wheel = (ev) => { ev.preventDefault(); zoom(ev.deltaY * 0.03); };
    const zoom = (v) => { L.fov = clamp(L.fov + v, 22, 80); touch(); }; L.zoom = zoom; L.touch = touch;
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('wheel', wheel, { passive: false });
    return () => { world.dispose(); canvas.remove(); w.current = null; };
  }, []);

  useEffect(() => {
    let live = true; setState('loading'); const world = w.current; if (!world) return undefined;
    for (const n of names.current.children) n.peak = null;
    world.show({ kind: 'lookout', ...view }).then((ok) => { if (!ok || !live) return; const s = world.now, L = look.current;
      [...names.current.children].forEach((n, i) => { const p = PEAKS[i], d = s.dir(p); n.peak = view.name.startsWith(p.name) || d.d < 900 ? null : d; if (p.name === view.start) { L.yaw = L.yawTo = d.yaw + 0.25; L.pitch = L.pitchTo = clamp(d.pitch * 0.5 - 0.05, -0.4, 0.3); } });
      L.idle = performance.now() + 2500; setState('ready'); world.dirty = true; }).catch((e) => { console.error(e); if (live) setState('failed'); });
    return () => { live = false; };
  }, [view]);

  useEffect(() => { if (!sensor) { look.current.sensor = null; return undefined; } const on = (e) => { if (e.beta !== null) look.current.sensor = e; }; addEventListener('deviceorientation', on); return () => removeEventListener('deviceorientation', on); }, [sensor]);
  const sense = async () => { if (sensor) { setSensor(false); return; } try { if (DeviceOrientationEvent.requestPermission && (await DeviceOrientationEvent.requestPermission()) !== 'granted') return; setSensor(true); } catch { setSensor(false); } };
  const key = (e) => { const L = look.current, s = { ArrowLeft: [0.2, 0], ArrowRight: [-0.2, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key]; if (s) { e.preventDefault(); L.yawTo += s[0]; L.pitchTo = clamp(L.pitchTo + s[1], -1.35, 1.35); L.touch?.(); } else if (e.key === '+' || e.key === '=') L.zoom?.(-6); else if (e.key === '-') L.zoom?.(6); };
  return (
    <main className="tour" data-state={state}>
      <div className="tour-view" ref={box} tabIndex={0} role="application" aria-label={tr('360 degree view from {place}. Use the arrow keys to look around.', { place: tr(view.name) })} onKeyDown={key}>
        <div className="tour-names" ref={names} aria-hidden="true">{PEAKS.map((p) => <span key={p.name}><b>{tr(p.name)}<small>{metres(p.alt)}</small></b></span>)}</div>
      </div>
      {state !== 'ready' && <p className="tour-note">{state === 'failed' ? <>{tr('The 3D view could not load on this device.')} <Link to="/trips">{tr('See all trips')}</Link></> : tr('Climbing to {place}', { place: tr(view.name) })}</p>}
      <div className="tour-head"><h1>{tr(view.name)}</h1><p><strong>{metres(view.alt)}</strong> <span ref={compass} /></p></div>
      <div className="tour-tools">{canSense && <button className="btn quiet" aria-pressed={sensor} onClick={sense}>{tr(sensor ? 'Drag instead' : 'Move phone to look')}</button>}<button className="round" onClick={() => look.current.zoom?.(-10)} aria-label={tr('Zoom in')}>+</button><button className="round" onClick={() => look.current.zoom?.(10)} aria-label={tr('Zoom out')}>&minus;</button></div>
      <div className="legs tour-stops" role="group" aria-label={tr('Viewpoints')}>{VIEWS.map((v) => <button key={v.id} aria-pressed={v === view} onClick={() => setParams({ from: v.id }, { replace: true })}>{tr(v.name)}</button>)}</div>
    </main>);
}
