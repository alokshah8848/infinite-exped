// Every kind of scene. Each returns { group, update(t, dt, control), focus, view } and is built around real terrain.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bestView, clamp, findPath, lerp, loadRegion, placeNamed, seeded, settle, smooth, smoothPath } from './geo.js';
import { farMesh, makeSpot, sink, waterMaterial, tex } from './ground.js';
import { model, plant } from './nature.js';
import { duffel, person, WALK_SPEED } from './people.js';
import * as set from './sets.js';
import * as car from './vehicles.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const LOOK = { mustang: { dry: 1, snow: 5900 }, circuit: { snow: 5200 }, rara: { snow: 4300 } };
const TRY = { trekker: { pack: '#274d63', hat: '#8e3430' }, sherpa: { pack: '#5d2c27' }, friend: { pack: '#3d5644' } };
// Who you meet along the way: Sherpa dress in the Khumbu, gunyu cholo and daura suruwal elsewhere
const HOST = (region) => (region === 'khumbu' ? 'sherpani' : 'didi');

async function base(spec) {
  const R = await loadRegion(spec.region), look = { ...LOOK[spec.region], ...(spec.snow && { snow: spec.snow }) }, rnd = seeded(97 + (spec.seed ?? 1) * 131);
  const any = { x: (rnd() - 0.5) * R.size * 0.3, z: (rnd() - 0.5) * R.size * 0.3 };
  const point = (p, alt) => (p ? settle(R, p, alt) : alt ? settleAny(R, any, alt) : any);
  return { R, look, rnd, point, dry: !!look.dry };
}
function settleAny(R, c, alt) { let best = c, cost = 1e9; for (let i = -30; i <= 30; i++) for (let j = -30; j <= 30; j++) { const x = c.x + i * 420, z = c.z + j * 420; if (Math.max(Math.abs(x), Math.abs(z)) > R.half * 0.85) continue; const k = Math.abs(R.height(x, z) - alt) + Math.hypot(i, j) * 6; if (k < cost) { cost = k; best = { x, z }; } } return best; }
async function assemble(W, R, spot, look, group = new THREE.Group()) {
  const far = await farMesh(R, W.low ? 224 : 320, spot.origin, look); sink(far, spot.origin.x, spot.origin.z, Math.max(2600, spot.length * 1.6) * 0.9); group.add(spot.group, far); return group;
}
// Pick the part of a route where you walk towards the best view
function stretch(R, line, gap, length, wantTop) {
  const n = Math.max(4, Math.round(length / gap)); if (line.length <= n + 2) return { from: 0, n: line.length };
  let best = { score: -9, from: 0 };
  for (let i = 0; i < 9; i++) { const k = Math.round((0.08 + 0.84 * (wantTop ? 0.6 + i * 0.05 : i / 8)) * (line.length - n - 1)), a = line[k], b = line[Math.min(line.length - 1, k + n)], v = bestView(R, a.x, a.z), h = Math.atan2(b.x - a.x, b.z - a.z); const s = v.score - Math.abs(turn(v.angle, h)) * 0.4 - Math.abs(R.height(b.x, b.z) - R.height(a.x, a.z)) / length; if (s > best.score) best = { score: s, from: k }; }
  return { from: best.from, n };
}
const along = (c, heading, len, gap, bend = 0.25) => { const p = []; let x = c.x - Math.sin(heading) * len * 0.35, z = c.z - Math.cos(heading) * len * 0.35, a = heading; for (let i = 0; i * gap <= len; i++) { p.push({ x, z }); a = heading + Math.sin((i * gap) / len * 5) * bend; x += Math.sin(a) * gap; z += Math.cos(a) * gap; } return p; };
const put = (g, o, x, y, z, yaw = 0) => { o.position.set(x, y, z); o.rotation.y = yaw; g.add(o); return o; };

const summitOf = (R, p) => { const c = R.project(p); let h = -1, best = c; for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) { const x = c.x + i * 40, z = c.z + j * 40, y = R.height(x, z); if (y > h) { h = y; best = { x, z }; } } return best; };
// The gentlest way off a summit
const ridge = (R, c, len, gap) => { let a = 0, low = 1e9; for (let k = 0; k < 36; k++) { const t = (k / 36) * 6.283, d = R.height(c.x, c.z) - R.height(c.x + Math.sin(t) * len * 1.6, c.z + Math.cos(t) * len * 1.6); if (d < low) { low = d; a = t; } } const p = []; for (let s = -8; s <= len; s += gap) p.push({ x: c.x + Math.sin(a) * s + Math.cos(a) * Math.sin(s * 0.06) * 1.6, z: c.z + Math.cos(a) * s - Math.sin(a) * Math.sin(s * 0.06) * 1.6 }); return p; };

// ---- Walking ------------------------------------------------------------------------------
export async function walk(W, spec) {
  const { R, look, rnd, point, dry } = await base(spec), LEN = spec.length ?? 120, gap = 0.8;
  const end = spec.peak ? summitOf(R, spec.goal) : point(spec.goal, spec.alt), start = spec.from ? point(spec.from) : null; let line;
  if (start && Math.hypot(start.x - end.x, start.z - end.z) > 400) { const full = smoothPath(findPath(R, start, end), 12, 3), s = stretch(R, full, 12, LEN + 30, spec.summit); line = smoothPath(full.slice(s.from, s.from + s.n + 1), gap, 1); } else { const v = bestView(R, end.x, end.z); line = spec.peak ? ridge(R, end, LEN, gap) : along(end, v.angle + (spec.bend ?? 0.35), LEN, gap); }
  if (spec.down && R.height(line.at(-1).x, line.at(-1).z) > R.height(line[0].x, line[0].z)) line.reverse();
  const mid = spec.peak ? line[10] : line[line.length >> 1], midAlt = R.height(mid.x, mid.z), hd = Math.atan2(line.at(-1).x - line[0].x, line.at(-1).z - line[0].z), view = bestView(R, mid.x, mid.z), side = turn(hd, view.angle) > 0 ? 1 : -1, pads = [], put2 = [];
  const beside = (s, off, r) => { const i = clamp(Math.round(s / gap), 1, line.length - 2), a = line[i - 1], b = line[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z), p = { x: line[i].x - mid.x + ((b.z - a.z) / l) * off, z: line[i].z - mid.z - ((b.x - a.x) / l) * off, r }; pads.push(p); return { p, yaw: Math.atan2(b.x - a.x, b.z - a.z) }; };
  for (const x of spec.extras ?? []) { if (x === 'tents') put2.push(['tents', beside(LEN * 0.62, 13, 9)]); if (x === 'lodge') put2.push(['lodge', beside(LEN * 0.6, 14, 9)]); if (x === 'temple') put2.push(['temple', beside(LEN * 0.72, 24, 14)]); if (x === 'houses') put2.push(['houses', beside(LEN * 0.45, 15, 20)], ['houses', beside(LEN * 0.55, -17, 20)]); }
  const spot = await makeSpot(R, mid, { path: line, kind: 'trail', low: W.low, alt: spec.exact ? spec.alt : 0, pads, ...look, rough: spec.rough ?? (midAlt > 6000 ? 0.6 : 1) }), g = await assemble(W, R, spot, look);
  g.add(await plant(spot, { alt: midAlt, low: W.low, dry, seed: 5 + (spec.seed ?? 1), clear: 1.6, forest: spec.forest ?? (spec.extras?.includes('houses') ? 0.4 : 1), keep: pads.map((p) => ({ ...p, r: p.r + 1 })) }));
  const extras = [];
  for (const [k, { p, yaw }] of put2) {
    if (k === 'tents') { ['#f0a21c', '#e0641f', '#f0a21c', '#2f78a8'].forEach((c, i) => { const x = p.x + ((i % 2) - 0.5) * 6, z = p.z + ((i >> 1) - 0.5) * 6; put(g, set.tent(c), x, spot.height(x, z), z, yaw + 1.2 + i * 0.3); }); g.add(set.flags([p.x - 9, p.y + 5, p.z - 6], [p.x + 9, p.y + 4, p.z + 6], { n: 32 })); }
    if (k === 'lodge') put(g, set.lodge(spec.lodge), p.x, p.y, p.z, yaw - Math.PI / 2 );
    if (k === 'temple') put(g, set.pagoda(), p.x, p.y, p.z, yaw - Math.PI / 2);
    if (k === 'houses') { const h = put(g, set.street(rnd, 34), p.x, p.y, p.z, 0); const q = spot.at(LEN / 2); h.rotation.y = Math.atan2(q.x - p.x, q.z - p.z); }
  }
  if (spec.extras?.includes('gliders')) for (let i = 0; i < 4; i++) { const c = car.canopy(['#f5a81c', '#c8423a', '#3a8052', '#7a4fa0'][i]); g.add(c); extras.push((t) => { const a = t * 0.07 + i * 1.7, r = 45 + i * 22; c.position.set(Math.sin(view.angle) * 130 + Math.sin(a) * r, 24 + i * 11 + Math.sin(t * 0.3 + i) * 5, Math.cos(view.angle) * 130 + Math.cos(a) * r); c.rotation.set(0, a + Math.PI / 2, -0.22); }); }
  if (spec.top) { const e = spot.at(LEN * (spec.topAt ?? 0.12)); const w = hd + (spec.down ? Math.PI : 0) + clamp(turn(hd + (spec.down ? Math.PI : 0), view.angle), -0.85, 0.85), fx = e.x + Math.cos(w) * 0.9 + Math.sin(w) * 1.6, fz = e.z - Math.sin(w) * 0.9 + Math.cos(w) * 1.6; put(g, set.nepalFlag(), fx, spot.height(fx, fz) - 0.1, fz, w + Math.PI); for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4; g.add(set.flags([e.x, e.y + 1.1, e.z + 0.9], [e.x + Math.sin(a) * 6, spot.height(e.x + Math.sin(a) * 6, e.z + Math.cos(a) * 6) + 0.25, e.z + Math.cos(a) * 6], { sag: 0.25, n: 15, size: 0.28 })); } }
  const cold = midAlt > 5700, gear = { gear: cold ? 'summit' : 'trek', alt: midAlt, low: W.low }, who = [await person('trekker', { ...TRY.trekker, ...(cold && { hat: '#c98a22' }), ...gear })];
  if (!spec.solo) { who.push(await person('sherpa', { ...TRY.sherpa, ...gear })); if (!W.low) who.push(await person('friend', { ...TRY.friend, ...(cold && { hat: '#2b3440' }), ...gear })); }
  // People of the village beside the trail, greeting you as you pass
  const folk = [], meet = async (w, d, off) => { const q = spot.at(d), p = await person(w, { low: W.low }), x = q.x + Math.cos(q.yaw) * off, z = q.z - Math.sin(q.yaw) * off; p.play('idle', { at: d % 4 }).greet(); put(g, p.root, x, spot.height(x, z) - 0.01, z, q.yaw + (off > 0 ? -1 : 1) * 1.9); folk.push(p); };
  if (spec.extras?.includes('lodge')) await meet(HOST(spec.region), LEN * 0.6, -2.1);
  if (spec.extras?.includes('houses')) { await meet('didi', LEN * 0.5, -2.1); if (!W.low) await meet('dai', LEN * 0.5 + 1.3, -2.5); }
  const lead = spec.solo ? [0] : spec.ahead ? [0, 3.2, 5.6] : [0, 3.4, -2.9]; who.forEach((p) => { p.play('walk'); g.add(p.root); });
  let s = spec.solo ? 0 : 12, face = 1, was = null, pace = 1;
  const focus = V(0, 0, 0), q0 = {};
  const place = (p, d) => { const q = spot.at(clamp(d, 0.5, spot.length - 2)); p.root.position.set(q.x, spot.height(q.x, q.z) - 0.015, q.z); return q; };
  return {
    group: g, focus, spot, view: view.angle, alt: midAlt + spot.origin.y * 0, end: () => s > spot.length - 14,
    update(t, dt, ctl) {
      if (ctl) { const want = lerp(6, spot.length - 6, ctl.s); if (was === null) was = s = want; s = want; const v = Math.abs(s - was) / Math.max(dt, 0.004); if (Math.abs(s - was) > 0.002) face = Math.sign(s - was); was = s; pace = v > 0.05 ? clamp(v / WALK_SPEED, 0.5, 2.6) : 0; } else { s += dt * WALK_SPEED * 0.82; if (s > spot.length - 10) s = 12; pace = 0.82; }
      who.forEach((p, i) => { const q = place(p, s + lead[i]); const yaw = q.yaw + (face < 0 ? Math.PI : 0); p.yaw ??= yaw; p.yaw += turn(p.yaw, yaw) * (1 - Math.exp(-6 * dt)); p.root.rotation.y = p.yaw; if (pace > 0) p.play('walk').speed(pace); else p.play('look', { fade: 0.45 }); p.update(dt); });
      const q = spot.at(s); focus.set(q.x, who[0].root.position.y + 1.15, q.z); for (const p of folk) if (p.root.position.distanceToSquared(focus) < 1600) p.update(dt); q0.yaw = q.yaw; extras.forEach((f) => f(t));
    },
    // Walk a little behind and to the side, turned towards the best view
    cam: () => ({ yaw: q0.yaw + clamp(turn(q0.yaw, view.angle), -0.85, 0.85), dist: spec.dist ?? 5.2, up: 0.55, look: 0.35, side }), shadow: 14,
  };
}

// ---- Resting: lodge, tents, city, waiting places --------------------------------------------
async function still(W, spec, { r = 16, dress, dist = 9, up = 1.4, alt, forest = 1, people = true, face = 0, look2 = 0.2, sway = 0.35, water = false, cam }) {
  const { R, look, rnd, point, dry } = await base(spec), c = point(spec.at ?? spec.goal, alt ?? spec.alt), view = bestView(R, c.x, c.z), a = view.angle, h = R.height(c.x, c.z);
  const spot = await makeSpot(R, c, { kind: 'none', low: W.low, pads: [{ x: 0, z: 0, r }], ...look }), g = await assemble(W, R, spot, look), y = spot.pads[0].y;
  const F = [Math.sin(a), Math.cos(a)], S = [Math.cos(a), -Math.sin(a)], ctx = { g, y, a, rnd, spot, alt: h, people: [], ticks: [], at: (x, z, yy = 0) => [S[0] * x + F[0] * z, y + yy, S[1] * x + F[1] * z] }; // x = right/left of view, z = into the view
  ctx.put = (o, x, z, yaw = 0, yy = 0) => put(g, o, ...ctx.at(x, z, yy), a + yaw);
  ctx.person = async (who, x, z, yaw, act = 'idle', o = {}) => { const p = await person(who, { ...TRY[who], low: W.low, ...o }); p.play(act, { at: rnd() * 4 }); if (o.greet) p.greet(); ctx.put(p.root, x, z, yaw, o.y ?? 0); ctx.people.push(p); return p; };
  await dress(ctx); g.add(await plant(spot, { alt: h, low: W.low, dry, seed: spec.seed, clear: 3, forest, keep: [{ x: 0, z: 0, r: r * 1.08 }] }));
  if (water) { const w = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000, 1, 1).rotateX(-Math.PI / 2), waterMaterial('#2f5f6d', 0.35, 0)); const uv = w.geometry.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 6000, uv.getY(i) * 6000); w.position.y = y - 0.9; g.add(w); }
  const focus = V(...ctx.at(...(cam?.at ?? [0, 0]), 1.15)); ctx.focus = focus;
  return { group: g, focus, spot, view: a, update(t, dt) { ctx.people.forEach((p) => p.update(dt)); ctx.ticks.forEach((f) => f(t, dt)); }, cam: (t) => ({ yaw: a + face + Math.sin(t * 0.11) * sway, dist, up, look: look2 }), shadow: r + 12 };
}
export const stay = (W, spec) => still(W, spec, { r: 15, dist: 10.5, up: 1.1, cam: { at: [-0.5, 1] }, async dress(c) {
  c.put(set.lodge(), 7.5, 7.5, -Math.PI / 2 - 0.55); await c.person('trekker', -1.2, 2.2, Math.PI - 0.6, 'sit', { pack: null }); const chair = (await model('nature/chair')).scene.clone(); c.put(chair, -1.2, 2.05, Math.PI - 0.6);
  await c.person('sherpa', 0.5, 1.2, -1.2, 'look', { pack: null }); await c.person(HOST(spec.region), 2.1, 1.5, Math.PI + 0.35, 'idle', { greet: 1 }); if (!W.low) await c.person('friend', -2.9, 1.4, 1.5, 'idle', { pack: null }); c.put(duffel(), 1.6, 2.6, 0.4); c.put(duffel('#2c5f86'), 2.2, 3.1, 1.1);
} });
export const camp = (W, spec) => still(W, spec, { r: 15, dist: 9.5, up: 1.1, water: /Phewa/.test(spec.at?.name ?? ''), cam: { at: [0, 1.5] }, async dress(c) {
  if (!spec.plain) [['#f0a21c', -4.8, 5.5], ['#e0641f', 4.6, 6.2], ['#f0a21c', -7.5, 1.5], ['#2f78a8', 7.6, 2]].forEach(([k, x, z], i) => { const t = c.put(set.tent(k), x, z, Math.PI + (i % 2 ? 0.6 : -0.6)); if (spec.time === 'evening' && i < 2) t.userData.glow.emissiveIntensity = 0.55; });
  if (c.alt > 2500) c.g.add(set.flags(c.at(-10, 7, 4.4), c.at(10, 8, 4.8), { n: 36 }));
  if (spec.fire) { const f = c.put(set.fire(), 0, 2.4); c.ticks.push((t) => { f.userData.light.intensity = 12 + Math.sin(t * 11) * 2 + Math.sin(t * 23) * 1.5; }); }
  const ch = (await model('nature/chair')).scene; for (const [w, x, z, r] of [['trekker', -1.5, 1.8, 1.1], ['friend', 1.5, 1.8, -1.1]].slice(0, W.low ? 1 : 2)) { c.put(ch.clone(), x, z, r); await c.person(w, x, z, r, 'sit', { pack: null }); } await c.person('sherpa', 0.3, 3.9, Math.PI, 'look', { pack: null });
} });
export const film = (W, spec) => still(W, spec, { r: 17, dist: 9, up: 1.1, look2: 0.9, sway: 0.2, cam: { at: [0, 1] }, async dress(c) {
  c.put(set.screen(), 0, 9, Math.PI); const ch = (await model('nature/chair')).scene; for (const [i, w] of ['trekker', 'friend', 'guest', 'sherpa'].slice(0, W.low ? 3 : 4).entries()) { const x = (i - 1.5) * 1.15; c.put(ch.clone(), x, 1.6, 0); await c.person(w, x, 1.6, 0, 'sit', { pack: null }); }
  for (const [k, x, z] of [['#f0a21c', -8.5, 4], ['#e0641f', 8.6, 4.4], ['#f0a21c', -9.5, 8]]) c.put(set.tent(k), x, z, Math.PI * 0.8).userData.glow.emissiveIntensity = 0.7;
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd48a' })); b.position.set(...c.at(s * (5 + i * 0.35), -2 + i * 1.2, 2.9 - Math.sin((i / 8) * Math.PI) * 0.5)); c.g.add(b); }
} });
export const city = (W, spec) => still(W, { ...spec, at: spec.at ?? placeNamed('Kathmandu') }, { r: spec.stupa ? 34 : 30, dist: 11, up: 0.9, forest: 0.4, look2: 1.6, cam: { at: [0, -2] }, async dress(c) {
  const paved = new THREE.Mesh(new THREE.CircleGeometry(32, 48).rotateX(-Math.PI / 2), await pave('concrete_pavement', 16)); paved.receiveShadow = true; paved.position.set(...c.at(0, 0, 0.05)); c.g.add(paved);
  if (spec.stupa) { const s = c.put(set.stupa(), 0, 23, Math.PI); s.scale.setScalar(0.9); } else c.put(set.pagoda(), 2, 19, Math.PI);
  for (const s of [-1, 1]) c.put(set.street(c.rnd, 38), s * 17, 6, s > 0 ? -Math.PI / 2 : Math.PI / 2);
  const lamp = (await model('nature/lamp')).scene; for (const s of [-1, 1]) for (const z of [-2, 9]) c.put(lamp.clone(), s * 9, z, s * 1.57);
  await c.person('trekker', -0.6, -2, 0.5, 'look', { hat: null }); await c.person('sherpa', 0.7, -1.2, -2.2, 'idle', { hat: null, pack: null }); await c.person('didi', 2.5, -0.6, Math.PI - 0.5, 'idle', { greet: 1 }); if (!W.low) { await c.person('dai', 3.6, 0.2, Math.PI - 0.7, 'idle'); const w = await c.person('didi', -4, 5, 0, 'walk'); const o = w.root.position.clone(); c.ticks.push((t) => { const d = (t * 1.3) % 16; w.root.position.set(o.x + Math.sin(c.a + 0.9) * (d - 8), o.y, o.z + Math.cos(c.a + 0.9) * (d - 8)); w.root.rotation.y = c.a + 0.9; }); }
} });
// A temple courtyard: Newar pagoda, white stupa or the palace-temple of Janakpur
export const temple = (W, spec) => still(W, { ...spec, at: spec.at ?? null }, { r: 36, dist: 11, up: 0.9, forest: 0.35, look2: spec.style === 'pagoda' ? 1.5 : 1.9, sway: 0.25, cam: { at: [0, -2] }, async dress(c) {
  const paved = new THREE.Mesh(new THREE.CircleGeometry(35, 48).rotateX(-Math.PI / 2), await pave('concrete_pavement', 16, '#d8cbb8')); paved.receiveShadow = true; paved.position.set(...c.at(0, 0, 0.05)); c.g.add(paved);
  if (spec.style === 'palace') c.put(set.palace(), 0, 25, Math.PI).scale.setScalar(0.85); else if (spec.style === 'stupa') c.put(set.stupa(!spec.plain), 0, 24, Math.PI).scale.setScalar(0.8); else c.put(set.pagoda(), 1.5, 18, Math.PI);
  const post = new THREE.MeshStandardMaterial({ color: '#6b4a30', roughness: 0.8 }); for (const x of [-4.6, 4.6]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4, 12), post); p.castShadow = true; c.put(p, x, 5.5, 0, 2); } c.put(set.garland(9.2, 0.55), 0, 5.5, 0, 3.9);
  for (const [x, z] of W.low ? [[-3.2, 3.6]] : [[-3.4, 3.6], [3.4, 3.6]]) c.put(set.lamps(9, 0.42), x, z, 0, 0.06); if (spec.style === 'stupa') c.g.add(set.flags(c.at(-15, 10, 6), c.at(15, 11, 6.5), { n: 40 }));
  await c.person('trekker', -0.9, -1.6, 0.3, 'look', { hat: null, pack: null }); await c.person('didi', 0.6, -0.9, -0.3, 'idle', { greet: 1 }); await c.person('sherpa', 1.9, -1.5, -0.8, 'idle', { hat: null, pack: null }); if (!W.low) { await c.person('dai', -2.6, 3.0, 0.1, 'idle', { greet: 1 }); await c.person('sherpani', 3.2, 2.9, -0.2, 'idle', { greet: 1 }); }
} });
export const yoga = (W, spec) => still(W, spec, { r: 14, forest: 0.12, dist: 9.5, up: 1.1, look2: 0.6, cam: { at: [0, 2] }, async dress(c) {
  for (const [i, [w, x, z]] of [['trekker', -1.7, 2], ['friend', 1.7, 2], ['guest', 0, 0.6], ['sherpani', 0, 4.4]].slice(0, 4).entries()) { if (W.low && i === 2) continue; const mat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.025, 1.9), new THREE.MeshStandardMaterial({ color: ['#7a4fa0', '#2c5f86', '#3a8052', '#c4532d'][i], roughness: 0.95 })); mat.receiveShadow = true; c.put(mat, x, z, 0, 0.02); const p = await c.person(w, x, z, i === 3 ? Math.PI : 0, 'idle', { hat: null, pack: null }); let a = i * 0.3; const up = p.update; p.update = (dt) => { a += dt; up.call(p, dt); }; p.pose = (q) => { const k = 0.5 - 0.5 * Math.cos(a * 0.7), y = lerp(-0.9, 1, k), s = Math.sqrt(Math.max(0.02, 1 - y * y)); q.arms([s + 0.08, y, 0.06], [s * 0.7 + 0.02, y + 0.05, 0.06], [-s - 0.08, y, 0.06], [-s * 0.7 - 0.02, y + 0.05, 0.06]); }; }
  c.g.add(set.flags(c.at(-9, 9, 3.6), c.at(9, 9, 4), { n: 28 })); c.put(set.lamps(5, 0.4), 0, 5.6, 0, 0.02);
} });
export const sketch = (W, spec) => still(W, spec, { r: 14, forest: 0.12, dist: 7.6, up: 1.0, look2: 0.35, cam: { at: [0, 1.6] }, async dress(c) {
  const ch = (await model('nature/chair')).scene; for (const [w, x, r] of [['trekker', -1.7, 0.25], ['friend', 1.3, -0.2], ['guest', 3.6, -0.35]].slice(0, W.low ? 2 : 3)) { c.put(ch.clone(), x, 1.4, r); const p = await c.person(w, x, 1.4, r, 'sit', { pack: null }); p.pose = (q) => q.arms([0.12, -0.55, 0.6], [0.05, 0.15, 1], [-0.25, -0.9, 0.3], [-0.05, -0.2, 0.9]); c.put(set.easel(), x + Math.sin(r) * 1.05, 1.4 + Math.cos(r) * 1.05, r + Math.PI); }
  await c.person('sherpa', -0.2, 0.4, 0.3, 'look', { pack: null });
} });
async function pave(name, n, color = '#ffffff') { const { tex } = await import('./ground.js'); const t = tex(name).clone(); t.repeat.set(n, n); t.needsUpdate = true; const nm = tex(`${name}-n`, false).clone(); nm.repeat.set(n, n); nm.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, normalMap: nm, roughness: 0.95, color }); }

export const buspark = (W, spec) => still(W, spec, { r: 34, dist: 11.5, up: 1.0, forest: 0.4, look2: 0.5, sway: 0.28, cam: { at: [-0.5, 1.5] }, async dress(c) {
  const lot = new THREE.Mesh(new THREE.CircleGeometry(38, 48).rotateX(-Math.PI / 2), await pave('asphalt_02', 13, '#a9a9a8')); lot.receiveShadow = true; lot.position.set(...c.at(0, 0, 0.06)); c.g.add(lot);
  const town = /Pokhara/.test(spec.at?.name ?? '') ? 'Pokhara' : 'Kathmandu'; c.put(set.shelter(town === 'Pokhara' ? 'पोखरा बसपार्क  Pokhara Bus Park' : 'काठमाडौँ बसपार्क  Kathmandu Bus Park'), -6.5, 6.5, Math.PI * 0.86);
  for (const [x, z, k, s, n] of [[11, 14, '#2f6d9c', '#f1f1ec', 'लोकल  Local'], [15.5, 15, '#3a8052', '#e3ab2d', 'Chitwan']].slice(0, W.low ? 1 : 2)) c.put(car.bus({ color: k, stripe: s, to: n, ours: false }).root, x, z, Math.PI * 0.93, 0.06);
  c.put(set.street(c.rnd, 62), 0, 27, Math.PI); const lamp = (await model('nature/lamp')).scene; for (const x of [-13, 13]) c.put(lamp.clone(), x, 5, 0);
  await c.person('trekker', -1.5, 1, 0.9, 'look', { hat: null }); await c.person('friend', -2.7, 1.7, 1.4, 'idle', { hat: null }); await c.person('sherpa', -0.2, 2.0, 2.6, 'wave', { hat: null, pack: null }); if (!W.low) { await c.person('dai', -8.2, 6.0, Math.PI * 0.86, 'sit'); await c.person('didi', -5.2, 5.2, Math.PI * 0.8, 'idle'); }
  for (const [k, x, z, r] of [['#c4532d', -2.2, 0.4, 0.3], ['#2c5f86', -3.1, 0.7, 1.2], ['#d99a24', -0.9, 0.2, 2]]) c.put(duffel(k), x, z, r, 0.06);
  // Your reserved bus pulls in and stops
  const b = car.bus({ to: spec.to ?? 'Pokhara' }); c.g.add(b.root); let old = null; c.ticks.push((t) => { const p = 1 - (1 - clamp(t / 6)) ** 3, x = lerp(34, 5.6, p); if (old !== null) b.roll(old - x); old = x; b.root.position.set(...c.at(x, 5.6 + (1 - p) * 3, 0.06)); b.root.rotation.y = c.a - Math.PI / 2 - 0.12 - (1 - p) * 0.12; });
} });
export const pickup = (W, spec) => still(W, spec, { r: 22, dist: 8.5, up: 0.9, forest: 0.7, look2: 0.3, sway: 0.4, cam: { at: [0, 1.5] }, async dress(c) {
  const town = /Kathmandu|Pokhara/.test(spec.at?.name ?? 'Kathmandu'); if (town) { const lot = new THREE.Mesh(new THREE.CircleGeometry(24, 40).rotateX(-Math.PI / 2), await pave('asphalt_02', 9, '#b3b2af')); lot.receiveShadow = true; lot.position.set(...c.at(0, 0, 0.05)); c.g.add(lot); c.put(set.street(c.rnd, 44), 0, 13, Math.PI); } else c.put(set.lodge(), -6, 9, Math.PI + 0.4);
  const j = car.scorpio(); c.g.add(j.root); let old = null; c.ticks.push((t) => { const p = 1 - (1 - clamp(t / 4.5)) ** 3, x = lerp(26, 2.3, p); if (old !== null) j.roll(old - x); old = x; j.root.position.set(...c.at(x, 4.3, 0.05)); j.root.rotation.y = c.a - Math.PI / 2 - 0.25; });
  await c.person('trekker', -1.6, 1.6, 1.1, 'look', { hat: null }); await c.person('sherpa', -0.4, 2.7, 1.6, 'wave', { hat: null, pack: null }); await c.person('dai', 0.9, 2.3, Math.PI + 0.3, 'idle', { greet: 1 }); if (!W.low) await c.person('friend', -2.8, 2.4, 1.2, 'idle', { hat: null }); c.put(duffel(), -2.1, 0.9, 0.5, 0.05); c.put(duffel('#2c5f86'), -1.0, 0.8, 1.5, 0.05);
} });
export const airport = (W, spec) => still(W, { ...spec, alt: 0 }, { r: 46, dist: 12, up: 1.1, forest: 0.3, look2: 0.7, sway: 0.3, cam: { at: [-1, 1] }, async dress(c) {
  const lot = new THREE.Mesh(new THREE.CircleGeometry(52, 56).rotateX(-Math.PI / 2), await pave('concrete_pavement', 9, '#c9c8c4')); lot.receiveShadow = true; lot.position.set(...c.at(0, 0, 0.06)); c.g.add(lot);
  const n = spec.at?.name ?? 'Kathmandu'; c.put(set.terminal(spec.big ? 'Tribhuvan International Airport' : `${n} Airport   Domestic`), -14, 34, Math.PI - 0.12);
  const p = spec.big ? car.airliner() : car.twinOtter(); c.put(p.root, spec.big ? 24 : 7.5, spec.big ? 26 : 10.5, spec.big ? -2.3 : -2.35, 0.06); if (!spec.big) c.ticks.push((t, dt) => p.spin(dt, smooth(2, 7, t)));
  await c.person('trekker', -1.6, 1.4, 0.7, 'look', { hat: null }); await c.person('friend', -2.9, 1.9, 0.9, 'idle', { hat: null }); await c.person('sherpa', -0.3, 2.6, 2.5, 'idle', { pack: null }); if (!W.low) await c.person('didi', 0.9, 2.2, Math.PI + 0.3, 'idle', { greet: 1 }); for (const [k, x, z, r] of [['#c4532d', -2.4, 0.6, 0.3], ['#2c5f86', -3.4, 0.9, 1.2], ['#d99a24', -1.0, 0.5, 2]]) c.put(duffel(k), x, z, r, 0.06);
} });

// ---- By road ------------------------------------------------------------------------------
async function drive(W, spec, kind) {
  const { R, look, dry, point } = await base(spec), paved = kind === 'bus', gap = 4, LEN = paved ? 760 : 460; let line;
  const end = kind === 'bus' ? R.project(placeNamed('Mugling')) : point(spec.goal ?? spec.at, spec.goal ? spec.alt : 0), start = kind === 'bus' ? R.project(placeNamed('Trishuli')) : spec.from ? point(spec.from) : { x: clamp(end.x + 6500, -R.half * 0.9, R.half * 0.9), z: clamp(end.z + 6500, -R.half * 0.9, R.half * 0.9) };
  const full = smoothPath(findPath(R, start, end, { steep: 16, low: paved ? 1.2 : 0.15 }), 12, 4), s = stretch(R, full, 12, LEN + 30); line = smoothPath(full.slice(s.from, s.from + s.n + 1), gap, 2);
  const mid = line[line.length >> 1], alt = R.height(mid.x, mid.z), spot = await makeSpot(R, mid, { path: line, kind: paved ? 'road' : 'dirt', low: W.low, ...look }), g = await assemble(W, R, spot, look);
  g.add(await plant(spot, { alt, low: W.low, dry, seed: 8 + spec.seed, clear: paved ? 6 : 4.4 })); const v = paved ? car.bus({ to: spec.title }) : kind === 'safari' ? car.jeep() : kind === 'motorbike' ? await rider('trekker', '#f5a81c') : car.scorpio(); g.add(v.root); const mate = kind === 'motorbike' ? await rider('sherpa', '#e9ecee') : null; if (mate) g.add(mate.root);
  const speed = paved ? 11 : 6.5, focus = V(0, 0, 0), half = v.length * 0.3; let d = 30, yaw = 0;
  const dust = paved ? null : (() => { const m = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(90 * 3), 3)), new THREE.PointsMaterial({ color: '#b9a588', size: 1.5, transparent: true, opacity: 0.09, depthWrite: false, map: puff() })); m.frustumCulled = false; g.add(m); return m; })();
  return { group: g, focus, spot, view: 0, update(t, dt) {
    d += speed * dt; if (d > spot.length - 40) d = 30; const a = spot.at(d + half), b = spot.at(d - half), off = paved ? 1.55 : 0; const sx = Math.cos(a.yaw) * off, sz = -Math.sin(a.yaw) * off; // keep left
    const bump = paved ? 0 : Math.sin(d * 1.7) * 0.02 + Math.sin(d * 3.1) * 0.015; v.root.position.set((a.x + b.x) / 2 + sx, (a.y + b.y) / 2 + 0.05 + bump, (a.z + b.z) / 2 + sz); yaw = Math.atan2(a.x - b.x, a.z - b.z); v.root.rotation.set(-Math.atan2(a.y - b.y, half * 2), yaw, paved ? 0 : Math.sin(d * 1.3) * 0.014, 'YXZ'); v.roll(speed * dt); v.tick?.(dt); if (mate) { const q = spot.at(Math.max(1, d - 7)), f = spot.at(Math.max(2, d - 6)); mate.root.position.set(q.x + Math.cos(q.yaw) * 0.7, q.y + 0.05, q.z - Math.sin(q.yaw) * 0.7); mate.root.rotation.set(-Math.atan2(f.y - q.y, 1), q.yaw, 0, 'YXZ'); mate.roll(speed * dt); mate.tick(dt); } focus.copy(v.root.position).y += 1.5;
    if (dust) { const p = dust.geometry.attributes.position; for (let i = 0; i < 90; i++) { const back = ((i * 0.37 + t * 5) % 16), q = spot.at(Math.max(1, d - 2 - back)); p.setXYZ(i, q.x + Math.sin(i * 7.7) * (0.6 + back * 0.12), q.y + 0.3 + back * 0.09 + Math.sin(i * 3.1) * 0.2, q.z + Math.cos(i * 5.3) * (0.6 + back * 0.12)); } p.needsUpdate = true; }
  }, cam: (t) => ({ yaw: yaw + (spec.seed % 2 ? 1 : -1) * (2.45 + Math.sin(t * 0.13) * 0.45), dist: paved ? 14.5 : mate ? 6.4 : 8.2, up: paved ? 1.2 : 0.8, look: 0.4 }), shadow: 20 };
}
async function rider(who, helmet) { const g = new THREE.Group(), b = car.motorbike(), p = await person(who, { helmet, pack: null }); p.play('sit'); p.root.position.set(0, 0.42, -0.3); p.root.rotation.x = 0.08; g.add(b.root, p.root); p.pose = (q) => { q.legs([0.2, -0.45, 0.85], [0.02, -1, -0.25], [-0.2, -0.45, 0.85], [-0.02, -1, -0.25]); q.arms([0.3, -0.6, 0.75], [0.1, -0.15, 1], [-0.3, -0.6, 0.75], [-0.1, -0.15, 1]); }; return { root: g, length: 2, roll: b.roll, tick: (dt) => p.update(dt) }; }
export const motorbike = (W, s) => drive(W, s, 'motorbike');
let puffT; function puff() { return (puffT ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })()); }
export const bus = (W, s) => drive(W, s, 'bus'); export const jeep = (W, s) => drive(W, s, 'jeep'); export const safari = (W, s) => drive(W, s, 'safari');

// ---- In the air ----------------------------------------------------------------------------
async function air(W, spec, make, { speed, over, dist, sink: drop = 0, len = 5200, up = 0.8, look2 = 0, side = 2.2, near = 0 }) {
  const { R, look, point } = await base(spec), end = point(spec.goal ?? spec.at, spec.goal ? spec.alt : 0), start = spec.from ? point(spec.from) : null, v0 = bestView(R, end.x, end.z, over);
  const h0 = start && Math.hypot(start.x - end.x, start.z - end.z) > 3000 ? Math.atan2(end.x - start.x, end.z - start.z) : v0.angle + 1.25; const lim = R.half * 0.86, back = Math.min(len, 9000), c = { x: clamp(end.x - Math.sin(h0) * back * 0.55, -lim, lim), z: clamp(end.z - Math.cos(h0) * back * 0.55, -lim, lim) };
  const oy = R.height(c.x, c.z), origin = { x: c.x, y: oy, z: c.z }, g = new THREE.Group(), N = 60, pts = [];
  if (near) { const spot = await makeSpot(R, c, { kind: 'none', low: W.low, ...look }); await assemble(W, R, spot, look, g); g.add(await plant(spot, { alt: oy, low: W.low, seed: 4, clear: 3 })); } else g.add(await farMesh(R, W.low ? 288 : 448, origin, look));
  for (let i = 0; i <= N; i++) { const f = i / N - 0.5, x = clamp(c.x + Math.sin(h0) * f * len, -lim, lim), z = clamp(c.z + Math.cos(h0) * f * len, -lim, lim); let top = -1e9; for (let k = -4; k <= 6; k++) top = Math.max(top, R.height(clamp(x + Math.sin(h0) * k * 160, -lim, lim), clamp(z + Math.cos(h0) * k * 160, -lim, lim))); pts.push(V(x - c.x + i * 0.01, top + over - oy + (spec.up ? 1 : -1) * drop * f, z - c.z)); }
  for (let r = 0; r < 14; r++) for (let i = 1; i < N; i++) pts[i].y = Math.max(pts[i].y * 0.5, (pts[i - 1].y + pts[i + 1].y) * 0.25 + pts[i].y * 0.5);
  const curve = new THREE.CatmullRomCurve3(pts), total = curve.getLength(), v = await make(g), focus = V(0, 0, 0), T = V(0, 0, 0); let d = total * 0.15, yaw = h0; g.add(v.root); const s = turn(h0, v0.angle) > 0 ? -1 : 1;
  return { group: g, focus, view: v0.angle, noGround: !near, floor: (x, z) => R.height(clamp(x + c.x, -R.half, R.half), clamp(z + c.z, -R.half, R.half)) - oy + 4, update(t, dt) { d += speed * dt; if (d > total * 0.9) d = total * 0.12; const u = d / total; curve.getPointAt(u, v.root.position); curve.getTangentAt(u, T); yaw = Math.atan2(T.x, T.z); v.root.rotation.set(-Math.asin(T.y) * (v.level ? 0 : 0.8) + Math.sin(t * 0.7) * 0.008, yaw, Math.sin(t * 0.5) * 0.02, 'YXZ'); v.tick?.(t, dt); v.root.position.y += Math.sin(t * 0.9) * 0.12; focus.copy(v.root.position).y += v.mid ?? 2; }, cam: (t) => ({ yaw: yaw + s * (side + Math.sin(t * 0.12) * 0.3), dist, up, look: look2 }), shadow: 24, haze: 1.5 };
}
export const flight = (W, s) => air(W, s, async () => { const p = car.twinOtter(); return { root: p.root, tick: (t, dt) => p.spin(dt), mid: 2.4 }; }, { speed: 62, over: 420, dist: 21, side: 0.95 });
export const cable = (W, s) => air(W, { ...s, alt: 0, up: 1 }, async () => { const o = new THREE.Group(), { car: hung, line } = car.cabin(); o.add(hung, line); const ps = []; for (const [w, x, z] of [['trekker', -0.4, 0.5], ['didi', 0.4, 0.2]]) { const p = await person(w, { pack: null, hat: null }); p.play('look'); p.root.position.set(x, -3.05, z); p.root.rotation.y = x * 2; hung.add(p.root); ps.push(p); } return { root: o, mid: -1.8, tick: (t, dt) => { hung.rotation.x = -o.rotation.x; ps.forEach((p) => p.update(dt)); } }; }, { speed: 7, over: 70, dist: 8.5, len: 2400, side: 1.5, look2: 0.5, drop: 260 });
// Airports: a real runway position, with terminal, tower, apron and parked aircraft beside it
const FIELD = { Kathmandu: { lat: 27.6966, lon: 85.3591, run: 20, name: 'Tribhuvan International Airport' }, Pokhara: { lat: 28.1990, lon: 83.9800, run: 40 }, Lukla: { lat: 27.6869, lon: 86.7298, run: 60, len: 527, grade: 0.117, name: 'Tenzing-Hillary Airport, Lukla' }, Jomsom: { lat: 28.7805, lon: 83.7230, run: 40, len: 740 } };
async function field(W, spec, big) {
  const { R, look } = await base(spec), n = spec.at?.name ?? 'Kathmandu', F = FIELD[n] ?? { lat: spec.at.lat, lon: spec.at.lon, len: 700 }, gap = 8, len = Math.min(F.len ?? 1500, big ? 1500 : 900), wide = big ? 22 : F.len ? 10 : 15;
  let hd = F.run !== undefined ? Math.PI - (F.run * Math.PI) / 180 : 0; const c = R.project(F);
  if (F.run === undefined) { let low = 1e9; for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI, d = Math.abs(R.height(c.x + Math.sin(a) * 350, c.z + Math.cos(a) * 350) - R.height(c.x - Math.sin(a) * 350, c.z - Math.cos(a) * 350)); if (d < low) { low = d; hd = a; } } }
  const f = [Math.sin(hd), Math.cos(hd)], over = F.grade ? 16 : 260, line = []; for (let d = -over; d <= len + 40; d += gap) line.push({ x: c.x + f[0] * (d - len / 2), z: c.z + f[1] * (d - len / 2) });
  const mid = line[line.length >> 1], md = (line.length >> 1) * gap - over, grade = F.grade ?? 0, stop = big ? 250 : Math.min(230, len * 0.45), view = bestView(R, mid.x, mid.z), side = turn(hd, view.angle) > 0 ? 1 : -1, S = [Math.cos(hd) * side, -Math.sin(hd) * side], off = big ? 92 : 48;
  const at = (d, o = 0) => ({ x: f[0] * (d - md) + S[0] * o, z: f[1] * (d - md) + S[1] * o }), spot = await makeSpot(R, mid, { path: line, kind: 'runway', grade, wide: big ? 190 : 80, low: W.low, pads: [], rough: 0.25, ...look }), g = await assemble(W, R, spot, look);
  const y0 = spot.at(md + over).y, Y = (d) => y0 + (d - md) * grade, lay = (w, l, d, o, mat, up) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), mat), p = at(d, o); m.position.set(p.x, Y(d) + up, p.z); m.rotation.set(-Math.atan(grade), hd, 0, 'YXZ'); m.receiveShadow = true; g.add(m); return m; };
  const tar = (rx, ry, col) => { const m = new THREE.MeshLambertMaterial({ color: col, map: tex('asphalt_02').clone() }); m.map.repeat.set(rx, ry); m.polygonOffset = true; m.polygonOffsetFactor = -2; return m; };
  lay(wide * 2, len, len / 2, 0, tar(wide / 5, len / 10, '#a3a6aa'), 0.14); lay(big ? 118 : 46, big ? 420 : 96, stop, off + (big ? 34 : 12), tar(big ? 12 : 5, big ? 42 : 10, '#d3d2cc'), 0.1);
  for (const d of big ? [stop - 130, stop + 130] : [stop - 26, stop + 26]) lay(off, big ? 26 : 13, d, off / 2 + wide / 2, tar(off / 10, big ? 3 : 1.5, '#a9abad'), 0.12); // taxiways
  const white = new THREE.MeshLambertMaterial({ color: '#f3f3ee', polygonOffset: true, polygonOffsetFactor: -4 }), marks = [], mark = (w, l, d, o) => { const b = new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2).translate(o * side, 0, d - len / 2); marks.push(b); };
  for (let d = 70; d < len - 60; d += 50) mark(0.9, 30, d, 0); for (const s1 of [-1, 1]) { mark(0.8, len - 12, len / 2, s1 * (wide - 1.4)); for (let i = 0; i < (big ? 6 : 3); i++) for (const e of [22, len - 22]) mark(1.7, 28, e, s1 * (2.6 + i * 3)); if (big) for (const e of [150, len - 150]) mark(5, 42, e, s1 * 9); }
  lay(1, 1, len / 2, 0, white, 0.2).geometry = mergeGeometries(marks);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3c4' }), 2 * Math.floor(len / 40)), o3 = new THREE.Object3D(); for (let i = 0; i < lamps.count; i++) { const d = 20 + (i >> 1) * 40, p = at(d, (i % 2 ? 1 : -1) * (wide + 1.5)); o3.position.set(p.x, Y(d) + 0.4, p.z); o3.updateMatrix(); lamps.setMatrixAt(i, o3.matrix); } g.add(lamps);
  const face = Math.atan2(-S[0], -S[1]), stand = (o, d, away, yaw, up = 0.12) => { const p = at(d, away); put(g, o, p.x, Y(d) + up, p.z, yaw); return o; };
  const T = stand(set.terminal(F.name ?? `${n} Airport`), stop + (big ? 20 : 0), off + (big ? 96 : 36), face); if (big) T.scale.setScalar(2.1); else if (F.grade) T.scale.setScalar(0.62);
  if (big) { stand(car.airliner().root, stop - 95, off + 44, face + 0.0); stand(car.airliner().root, stop + 135, off + 44, face); stand(car.twinOtter().root, stop + 70, off + 22, face + 0.5); stand(car.bus({ to: 'Airport shuttle' }).root, stop + 28, off + 40, hd); } else if (!F.grade) stand(car.twinOtter().root, stop + 30, off + 14, face + 0.3);
  stand(car.scorpio().root, stop - (big ? 20 : 14), off + (big ? 50 : 17), hd + 0.3); for (const [i, w] of ['sherpa', big ? 'didi' : HOST(spec.region)].slice(0, W.low ? 1 : 2).entries()) { const p = await person(w, { low: W.low }); p.play('idle', { at: i }); p.greet(); p.update(0.1); stand(p.root, stop + 3 + i * 2, off + (big ? 38 : 10), face); }
  if (F.grade) { const wall = stand(new THREE.Mesh(new THREE.BoxGeometry(34, 5, 1.2), new THREE.MeshLambertMaterial({ color: '#b9b2a4' })), len + 14, 0, hd, 2); wall.castShadow = true; }
  if (/Kathmandu|Pokhara/.test(n)) { // The city around the airport
    const N = W.low ? 420 : 900, box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), town = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: '#ffffff' }), N), col = new THREE.Color(), tones = ['#b8674a', '#c98a5e', '#d9cdb8', '#a9563f', '#cfd3d2', '#d8b26a', '#9fb0b8'], q = seeded(41), far = Array.from({ length: N }, () => 0);
    far.forEach((_, i) => { const d = stop + (q() - 0.4) * 2300, away = (i % 6 ? 1 : -1) * ((big ? 330 : 190) + q() ** 1.4 * 1100), p = at(d, away), w = 9 + q() * 9, h = 6 + q() * q() * 15; o3.position.set(p.x, spot.height(p.x, p.z) - 1.5, p.z); o3.rotation.set(0, hd + (q() < 0.8 ? 0 : 0.6), 0); o3.scale.set(w, h, 9 + q() * 8); o3.updateMatrix(); town.setMatrixAt(i, o3.matrix); town.setColorAt(i, col.set(tones[(q() * tones.length) | 0]).multiplyScalar(0.7 + q() * 0.35)); }); town.computeBoundingSphere(); g.add(town);
  }
  return { R, spot, g, at, Y, hd, side, len, stop, grade, view };
}
async function runway(W, spec, big, make) {
  const A = await field(W, spec, big), v = make(), focus = V(0, 0, 0), up = !!spec.up, fast = big ? 68 : 36, slow = big ? 7 : 4, touch = big ? 40 : 12, brake = (A.stop - touch) * 0.94, decel = (fast * fast - slow * slow) / (2 * brake); A.g.add(v.root);
  const lead = big ? 250 : 130, t1 = lead / fast, t2 = (fast - slow) / decel, roll = big ? 8.5 : 5.5; let nose = 0;
  return { group: A.g, focus, spot: A.spot, view: A.view.angle, floor: (x, z) => A.spot.height(x, z) + 2, update(t, dt) {
    let d, h = 0, tilt = 0;
    if (up) { const q = t % (big ? 17 : 13), acc = (big ? 78 : 40) / roll, vmax = big ? 78 : 40, d1 = 0.5 * acc * roll * roll; if (q < roll) { d = 0.5 * acc * q * q; tilt = smooth(roll - 1.2, roll, q) * 0.12; } else { const k = q - roll; d = d1 + vmax * k; h = Math.min(1, k / 2.5) * k * (big ? 9 : 5.5) * 0.62; tilt = 0.19; } d += big ? A.stop - 210 : 24; }
    else if (t < t1) { const k = 1 - t / t1; d = touch - k * lead; h = k * lead * 0.062 + k * k * 4; tilt = 0.05 + (1 - k) * 0.045; } // a gentle glide, nose up at the end
    else { const k = Math.min(t - t1, t2), e = Math.max(0, t - t1 - t2); d = touch + fast * k - 0.5 * decel * k * k + slow * Math.min(e, 5) * (1 - Math.min(e, 5) / 10); tilt = 0.095 * (1 - smooth(0.2, 1.8, t - t1)); }
    nose = lerp(nose, tilt, 0.12); const p = A.at(d); v.root.position.set(p.x, (d < 0 ? A.Y(0) : A.Y(d)) + 0.16 + h, p.z); v.root.rotation.set(-nose - Math.atan(A.grade), A.hd, h > 1 ? Math.sin(t * 1.3) * 0.012 : 0, 'YXZ'); v.spin(dt, up || t < t1 + t2 ? 1 : 0.5); focus.copy(v.root.position).y += big ? 4 : 2.2;
  }, cam: (t) => ({ yaw: A.hd + A.side * (up ? 0.85 : lerp(0.36, 1.08, smooth(t1 * 0.55, t1 + 3.5, t))), dist: big ? 58 : 27, up: big ? 10 : 5, look: big ? 2 : 0.8 }), shadow: big ? 42 : 26, haze: 1.2 };
}
export const jet = (W, s) => runway(W, { ...s, at: s.at ?? placeNamed('Kathmandu') }, true, car.airliner);
export const land = (W, s) => runway(W, s, false, car.twinOtter);
export const para = (W, s) => air(W, { ...s, alt: 0 }, async () => { const g = new THREE.Group(); g.add(car.canopy()); const a = await person('trekker', { helmet: '#f5a81c' }), b = await person('sherpa', { helmet: '#e9ecee', pack: '#22303c' }); for (const [p, z, y] of [[a, 0.38, 0], [b, -0.12, 0.12]]) { p.play('sit'); p.root.position.set(0, y, z); g.add(p.root); p.pose = (q) => q.arms([0.45, 0.5, 0.35], [0.05, 1, 0.1], [-0.45, 0.5, 0.35], [-0.05, 1, 0.1]); } return { root: g, level: 1, mid: 3.4, tick: (t, dt) => { a.update(dt); b.update(dt); } }; }, { speed: 9, over: s.height ?? 300, dist: 13, len: 2600, side: 0.75, look2: 0.4, near: 0 });
export const zip = (W, s) => air(W, { ...s, alt: 0 }, async () => { const o = new THREE.Group(), p = await person('trekker', { helmet: '#f5a81c' }); p.play('sit'); p.root.position.set(0, -2.1, 0); o.add(p.root); p.pose = (q) => q.arms([0.1, 0.9, 0.35], [-0.1, 1, 0], [-0.1, 0.9, 0.35], [0.1, 1, 0]); const k = new THREE.MeshStandardMaterial({ color: '#23292f', roughness: 0.5, metalness: 0.6 }), cable = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 900, 6), k); cable.rotation.x = Math.PI / 2; const tr = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.2, 0.36), k); const line = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.95, 6), k); line.position.set(0, -0.55, 0); const seat = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 20), new THREE.MeshStandardMaterial({ color: '#c8423a' })); seat.rotation.x = 1.2; seat.position.set(0, -1.42, 0); o.add(cable, tr, line, seat); return { root: o, mid: -1.1, tick: (t, dt) => p.update(dt) }; }, { speed: 24, over: 75, dist: 6.5, len: 1800, side: 0.6, look2: 0.2, drop: 100, near: 0 });

// ---- On the water ---------------------------------------------------------------------------
export async function raft(W, spec) {
  const { R, look } = await base(spec), tri = spec.region === 'trishuli', a = R.project(tri ? placeNamed('Trishuli') : { lat: 28.16, lon: 83.67 }), b = R.project(tri ? placeNamed('Mugling') : placeNamed('Mirmi')), full = smoothPath(findPath(R, a, b, { steep: 10, low: 7 }), 12, 4), n = 46, k = Math.round(full.length * (0.25 + (spec.seed % 5) * 0.1)), line = smoothPath(full.slice(k, k + n), 4, 2);
  const mid = line[line.length >> 1], spot = await makeSpot(R, mid, { path: line, kind: 'river', low: W.low, ...look }), g = await assemble(W, R, spot, look); g.add(await plant(spot, { alt: 400, low: W.low, seed: 9, clear: 17 }));
  const boat = new THREE.Group(); boat.add(car.raft()); g.add(boat); const crew = [], spec2 = [['trekker', 0.78, 0.75, '#c8423a'], ['friend', -0.78, 0.75, '#c8423a'], ['guest', 0.78, -0.3, '#c8423a'], ['sherpa', 0, -1.75, '#f5a81c']]; for (const [w, x, z, v] of W.low ? [spec2[0], spec2[1], spec2[3]] : spec2) { const p = await person(w, { helmet: '#f5a81c', vest: v }); p.play('sit'); p.root.position.set(x, 0.14, z); boat.add(p.root); const pd = car.paddle(1.45, false); boat.add(pd); crew.push({ p, pd, x, z, s: Math.sign(x) || 1 }); }
  let d = 24, yaw = 0; const focus = V(0, 0, 0); return { group: g, focus, spot, update(t, dt) { d += dt * 3.4; if (d > spot.length - 30) d = 24; const q = spot.at(d), w = Math.sin(t * 1.9) * 0.16 + Math.sin(t * 3.3) * 0.07; yaw = q.yaw + Math.sin(t * 0.5) * 0.14; boat.position.set(q.x, q.y - 0.42 + w, q.z); boat.rotation.set(Math.cos(t * 1.9) * 0.1, yaw, Math.sin(t * 1.4) * 0.07, 'YXZ'); focus.copy(boat.position).y += 0.9;
    const c = Math.sin(t * 2.6), e = Math.cos(t * 2.6); crew.forEach(({ p, pd, x, z, s }) => { p.pose = (o) => o.arms([0.25 * s + 0.1, -0.35, 0.8 + c * 0.25], [0.3 * s, -0.15 + e * 0.15, 0.9], [0.25 * s - 0.1, -0.5, 0.7 + c * 0.25], [0.3 * s, -0.3 + e * 0.15, 0.9]); p.update(dt); pd.position.set(x + s * 0.34, 0.82 + e * 0.07, z + 0.42 + c * 0.24); pd.rotation.set(c * 0.45, 0, -s * 1.02 + (s < 0 ? Math.PI : 0), 'YXZ'); }); }, cam: (t) => ({ yaw: yaw + 2.5 + Math.sin(t * 0.12) * 0.5, dist: 7.6, up: 1.1, look: 0.1 }), shadow: 14 };
}
export async function kayak(W, spec) {
  const { R, look } = await base(spec), c = R.project({ lat: 28.2125, lon: 83.944 }), v = bestView(R, c.x, c.z), oy = R.height(c.x, c.z), g = new THREE.Group(); g.add(await farMesh(R, W.low ? 288 : 448, { x: c.x, y: oy, z: c.z }, look));
  const w = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), waterMaterial('#2d6270', 0.5, 0.0)), uv = w.geometry.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 2600, uv.getY(i) * 2600); w.position.y = 9; g.add(w); const boats = [];
  for (const [i, who] of ['trekker', 'friend'].entries()) { const b = new THREE.Group(), p = await person(who, { helmet: '#f5a81c', vest: '#c8423a' }), pd = car.paddle(); p.play('sit'); p.root.position.set(0, -0.3, -0.05); pd.position.set(0, 0.72, 0.42); b.add(car.kayak(i ? '#2f78a8' : '#d9481f'), p.root, pd); p.pose = (o) => { o.legs([0.12, -0.05, 1], [0, -0.12, 1], [-0.12, -0.05, 1], [0, -0.12, 1]); o.arms([0.6, -0.45, 0.5], [0.05, 0.1, 1], [-0.6, -0.45, 0.5], [-0.05, 0.1, 1]); }; g.add(b); boats.push({ b, p, pd, i }); }
  const focus = V(0, 0, 0), a = v.angle; return { group: g, focus, noGround: true, floor: () => 9.4, update(t, dt) { const d = ((t * 1.1) % 160) - 40; boats.forEach(({ b, p, pd, i }) => { const f = d - i * 2.5, s = i * 3.4; b.position.set(Math.sin(a) * f + Math.cos(a) * s, 9 + Math.sin(t * 1.3 + i) * 0.03, Math.cos(a) * f - Math.sin(a) * s); b.rotation.set(0, a, Math.sin(t * 2.2 + i) * 0.04, 'YXZ'); pd.rotation.set(Math.sin(t * 2.2 + i) * 0.35, 0, Math.sin(t * 2.2 + i + 0.8) * 0.5, 'YXZ'); p.update(dt); }); focus.copy(boats[0].b.position).y += 0.75; }, cam: (t) => ({ yaw: a + 0.35 + Math.sin(t * 0.1) * 0.35, dist: 6.4, up: 0.7, look: 0.4 }), shadow: 12, view: a };
}

// ---- Ropes and wheels -----------------------------------------------------------------------
const rope = (a, b, color = '#d8492b', r = 0.014) => { const A = V(...a), B = V(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 6), new THREE.MeshStandardMaterial({ color, roughness: 0.8 })); m.userData.set = (p, q) => { A.copy(p); B.copy(q); m.position.copy(A).add(B).multiplyScalar(0.5); m.scale.y = Math.max(0.01, A.distanceTo(B)); m.quaternion.setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); }; m.userData.set(A, B); return m; };
const wall = (wet) => (W, spec) => still(W, spec, { r: 18, dist: wet ? 9 : spec.low ? 7.5 : 9.5, up: spec.low ? 0.6 : 0.2, face: 0.35, look2: 0.6, sway: 0.4, alt: 0, cam: { at: [0, 4] }, async dress(c) {
  const k = set.cliff(34, 26, { wet, seed: wet ? 8 : 3 }); c.put(k, 0, 8.5, Math.PI); const at = k.userData.at, hold = (x, y) => c.at(-x, 8.5 - at(x, y), y); // wall faces the camera
  const p = await person('trekker', { helmet: '#f5a81c' }), harness = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.03, 8, 20), new THREE.MeshStandardMaterial({ color: '#22303c' })); harness.rotation.x = Math.PI / 2; harness.position.y = 0.98; p.root.add(harness); c.people.push(p); c.g.add(p.root); const y0 = spec.low ? 0.6 : 4.2, top = V(...hold(0, 20)), r = rope([0, 0, 0], [0, 1, 0]), r2 = rope([0, 0, 0], [0, 1, 0]); c.g.add(r, r2);
  await c.person('sherpa', 1.3, 4.4, -0.35, 'look', { pack: null, hat: null, helmet: '#e9ecee' }); if (!W.low) await c.person('friend', -2.4, 3.2, 0.5, 'idle', { pack: null, hat: null, helmet: '#c8423a' }); const belay = V(...c.at(1.2, 4.6, 1.05)), foc = V(0, 0, 0);
  if (wet) { const f = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 25, 12, 60), waterMaterial('#9fbcc0', 5, 1)), g = f.geometry.attributes.position, uv = f.geometry.attributes.uv; for (let i = 0; i < g.count; i++) { const x = g.getX(i), y = g.getY(i) + 12.5; g.setXYZ(i, x * (1.25 - y * 0.02), y, at(x + 2.6, y) + 0.28); uv.setXY(i, x * 7, y * 0.75); } f.geometry.computeVertexNormals(); f.material.transparent = true; f.material.opacity = 0.8; f.material.roughness = 0.35; const h = new THREE.Group(); f.position.x = 2.6; h.add(f); c.put(h, 0, 8.5, Math.PI); const pool = new THREE.Mesh(new THREE.CircleGeometry(7, 40).rotateX(-Math.PI / 2), waterMaterial('#4d8f8a', 0.7, 0.6)); const u = pool.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 14, u.getY(i) * 14); c.put(pool, -2.4, 7, 0, 0.14); }
  c.ticks.push((t) => { const cyc = t * (wet ? 0.45 : 0.9), y = wet ? 12 - ((t * 0.55) % 9.5) : y0 + (spec.low ? 0 : Math.min(9, (t * 0.28) % 10)), s = Math.sin(cyc * 2.2), q = hold(0, y + 0.9); p.root.position.set(...q); const back = wet ? 0.85 : 0.42; p.root.position.x -= Math.sin(c.a) * back; p.root.position.z -= Math.cos(c.a) * back; p.root.position.y = c.y + y; p.root.rotation.set(wet ? -0.42 : 0.03, c.a, 0, 'YXZ'); harness.position.z = 0;
    p.pose = wet ? (o) => { o.legs([0.2, -0.35 + s * 0.08, 1], [0.05, -0.35, 0.95], [-0.2, -0.35 - s * 0.08, 1], [-0.05, -0.35, 0.95]); o.arms([0.15, 0.55, 0.7], [-0.1, 0.8, 0.4], [-0.35, -0.9, 0.1], [0, -0.7, 0.5]); } : (o) => { o.legs([0.5, -0.55 + s * 0.35, 0.65], [0.05, -1, -0.12], [-0.5, -0.55 - s * 0.35, 0.65], [-0.05, -1, -0.12]); o.arms([0.35, 0.75 + s * 0.25, 0.5], [-0.05, 1, 0.3], [-0.35, 0.75 - s * 0.25, 0.5], [0.05, 1, 0.3]); };
    foc.copy(p.root.position); foc.y += 1.05; r.userData.set(foc, top); r2.userData.set(top, belay); if (c.focus) c.focus.lerp(V(foc.x, Math.max(c.y + 1.3, foc.y - (wet ? 1 : 1.4)), foc.z), 0.05); });
} });
export const climb = wall(false); export const canyon = wall(true);
export async function bungee(W, spec) {
  const { R, look, point } = await base(spec), c0 = point(spec.at, 0); let best = c0, deep = 0; for (let i = -40; i <= 40; i++) for (let j = -40; j <= 40; j++) { const x = c0.x + i * 90, z = c0.z + j * 90, h = R.height(x, z), d = Math.min(R.height(x - 260, z), R.height(x + 260, z)) - h; if (d > deep) { deep = d; best = { x, z }; } }
  const oy = R.height(best.x, best.z), spot = await makeSpot(R, best, { kind: 'none', low: W.low, ...look }), g = await assemble(W, R, spot, look); g.add(await plant(spot, { alt: 900, low: W.low, seed: 4, clear: 3 })); void oy; const Y = Math.max(120, Math.min(190, deep)), steel = new THREE.MeshStandardMaterial({ color: '#7f8a92', roughness: 0.5, metalness: 0.6 }), add = (geo, x, y, z) => { const m = new THREE.Mesh(geo, steel); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(560, 0.12, 2), 0, Y, 0); for (const z of [-1, 1]) { add(new THREE.BoxGeometry(560, 0.06, 0.06), 0, Y + 1.1, z); add(new THREE.BoxGeometry(560, 0.09, 0.09), 0, Y + 0.6, z); } const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 1.15, 0.05), steel, 560), o = new THREE.Object3D(); for (let i = 0; i < 560; i++) { o.position.set(-280 + (i >> 1) * 2, Y + 0.56, i % 2 ? 1 : -1); o.updateMatrix(); posts.setMatrixAt(i, o.matrix); } g.add(posts); add(new THREE.BoxGeometry(2.6, 0.14, 2.4), 0, Y, 2);
  const p = await person('trekker', {}), crew = await person('sherpa', { helmet: '#e9ecee' }); crew.play('look'); crew.root.position.set(0.7, Y + 0.08, 0.6); g.add(p.root, crew.root); const cord = rope([0, 0, 0], [0, 1, 0], '#efece2', 0.03); g.add(cord); const focus = V(0, Y, 0), hang = V(0, 0, 0), top = V(0, Y, 3.1);
  return { group: g, focus, spot, view: 0, update(t, dt) { const T = t % 17; let y, x; if (T < 3) { y = Y + 0.07; x = 0; p.play('idle'); } else { const s = T - 3, L = 70; const fall = 0.5 * 9.8 * 0.55 * s * s; const w = s - 4.4; y = Y - (s < 4.4 ? Math.min(fall, L * 0.75) : L * 0.72 + Math.sin(w * 1.15) * 24 * Math.exp(-w * 0.2)); x = Math.min(1, s * 1.3); }
    p.root.position.set(0, y, 2.9 + x * 1.1); p.root.rotation.set(x * Math.PI * 0.94, 0, 0); p.pose = x ? (q) => q.arms([0.9, 0.5, 0], [1, 0.4, 0], [-0.9, 0.5, 0], [-1, 0.4, 0]) : null; p.update(dt); crew.update(dt); p.root.updateMatrixWorld(); hang.set(0, 0.1, 0).applyMatrix4(p.root.matrix); cord.visible = x > 0; cord.userData.set(top, hang); focus.set(0, y + (x ? -0.6 : 1), p.root.position.z); }, cam: (t) => ({ yaw: 2.3 + Math.sin(t * 0.12) * 0.4, dist: 10, up: 1, look: 0.2 }), shadow: 16 };
}
export async function bike(W, spec) {
  const w = await walk(W, { ...spec, solo: true, length: 230, dist: 5.4, bare: true }), g = w.group, old = []; g.traverse((o) => { if (o.isSkinnedMesh) old.push(o); }); old.forEach((o) => { o.visible = false; }); const riders = [];
  for (const [i, who] of ['trekker', 'sherpa'].entries()) { const o = new THREE.Group(), b = car.bike(), p = await person(who, { helmet: i ? '#e9ecee' : '#f5a81c', pack: i ? null : '#1f5f7a' }); p.play('sit'); p.root.position.set(0, 0.36, -0.2); o.add(b.root, p.root); g.add(o); riders.push({ o, b, p, i }); }
  let d = 20, yaw = 0; return { ...w, update(t, dt) { d += dt * 4.2; if (d > w.spot.length - 20) d = 20; riders.forEach(({ o, b, p, i }) => { const q = w.spot.at(d - i * 4.5), a = d * 1.6 + i; o.position.set(q.x, w.spot.height(q.x, q.z), q.z); o.rotation.set(-Math.atan(q.rise), q.yaw, 0, 'YXZ'); b.roll(dt * 4.2); if (!i) yaw = q.yaw; const c = Math.sin(a), e = Math.cos(a); p.root.rotation.x = 0.36; p.pose = (z) => { z.legs([0.06, -0.62 + e * 0.3, 0.8 + c * 0.1], [0, -1, -0.32 + c * 0.35], [-0.06, -0.62 - e * 0.3, 0.8 - c * 0.1], [0, -1, -0.32 - c * 0.35]); z.arms([0.22, -0.75, 0.7], [0.1, -0.35, 1], [-0.22, -0.75, 0.7], [-0.1, -0.35, 1]); }; p.update(dt); }); w.focus.copy(riders[0].o.position).y += 1.05; }, cam: (t) => ({ yaw: yaw + 0.75 + Math.sin(t * 0.13) * 0.4, dist: 5.6, up: 0.6, look: 0.3 }) };
}
// Standing still on a summit or viewpoint, for the 360 tour
export async function lookout(W, spec) {
  const R = await loadRegion('khumbu'), wide = await loadRegion('everestwide'), look = {}, c = spec.peak ? summitOf(R, spec.at) : settle(R, spec.at, spec.alt, 500);
  const spot = await makeSpot(R, c, { kind: 'none', low: W.low, alt: spec.alt, pads: [{ x: 0, z: 0, r: spec.peak ? 2.2 : 5 }], rough: spec.peak ? 0.45 : 1, snow: spec.peak ? 5400 : 6100 }), g = await assemble(W, R, spot, look), y = spot.pads[0].y;
  const outer = await farMesh(wide, W.low ? 288 : 448, { x: 0, y: 0, z: 0 }, look), q = wide.project(spec.at), here = R.project(spec.at), ox = q.x + (c.x - here.x), oz = q.z + (c.z - here.z); outer.position.set(-ox, -spot.origin.y, -oz); const mid = { x: ox - c.x, z: oz - c.z }; const ob = outer.material.onBeforeCompile; outer.material.onBeforeCompile = (s) => { ob(s); s.uniforms.sq = { value: V(mid.x, mid.z, R.half * 0.985) }; s.fragmentShader = s.fragmentShader.replace('uniform float size', 'uniform vec3 sq; uniform float size').replace('vec3 w = vW + org;', 'vec3 w = vW + org; if (max(abs(w.x-sq.x), abs(w.z-sq.y)) < sq.z) discard;'); }; outer.material.customProgramCacheKey = () => 'far-outer'; g.add(outer);
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, r = 7; g.add(set.flags([Math.sin(a) * 2.6, y + 0.55, Math.cos(a) * 2.6], [Math.sin(a + 0.5) * r, spot.height(Math.sin(a + 0.5) * r, Math.cos(a + 0.5) * r) + 0.2, Math.cos(a + 0.5) * r], { sag: 0.2, n: 16, size: 0.26 })); }
  if (!spec.peak) g.add(await plant(spot, { alt: spec.alt, low: W.low, seed: 6, clear: 3 }));
  // Hide names of peaks that stand behind nearer mountains
  const clear = (x, z, h, d) => { for (let s = 900; s < d - 1800; s *= 1.06) { const f = s / d; if (wide.height(ox + x * f, oz + z * f) - (spot.origin.y + y + 1.7) > h * f + 130) return false; } return true; };
  const dir = (p) => { const k = wide.project(p), x = k.x - ox, z = k.z - oz, d = Math.hypot(x, z), h = (p.alt ?? wide.height(k.x, k.z)) - (spot.origin.y + y + 1.7) - (d * d) / 15.0e6; return { yaw: Math.atan2(x, z), pitch: Math.atan2(h, d), d, pos: V(x, h, z).normalize(), seen: clear(x, z, h, d) }; };
  return { group: g, focus: V(0, y + 1.7, 0), eye: V(0, y + 1.7, 0), spot, dir, update() {}, shadow: 12, haze: 0.42 };
}
