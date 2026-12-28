// Real terrain: heights and satellite colours for one square area, in metres (x east, z south).
import * as THREE from 'three';
import REGIONS from './regions.js';
import { PLACES } from './places.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function seeded(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
// Long jobs stop for breath every few milliseconds, so scrolling stays smooth while a scene is built
export const pace = { ms: 6 }; let began = 0;
export async function breathe() { if (performance.now() - began < pace.ms) return; await new Promise((r) => { setTimeout(r, 0); }); began = performance.now(); }
const G = 1024;
const merc = (lat) => Math.asinh(Math.tan((lat * Math.PI) / 180));
const inside = (r, p, pad = 0.02) => { const [s, w, n, e] = REGIONS[r].bounds; const k = (n - s) * pad; return p.lat > s + k && p.lat < n - k && p.lon > w + k && p.lon < e - k; };

// Which named places does this text mention, in reading order?
export function findPlaces(text, region, near) {
  const hits = [];
  for (const p of PLACES) {
    if (p.only && region && p.only !== region) continue;
    const m = p.re.exec(text); if (m) hits.push({ ...p, at: m.index, len: m[0].length });
  }
  // "Annapurna Base Camp" beats shorter names inside the same words
  if (near) hits.sort((a, b) => Math.hypot(a.lat - near.lat, a.lon - near.lon) - Math.hypot(b.lat - near.lat, b.lon - near.lon));
  return hits.filter((h) => !hits.some((o) => o !== h && o.len > h.len && o.at <= h.at && o.at + o.len >= h.at + h.len))
    .filter((h, i, a) => a.findIndex((o) => o.at === h.at) === i).sort((a, b) => a.at - b.at);
}
export const placeNamed = (name, region) => PLACES.find((p) => p.name === name && (!p.only || !region || p.only === region));
export function regionFor(points, prefer) {
  const list = Object.keys(REGIONS).filter((r) => r !== 'everestwide');
  const score = (r) => points.reduce((n, p) => n + ((inside(r, p) && (!p.only || p.only === r)) || p.like === r ? 1 : 0), 0) + (r === prefer ? 0.5 : 0) - REGIONS[r].size / 1e6;
  const best = list.sort((a, b) => score(b) - score(a))[0];
  return points.some((p) => inside(best, p) || p.like === best) ? best : prefer ?? 'khumbu';
}
export const inRegion = (r, p) => !!p && inside(r, p, 0.008);

const cache = new Map();
export function loadRegion(name) {
  if (!cache.has(name)) {
    const job = build(name); job.catch(() => cache.delete(name)); cache.set(name, job);
    // Keep the three latest areas only, so phones do not run out of memory
    if (cache.size > 3) { const [old, was] = cache.entries().next().value; cache.delete(old); was.then((r) => { r.stale = true; if (!r.users) r.dispose(); }, () => {}); }
  }
  return cache.get(name);
}
async function build(name) {
  const base = `/world/geo/${name}`, { size, bounds } = REGIONS[name], [s, w, n, e] = bounds;
  const [blob, map] = await Promise.all([
    fetch(`${base}-h.png`).then((r) => { if (!r.ok) throw new Error('Terrain did not load'); return r.blob(); }),
    fetch(`${base}.jpg`).then((r) => { if (!r.ok) throw new Error('Terrain did not load'); return r.blob(); }).then((b) => createImageBitmap(b)).then((b) => new THREE.Texture(b))]);
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas'); c.width = c.height = G;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0); bmp.close();
  const px = g.getImageData(0, 0, G, G).data, H = new Float32Array(G * G);
  for (let i = 0; i < H.length; i++) H[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / 6 - 100;
  await breathe(); const step = size / G, half = size / 2;
  const at = (i, j) => H[clamp(j, 0, G - 1) * G + clamp(i, 0, G - 1)];
  // Smooth (cubic) height between samples, so slopes never look faceted
  const cub = (a, b, c2, d, t) => b + 0.5 * t * (c2 - a + t * (2 * a - 5 * b + 4 * c2 - d + t * (3 * (b - c2) + d - a)));
  const height = (x, z) => {
    const u = (x + half) / step - 0.5, v = (z + half) / step - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
    const row = (k) => cub(at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k), fu);
    return cub(row(j - 1), row(j), row(j + 1), row(j + 2), fv);
  };
  // Shading from the full-detail heights
  const nd = new Uint8Array(G * G * 4);
  for (let j = 0; j < G; j++) { if (!(j % 16)) await breathe(); for (let i = 0; i < G; i++) {
    const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * step), dz = (at(i, j + 1) - at(i, j - 1)) / (2 * step), l = 1 / Math.hypot(dx, 1, dz), k = (j * G + i) * 4;
    nd[k] = (-dx * l * 0.5 + 0.5) * 255; nd[k + 1] = (l * 0.5 + 0.5) * 255; nd[k + 2] = (-dz * l * 0.5 + 0.5) * 255; nd[k + 3] = 255;
  } }
  const normals = new THREE.DataTexture(nd, G, G); normals.magFilter = THREE.LinearFilter; normals.minFilter = THREE.LinearMipmapLinearFilter; normals.generateMipmaps = true; normals.needsUpdate = true;
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.flipY = false; map.needsUpdate = true;
  const my = [merc(n), merc(s)];
  return {
    name, size, half, step, map, normals, height, users: 0, meshes: {},
    project: (p) => ({ x: ((p.lon - w) / (e - w)) * size - half, z: ((merc(p.lat) - my[0]) / (my[1] - my[0])) * size - half }),
    dispose() { map.dispose(); map.image.close?.(); normals.dispose(); Object.values(this.meshes).forEach((m) => m.dispose()); },
  };
}

// Move a rough map position to the nearest spot at the right height
export function settle(R, p, alt, reach = 1300) {
  const c = R.project(p); if (!alt) return c;
  let best = c, cost = Infinity;
  for (let dz = -reach; dz <= reach; dz += 60) for (let dx = -reach; dx <= reach; dx += 60) {
    const x = c.x + dx, z = c.z + dz, d = Math.hypot(dx, dz); if (d > reach) continue;
    const slope = Math.hypot(R.height(x + 30, z) - R.height(x - 30, z), R.height(x, z + 30) - R.height(x, z - 30)) / 60;
    const k = Math.abs(R.height(x, z) - alt) + d * 0.12 + slope * 90;
    if (k < cost) { cost = k; best = { x, z }; }
  }
  return best;
}

// Cheapest walk between two points: avoids steep ground, so it follows valleys, ridges and passes
export function findPath(R, a, b, { steep = 9, low = 0 } = {}) {
  const span = Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)), cell = Math.max(45, span / 150), pad = Math.max(1500, span * 0.4);
  const x0 = Math.max(-R.half, Math.min(a.x, b.x) - pad), z0 = Math.max(-R.half, Math.min(a.z, b.z) - pad);
  const W = Math.min(400, Math.ceil((Math.min(R.half, Math.max(a.x, b.x) + pad) - x0) / cell)), D = Math.min(400, Math.ceil((Math.min(R.half, Math.max(a.z, b.z) + pad) - z0) / cell));
  const h = new Float32Array(W * D); let min = Infinity;
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { h[j * W + i] = R.height(x0 + i * cell, z0 + j * cell); min = Math.min(min, h[j * W + i]); }
  const id = (p) => clamp(Math.round((p.z - z0) / cell), 0, D - 1) * W + clamp(Math.round((p.x - x0) / cell), 0, W - 1);
  const from = id(a), to = id(b), g = new Float32Array(W * D).fill(Infinity), prev = new Int32Array(W * D).fill(-1), heap = [[0, from]];
  const push = (n) => { heap.push(n); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let k = i, l = 2 * i + 1; if (l < heap.length && heap[l][0] < heap[k][0]) k = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[k][0]) k = l + 1; if (k === i) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; } } return top; };
  g[from] = 0; const tx = to % W, tz = (to / W) | 0;
  while (heap.length) {
    const [, n] = pop(); if (n === to) break;
    const i = n % W, j = (n / W) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const x = i + di, z = j + dj; if ((!di && !dj) || x < 0 || z < 0 || x >= W || z >= D) continue;
      const m = z * W + x, run = Math.hypot(di, dj), slope = Math.abs(h[m] - h[n]) / (run * cell);
      const c = g[n] + run * (1 + steep * slope + 30 * Math.max(0, slope - 0.45) + low * (h[m] - min) / 100);
      if (c < g[m]) { g[m] = c; prev[m] = n; push([c + Math.hypot(x - tx, z - tz), m]); }
    }
  }
  const out = []; for (let n = to; n >= 0; n = prev[n]) out.push({ x: x0 + (n % W) * cell, z: z0 + ((n / W) | 0) * cell });
  out.reverse(); return out.length > 1 ? out : [a, b];
}
// Even spacing and soft bends
export function smoothPath(pts, gap, rounds = 3) {
  let p = pts;
  for (let r = 0; r < rounds; r++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 }); } q.push(p.at(-1)); p = q; }
  const out = [p[0]]; let need = gap;
  for (let i = 1; i < p.length; i++) { let a = p[i - 1]; const b = p[i]; let d = Math.hypot(b.x - a.x, b.z - a.z); while (d >= need) { const t = need / d; a = { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) }; out.push(a); d -= need; need = gap; } need -= d; }
  return out;
}
// How good is the view in each direction? Returns the best heading (radians, 0 = south) and its score.
export function bestView(R, x, z, eye = 3) {
  const y = R.height(x, z) + eye; let best = { angle: Math.PI, score: -1 };
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a); let top = -1, alt = 0, close = -1;
    for (let d = 120; d < 24000; d *= 1.13) {
      const px = x + dx * d, pz = z + dz * d; if (Math.abs(px) > R.half * 0.98 || Math.abs(pz) > R.half * 0.98) break;
      const h = R.height(px, pz), t = (h - y) / d; if (d < 700) close = Math.max(close, t); if (t > top) { top = t; alt = h; }
    }
    const score = clamp(top / 0.3) + clamp((alt - 4500) / 2500) * 1.6 - Math.max(0, close - 0.18) * 5 - Math.max(0, top - 0.42) * 4;
    if (score > best.score) best = { angle: a, score };
  }
  return best;
}
