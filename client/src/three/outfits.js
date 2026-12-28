// Clothes for the people: Nepali dress, trekking wear and summit suits. Colours are painted by body position,
// so one body can wear many outfits. Skirts, hats, boots and poles are built here as well.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { breathe, clamp, lerp, smooth } from './geo.js';
import { model } from './nature.js';

const KIND = (n) => (/Eye$/.test(n) ? 6 : /Hand|Finger/.test(n) ? 2 : /Arm|Forearm/.test(n) ? 1 : /Thigh|Calf/.test(n) ? 3 : /Foot|Toe/.test(n) ? 4 : /Pelvis|Spine|Clavicle/.test(n) ? 0 : 5); // 0 torso, 1 arm, 2 hand, 3 leg, 4 foot, 5 head and neck, 6 eye
const once = (f) => { const m = new Map(); return (...a) => { const k = a.map(String).join('|'); if (!m.has(k)) { const p = f(...a); m.set(k, p); p?.catch?.(() => m.delete(k)); } return m.get(k); }; };
const rgb = (c) => { const k = parseInt(c.slice(1), 16); return [k >> 16, (k >> 8) & 255, k & 255]; };

// The body in centimetres: x to its left, h up, f forward
const measure = once(async (who) => {
  const src = (await model(`people/${who}`)).scene, parts = { body: [], head: [], opacity: [] }; let A, skel; src.updateMatrixWorld(true);
  src.traverse((o) => { if (o.isSkinnedMesh) { A = o.geometry.attributes; skel = o.skeleton; const i = o.geometry.index.array; const list = parts[o.material.name.split('_').pop()]; for (let k = 0; k < i.length; k++) list.push(i[k]); } });
  const n = A.position.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), kind = new Uint8Array(n), names = skel.bones.map((b) => b.name), kinds = names.map(KIND), at = {};
  for (let i = 0; i < n; i++) { p.set([A.position.getX(i), A.position.getZ(i), -A.position.getY(i)], i * 3); q.set([A.normal.getX(i), A.normal.getZ(i), -A.normal.getY(i)], i * 3); let b = 0, w = -1; for (let k = 0; k < 4; k++) { const v = A.skinWeight.getComponent(i, k); if (v > w) { w = v; b = A.skinIndex.getComponent(i, k); } } kind[i] = kinds[b]; }
  for (const b of skel.bones) at[b.name.replace('Bip01_', '')] = b.getWorldPosition(new THREE.Vector3()).toArray();
  const big = Math.abs(at.Head[1]) < 10; for (const v of Object.values(at)) if (big) for (let k = 0; k < 3; k++) v[k] *= 100;
  return { who, A, n, p, q, kind, parts, names, at };
});
// Which point of the body each texture pixel lies on
const mapped = once(async (who, part, size) => {
  const M = await measure(who), uv = M.A.uv, ix = M.parts[part], pos = new Float32Array(size * size * 3), kind = new Uint8Array(size * size).fill(255), sure = new Uint8Array(size * size);
  for (let t = 0; t < ix.length; t += 3) {
    if (!(t % 600)) await breathe(); const v = [ix[t], ix[t + 1], ix[t + 2]], X = v.map((i) => uv.getX(i) * size), Y = v.map((i) => (1 - uv.getY(i)) * size), d = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(d) < 1e-6) continue;
    const e = (2.2 * Math.max(Math.hypot(X[1] - X[0], Y[1] - Y[0]), Math.hypot(X[2] - X[0], Y[2] - Y[0]), Math.hypot(X[2] - X[1], Y[2] - Y[1]))) / Math.abs(d), k0 = M.kind[v[0]], k1 = M.kind[v[1]], k2 = M.kind[v[2]], kd = k1 === k2 ? k1 : k0;
    for (let y = Math.floor(Math.min(...Y)) - 2; y <= Math.max(...Y) + 2; y++) for (let x = Math.floor(Math.min(...X)) - 2; x <= Math.max(...X) + 2; x++) {
      const b = ((x + 0.5 - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y + 0.5 - Y[0])) / d, c = ((X[1] - X[0]) * (y + 0.5 - Y[0]) - (x + 0.5 - X[0]) * (Y[1] - Y[0])) / d, a = 1 - b - c, low = Math.min(a, b, c); if (low < -e) continue;
      const o = (((y % size) + size) % size) * size + (((x % size) + size) % size); if (low < 0 && kind[o] !== 255) continue; if (sure[o] && low < 0) continue; sure[o] = low >= 0; kind[o] = kd; for (let j = 0; j < 3; j++) pos[o * 3 + j] = a * M.p[v[0] * 3 + j] + b * M.p[v[1] * 3 + j] + c * M.p[v[2] * 3 + j];
    }
  }
  return { pos, kind };
});
const photo = once(async (url, size) => { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, size, size); return g.getImageData(0, 0, size, size).data; });

const sheet = (c, wrap, flip = false) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = flip; t.anisotropy = 4; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
// Dhaka weave: stepped diamonds in red, black, orange and green on cream
const INK = ['#a81c28', '#1d1a1c', '#efe6d2', '#d9701e', '#23613f'].map(rgb);
export function dhaka(u, v) { const a = Math.floor(u * 22) / 22, b = Math.floor(v * 22) / 22, cu = Math.floor(a), cv = Math.floor(b), x = Math.abs(a - cu - 0.5) * 2, y = Math.abs(b - cv - 0.5) * 2, d = x + y; return d < 0.26 ? INK[3] : d < 0.42 ? INK[1] : d < 0.52 ? INK[2] : d < 0.98 ? INK[0] : d < 1.12 ? INK[2] : d < 1.34 ? INK[1] : INK[(cu + cv) & 1 ? 4 : 0]; }

// ---- Painted clothes. Each gets (x, h, f, kind, t = how far down the arm) and returns a colour, or null to keep the photo
const seam = (v, w) => { const k = Math.abs(((v % 1) + 1) % 1 - 0.5) * 2; return k > 1 - w ? 0.72 : 0.94 + 0.12 * Math.sin((1 - k) * 1.57); };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const trousers = (c, x, h, f) => { const side = Math.abs(f + 0.5) < 0.35 && h > 18; return mul(c, side ? 0.6 : h > 43 && h < 60 && f > 3 ? 0.78 : 1); };
const jacket = (main, yoke, legs, { sleeve = main, quilt = false, logo = true } = {}) => { const m = rgb(main), y = rgb(yoke), l = rgb(legs), s = rgb(sleeve), gold = rgb('#f5a81c'); return (x, h, f, k, t) => {
  if (k === 3) return trousers(l, x, h, f); if (k === 1) return t > 0.93 ? y : mul(s, quilt && sleeve === main ? seam(t * 9, 0.12) : 1); if (k) return null; if (h < 91) return trousers(l, x, h, f);
  if (f > 3 && Math.abs(x) < 0.45 && h > 92) return [28, 30, 34]; if (logo && f > 3 && x > 6.4 && x < 10.4 && h > 128 && h < 130) return gold;
  return h > 137 ? y : mul(m, quilt ? seam(h / 6.5, 0.14) : Math.abs(h - 112) < 0.3 ? 0.7 : 1); }; };
const suit = (main, dark) => { const m = rgb(main), d = rgb(dark), belt = rgb('#1f6fb0'), tape = rgb('#e9ecee'); return (x, h, f, k, t) => {
  if (k === 2) return d; if (k === 1) return t > 0.9 || (t < 0.2) ? mul(d, seam(t * 11, 0.14)) : mul(m, seam(t * 11, 0.14)); if (k === 5 || k === 6) return null;
  if (h > 96 && h < 100.5) return Math.abs(h - 98.2) < 0.7 ? tape : belt; if (k === 3 && h > 77 && h < 81) return Math.abs(h - 79) < 0.6 ? tape : belt; // climbing harness
  if (k !== 3 && f > 3 && Math.abs(x) < 0.5) return [22, 24, 27]; const c = h > 138 || (h < 62 && h > 40 && f > 2) || (k === 3 && Math.abs(x) > 15.5) || h < 24 ? d : m; return mul(c, seam(h / 6.2, 0.14)); }; };
const daura = (cloth, coat) => { const c = rgb(cloth), w = rgb(coat); return (x, h, f, k, t) => {
  if (k === 4) return [38, 28, 24]; if (k === 1) return t > 0.95 ? mul(c, 0.84) : c; if (k === 3) return c; if (k) return null;
  const open = f > 2 && Math.abs(x) < 1.1 + Math.max(0, h - 117) * 0.34; if (h > 103 && !open && Math.hypot(x, f * 0.8) > 6.5) return f > 2 && Math.abs(Math.abs(x) - 1.7 - Math.max(0, h - 117) * 0.34) < 0.22 ? mul(w, 1.7) : f > 2 && x < 0 && Math.hypot(((h + 3) % 8) - 4, x + 2.6) < 0.62 ? [196, 160, 84] : w;
  return f > 2 && Math.abs(x + (h - 128) * 0.35) < 0.3 ? mul(c, 0.72) : c; }; }; // crossed front, seen in the opening of the waistcoat
const cholo = (main, trim, scarf) => { const m = rgb(main), g = rgb(trim); return (x, h, f, k, t) => {
  if (k === 4) return [52, 34, 28]; if (k === 1) return t > 0.93 || Math.abs(t - 0.89) < 0.012 ? g : m; if (k === 3) return m; if (k) return null;
  if (h > 131 && (f < 3 || h > 134)) return scarf ? dhaka((x + 40) / 5.5, (h + f) / 5.5) : m; return f > 2 && Math.abs(x + (h - 118) * 0.32) < 0.55 ? g : m; }; };
const bakhu = (robe, blouse) => { const r = rgb(robe), b = rgb(blouse), g = rgb('#c79a3a'); return (x, h, f, k, t) => {
  if (k === 4) return [60, 30, 30]; if (k === 1) return t > 0.94 ? g : t < 0.14 ? r : b; if (k === 3) return r; if (k) return null;
  const v = f > 1 ? Math.abs(x) - Math.max(0, h - 120) * 0.42 : 9; return h > 120 && v < -0.5 ? b : h > 120 && v < 0.5 ? g : r; }; };

const TAN = { sherpa: [0.9, 0.74, 0.68], dai: [0.84, 0.7, 0.62], didi: [0.97, 0.83, 0.74], sherpani: [0.99, 0.82, 0.76] };
// Every character: which body, what they wear, and what is built around it
export const CAST = {
  trekker: { mesh: 'trekker', body: jacket('#a5282b', '#23282f', '#34383f'), boots: ['#6d4a30', '#c0392b'], taper: 1 },
  friend: { mesh: 'friend', body: jacket('#22727a', '#1d3a44', '#756b52'), boots: ['#59616a', '#f0a21c'], taper: 1 },
  guest: { mesh: 'guide', boots: ['#7a5636', '#2c5f86'], taper: 1 },
  sherpa: { mesh: 'trekker', body: jacket('#1d416b', '#142b47', '#454037', { sleeve: '#b5642a', quilt: true }), boots: ['#4b3a2c', '#f0a21c'], taper: 1, skin: TAN.sherpa, tash: 0.3, topi: 1 },
  dai: { mesh: 'driver', body: daura('#e4d9bf', '#2b2d33'), skin: TAN.dai, tash: 0.72, topi: 1, taper: 2, skirt: { hem: 60, flare: 1.17, cloth: '#e4d9bf', sash: '#efe9dc', kind: 'plain' } },
  didi: { mesh: 'friend', body: cholo('#7c1b2c', '#d0a03c', true), skin: TAN.didi, hair: 1, tika: 1, beads: ['#1f7a4d', '#d8a93c'], skirt: { hem: 6, flare: 1.5, cloth: '#a3202c', sash: '#e6b83a', kind: 'sari' } },
  sherpani: { mesh: 'friend', body: bakhu('#25262f', '#b8325f'), skin: TAN.sherpani, hair: 1, beads: ['#c2412d', '#2a9c9c'], skirt: { hem: 6, flare: 1.32, cloth: '#25262f', sash: '#b8325f', kind: 'apron' } },
};
const SUMMIT = { trekker: suit('#d2321e', '#20242a'), friend: suit('#1f7fae', '#20242a'), sherpa: suit('#eda31b', '#20242a'), guest: suit('#3f7f4b', '#20242a') };

const painted = once(async (name, part, gear, size) => {
  const C = CAST[name], M = await measure(C.mesh), fn = part === 'body' ? (gear === 'summit' ? SUMMIT[name] : C.body) : null, src = await photo(`/world/people/${C.mesh}-${part}.webp`, size), { pos, kind } = await mapped(C.mesh, part, size);
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), out = g.createImageData(size, size), D = out.data, sum = [0, 0, 0, 0, 0, 0, 0], num = [0, 0, 0, 0, 0, 0, 0]; D.set(src);
  const lum = (i) => src[i * 4] * 0.35 + src[i * 4 + 1] * 0.5 + src[i * 4 + 2] * 0.15; for (let i = 0; i < kind.length; i += 3) if (kind[i] < 7) { sum[kind[i]] += lum(i); num[kind[i]]++; }
  const [S, H] = [M.at.L_UpperArm, M.at.L_Hand], ax = H[0] - S[0], ay = H[1] - S[1], al = ax * ax + ay * ay, lip = M.at.MUpperLip, brow = M.at.MMiddleEyebrow, skin = C.skin ?? [1, 1, 1];
  for (let i = 0; i < kind.length; i++) {
    if (!(i % 24000)) await breathe(); const k = kind[i]; if (k === 255) continue; const x = pos[i * 3], h = pos[i * 3 + 1], f = pos[i * 3 + 2], L = lum(i), o = i * 4;
    if (part === 'head') {
      if (k === 6) { if (C.skin && L < 150) { D[o] = L * 0.62; D[o + 1] = L * 0.42; D[o + 2] = L * 0.3; } continue; }
      let r = src[o] * skin[0], gr = src[o + 1] * skin[1], b = src[o + 2] * skin[2];
      if (C.hair) { const hi = Math.max(src[o], 1), warm = (src[o + 1] - src[o + 2]) / hi, red = (src[o] - src[o + 1]) / hi, m = clamp(smooth(0.13, 0.22, warm - red * 0.55) + smooth(brow[1] + 4.2, brow[1] + 6, h) + smooth(0.5, -1, f) * smooth(lip[1] + 1, lip[1] + 3, h)) * smooth(lip[1] + 0.5, lip[1] + 3, h); const v = L * 0.17; r = lerp(r, v * 1.15, m); gr = lerp(gr, v * 0.9, m); b = lerp(b, v * 0.8, m); }
      if (C.tash && f > lip[2] - 4) { const m = C.tash * smooth(3.9, 2.4, Math.abs(x)) * smooth(0.75, 0.3, Math.abs(h - lip[1] - 1.05 + Math.abs(x) * 0.3)); r = lerp(r, 26, m); gr = lerp(gr, 21, m); b = lerp(b, 18, m); }
      if (C.tika && f > 5 && Math.hypot(x, h - brow[1] - 1.5) < 0.5) { r = 178; gr = 22; b = 30; }
      D[o] = r; D[o + 1] = gr; D[o + 2] = b; continue;
    }
    // Clean cloth edges: decide sleeve, cuff and hem by position instead of by triangle
    const t = clamp(((Math.abs(x) - S[0]) * ax + (h - S[1]) * ay) / al, 0, 1.2); let e = k; if (k < 2 && h > 112) e = Math.abs(x) > S[0] * 0.86 - (h - S[1]) * 0.05 ? 1 : 0; else if (k === 2 && t < 1.04) e = 1; if (k === 3 || k === 4) e = h < 9.5 ? 4 : 3;
    const v = fn?.(x, h, f, e, t); if (v) { const s = clamp(0.35 + (0.65 * L) / (sum[k] / Math.max(1, num[k])), 0.55, 1.18); D[o] = v[0] * s; D[o + 1] = v[1] * s; D[o + 2] = v[2] * s; } else if (k === 2 || k === 5) { D[o] *= skin[0]; D[o + 1] *= skin[1]; D[o + 2] *= skin[2]; }
  }
  g.putImageData(out, 0, 0); return sheet(c, true, true);
});

// ---- Body shape under the clothes
const shaped = once(async (name, gear, covered) => {
  const C = CAST[name], M = await measure(C.mesh), P = new Float32Array(M.n * 3), sum = gear === 'summit', { at } = M, brim = at.MMiddleEyebrow[1] + 3.4, boots = C.boots, sk = C.skirt, gone = new Uint8Array(M.n), hi = new Uint8Array(M.n);
  for (let i = 0; i < M.n; i++) {
    let x = M.p[i * 3], h = M.p[i * 3 + 1], f = M.p[i * 3 + 2]; const k = M.kind[i], nx = M.q[i * 3], nh = M.q[i * 3 + 1], nf = M.q[i * 3 + 2]; let g = 0;
    if (sum && k < 4 && k !== 2) g = k === 0 ? (h > 140 ? 0.8 : 2.2) : k === 1 ? 1.5 : h > 30 ? 1.6 : 0; if (sum && k === 2) g = 0.9; x += nx * g; h += nh * g * 0.4; f += nf * g;
    if (C.taper && k === 3 && h < 55) { const s = Math.sign(M.p[i * 3]) || 1, a = at.L_Calf, b = at.L_Foot, u = clamp((a[1] - h) / (a[1] - b[1])), cx = lerp(a[0], b[0], u) * s, cf = lerp(a[2], b[2], u) - 0.6, r = Math.hypot(x - cx, f - cf), top = lerp(sum ? 10.5 : 9, sum ? 7.4 : 5.7, smooth(50, 17, h)); if (r > top) { x = cx + ((x - cx) / r) * top; f = cf + ((f - cf) / r) * top; } }
    if (covered && k === 5 && h > brim - 2.5) { const m = smooth(brim - 2.5, brim + 1, h), cf = at.Head[2] + 1.6, r = Math.hypot(x / 7.4, (f - cf) / 9.2); if (r > 1) { x = lerp(x, x / r, m); f = lerp(f, cf + (f - cf) / r, m); } h = Math.min(h, brim + 4.5 + (h - brim) * 0.1); hi[i] = 1; } // hair pressed flat under a hat
    if (boots && (k === 4 || (k === 3 && h < 16))) gone[i] = 1; if (sk && (k === 3 || k === 0) && h < 90 && h > sk.hem + 7) gone[i] = 1;
    P.set([x, -f, h], i * 3);
  }
  const make = (ix, drop) => { const o = []; for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; if (!(drop[a] && drop[b] && drop[c])) o.push(a, b, c); } const g = new THREE.BufferGeometry(); g.setAttribute('position', pa); for (const n of ['normal', 'uv', 'skinIndex', 'skinWeight']) g.setAttribute(n, M.A[n]); g.setIndex(o); return g; }, pa = new THREE.BufferAttribute(P, 3);
  return { body: make(M.parts.body, gone), head: make(M.parts.head, new Uint8Array(M.n)), opacity: M.parts.opacity.length ? make(M.parts.opacity, covered ? hi : new Uint8Array(M.n)) : null };
});

// ---- Skirts and waist cloths, moved by the hips and legs
const dressed = once(async (name) => {
  const C = CAST[name], K = C.skirt, M = await measure(C.mesh), hip = M.at.Pelvis[1], N = 72, waist = hip + 13, rows = Math.max(16, Math.round((waist - K.hem) / 3)), ring = new Map();
  const around = (h) => { const key = Math.round(h); if (ring.has(key)) return ring.get(key); let r = new Float32Array(N).fill(9); for (let i = 0; i < M.n; i++) if (M.kind[i] === 0 || M.kind[i] === 3) { if (Math.abs(M.p[i * 3 + 1] - key) > 3.5) continue; const x = M.p[i * 3], f = M.p[i * 3 + 2] + 1, a = Math.round((Math.atan2(x, f) / 6.2832 + 1) * N) % N; for (let j = -2; j <= 2; j++) r[(a + j + N) % N] = Math.max(r[(a + j + N) % N], Math.hypot(x, f)); } for (let s = 0; s < 3; s++) r = r.map((_, i) => (r[(i + N - 1) % N] + r[i] * 2 + r[(i + 1) % N]) / 4); ring.set(key, r); return r; };
  const pos = [], uv = [], si = [], sw = [], ix = [], id = (n) => M.names.indexOf(`Bip01_${n}`), B = [id('Pelvis'), id('L_Thigh'), id('R_Thigh'), id('Spine')], BC = [id('L_Calf'), id('R_Calf')];
  const row = (h, rad, v) => { for (let j = 0; j <= N; j++) { const a = (j / N) * 6.2832 + Math.PI, r = rad((j + N / 2) % N, a), x = Math.sin(a) * r, f = Math.cos(a) * r - 1; pos.push(x, -f, h); uv.push(j / N, v);
    const d = smooth(hip + 4, hip - 32, h), side = smooth(-9, 9, x), low = smooth(hip - 38, hip - 62, h) * 0.55; if (h > hip + 4) { si.push(B[0], B[3], 0, 0); sw.push(0.55, 0.45, 0, 0); } else if (low < 0.01) { si.push(B[0], B[1], B[2], 0); sw.push(1 - d * 0.75, d * 0.75 * side, d * 0.75 * (1 - side), 0); } else { const l = d * 0.75; si.push(B[0], side > 0.5 ? B[1] : B[2], side > 0.5 ? BC[0] : BC[1], side > 0.5 ? B[2] : B[1]); const m = Math.max(side, 1 - side); sw.push(1 - l, l * m * (1 - low), l * m * low, l * (1 - m)); } } };
  const join = (from, n) => { for (let i = 0; i < n; i++) for (let j = 0; j < N; j++) { const a = from + i * (N + 1) + j, b = a + N + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } };
  const base = around(waist - 4), hips = around(hip - 6), pleat = K.kind === 'plain' ? 0.35 : 0.9;
  for (let i = 0; i <= rows; i++) { const h = lerp(waist - 2, K.hem, i / rows), k = i / rows; row(h, (j, a) => { const b = h > hip - 6 ? around(h) : hips, r0 = Math.max(b[j], h > hip - 6 ? 0 : hips[j]) + (K.kind === 'plain' ? 2 : 1.1), open = 1 + (K.flare - 1) * smooth(0.12, 1, k); return Math.max(r0, base[j] * 0.9) * open + Math.sin(a * (K.kind === 'plain' ? 9 : 17) + Math.sin(a * 3) * 2) * pleat * smooth(0.15, 0.9, k) * (K.kind === 'apron' && Math.cos(a) > 0.55 ? 0.15 : 1); }, 0.15 + k * 0.85); } join(0, rows);
  const from = pos.length / 3; for (let i = 0; i <= 8; i++) { const h = lerp(waist + 1.5, hip + 2.5, i / 8), b = around(h); row(h, (j) => b[j] + (K.kind === 'plain' ? 2.4 : 1.3) + Math.abs(Math.sin((i / 8) * 9.42)) * 1.0 * (i % 8 ? 1 : 0.2), (i / 8) * 0.14); } join(from, 8);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(ix); g.computeVertexNormals();
  // The cloth: gold borders on a sari, striped pangden apron on a Sherpa dress
  const W = 512, c = document.createElement('canvas'); c.width = c.height = W; const x = c.getContext('2d'); x.fillStyle = K.cloth; x.fillRect(0, 0, W, W); const y = (v) => (0.15 + v * 0.85) * W;
  if (K.kind === 'sari') { x.fillStyle = '#d0a03c'; for (const [a, b] of [[0.9, 0.955], [0.865, 0.873], [0.97, 0.978]]) x.fillRect(0, y(a), W, (b - a) * W * 0.85); for (let j = 0; j < 14; j++) for (let i = 0; i < 26; i++) { x.beginPath(); x.arc((i + (j % 2) / 2) * (W / 26), y(0.06 + j * 0.058), 1.8, 0, 7); x.fill(); } x.fillStyle = '#5c1019'; for (let i = 0; i < 52; i++) { x.beginPath(); x.moveTo(i * (W / 52), y(0.955)); x.lineTo((i + 0.5) * (W / 52), y(0.905)); x.lineTo((i + 1) * (W / 52), y(0.955)); x.fill(); } }
  if (K.kind === 'apron') { const col = ['#c0392b', '#e8b23a', '#2a8a62', '#efe6d2', '#2d5fa3', '#d9701e', '#8e2f6b', '#1d1a1c']; for (const [a, s] of [[0.385, 0], [0.462, 3], [0.539, 5]]) for (let v = 0; v < 46; v++) { x.fillStyle = col[(v * 3 + s + (v % 5)) % 8]; x.fillRect(a * W, y(0.02 + v * 0.019), 0.076 * W, W * 0.0165); } x.strokeStyle = '#c79a3a'; x.lineWidth = 3; x.strokeRect(0.385 * W, y(0.01), 0.23 * W, W * 0.755); }
  if (K.kind === 'plain') { x.strokeStyle = 'rgb(90 75 50 / .45)'; x.lineWidth = 3; x.beginPath(); x.moveTo(0.44 * W, y(0)); x.lineTo(0.4 * W, W); x.stroke(); }
  x.fillStyle = K.sash; x.fillRect(0, 0, W, W * 0.145); x.strokeStyle = 'rgb(0 0 0 / .16)'; x.lineWidth = 2; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(0, i * 13 + 4); x.bezierCurveTo(W * 0.3, i * 13 + 12, W * 0.6, i * 13 - 4, W, i * 13 + 6); x.stroke(); }
  if (K.kind === 'apron') { x.fillStyle = '#d9dcdd'; x.beginPath(); x.arc(W / 2, W * 0.07, 17, 0, 7); x.fill(); x.fillStyle = '#c2412d'; x.beginPath(); x.arc(W / 2, W * 0.07, 7, 0, 7); x.fill(); }
  return { g, map: sheet(c) };
});

// ---- Hats, boots, poles and climbing gear (metres)
const std = (color, roughness = 0.85, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const tint = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const join = (list, opt) => { const m = new THREE.Mesh(mergeGeometries(list), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...opt })); m.castShadow = true; return m; };
const rod = (a, b, r, r2 = r, n = 8) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; };
let weave;
export function topi() {
  if (!weave) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'), im = x.createImageData(512, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 512; i++) { const p = dhaka((i / 512) * 10, (j / 128) * 2.2), k = 0.9 + 0.1 * ((i + j) & 1); im.data.set([p[0] * k, p[1] * k, p[2] * k, 255], (j * 512 + i) * 4); } x.putImageData(im, 0, 0); weave = sheet(c, true); }
  // Straight sides that lean in, then a soft crease along the crown, higher at the front left
  const N = 48, R = 12, pos = [], uv = [], ix = []; for (let i = 0; i <= R; i++) for (let j = 0; j <= N; j++) { const a = (j / N) * 6.2832, s = Math.sin(a), c = Math.cos(a), tall = 0.084 + 0.022 * c + 0.015 * s; let k, y; if (i <= 7) { k = 1 - 0.1 * (i / 7); y = tall * (i / 7); } else { const u = (i - 7) / 5; k = 0.9 * (1 - u); y = tall + 0.008 * Math.sin(u * 3.14) - 0.02 * u * u; } pos.push(s * 0.094 * (i > 7 ? k * 0.9 + 0.0 : k), y, c * (0.113 * (i > 7 ? 0.9 * (1 - ((i - 7) / 5) ** 2 * 0.35) : k))); uv.push(j / N, i / R); }
  for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, std('#ffffff', 0.95, { map: weave, side: THREE.DoubleSide })); m.castShadow = true; return m;
}
// A boot around the ankle at (0,0,0) on the ground, toes forward
export function boot([leather, lace] = ['#6d4a30', '#c0392b'], high = false) {
  const N = 28, top = high ? 0.33 : 0.185, rows = [[0.018, -0.088, 0.196, 0.05], [0.04, -0.09, 0.198, 0.052], [0.065, -0.088, 0.186, 0.05], [0.085, -0.084, 0.14, 0.047], [0.105, -0.08, 0.095, 0.045], [0.13, -0.077, 0.066, 0.045], [0.16, -0.077, 0.058, 0.049], [top, high ? -0.085 : -0.08, high ? 0.072 : 0.054, high ? 0.068 : 0.049], [top - 0.004, -0.06, 0.045, 0.04]], pos = [], ix = [];
  for (const [y, b, t, w] of rows) for (let j = 0; j <= N; j++) { const a = (j / N) * 6.2832, s = Math.sin(a), c = Math.cos(a), z = c > 0 ? 0.01 + (t - 0.01) * Math.abs(c) ** 0.85 : 0.01 - (0.01 - b) * Math.abs(c) ** 0.85; pos.push(Math.sign(s) * Math.abs(s) ** 0.82 * w * (c > 0 && y < 0.09 ? 1.06 - 0.1 * c : 1), y, z); }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const up = new THREE.BufferGeometry(); up.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); up.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); up.setIndex(ix); up.computeVertexNormals(); const shell = tint(up, leather), p = shell.attributes.position, col = shell.attributes.color, k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); k.set(z > 0.15 || y < 0.034 || (z < -0.07 && y < 0.09) ? '#23262a' : high && y > 0.17 ? '#2a2f36' : leather); col.setXYZ(i, k.r, k.g, k.b); }
  const o = new THREE.Shape(); for (let j = 0; j <= 30; j++) { const a = (j / 30) * 6.2832, s = Math.sin(a), c = Math.cos(a), x = Math.sign(s) * Math.abs(s) ** 0.8 * (c > 0 ? 0.056 - 0.005 * c : 0.049), z = c > 0 ? 0.205 * c ** 0.85 : -0.097 * Math.abs(c) ** 0.8; j ? o.lineTo(x, -z) : o.moveTo(x, -z); }
  const sole = new THREE.ExtrudeGeometry(o, { depth: 0.022, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1 }).rotateX(-Math.PI / 2), list = [shell, tint(sole, '#17191c')];
  for (let i = 0; i < 5; i++) { const y = 0.093 + i * 0.019, z = [0.128, 0.094, 0.074, 0.066, 0.063][i]; for (const s of [-1, 1]) list.push(tint(rod([-0.026 * s, y - 0.007, z - 0.004], [0.026 * s, y + 0.007, z - 0.006], 0.0032, 0.0032, 5), lace)); }
  if (!high) list.push(tint(new THREE.TorusGeometry(0.05, 0.011, 7, 22).rotateX(Math.PI / 2).scale(0.92, 1, 1.18).translate(0, top - 0.004, -0.009), '#2b2f34'));
  if (high) { const st = '#aeb6bd'; for (const s of [-1, 1]) { list.push(tint(rod([s * 0.045, 0.012, -0.075], [s * 0.05, 0.012, 0.15], 0.006, 0.006, 5), st)); for (const z of [-0.07, -0.02, 0.05, 0.1, 0.15]) list.push(tint(rod([s * 0.047, 0.014, z], [s * 0.052, -0.026, z], 0.0065, 0.0012, 5), st)); list.push(tint(rod([s * 0.022, 0.014, 0.195], [s * 0.024, -0.008, 0.236], 0.0065, 0.0012, 5), st)); } list.push(tint(new THREE.TorusGeometry(0.066, 0.007, 6, 20).rotateX(Math.PI / 2).scale(0.8, 1, 1.12).translate(0, 0.095, -0.012), '#f0a21c')); } // crampons
  return join(list);
}
// Grip at the origin, tip straight down
export function pole(color = '#c0392b', long = 1.02) {
  return join([tint(rod([0, 0.075, 0], [0, -0.075, 0], 0.0165, 0.018, 10), '#b98a57'), tint(new THREE.SphereGeometry(0.021, 10, 8).scale(1, 0.75, 1).translate(0, 0.08, 0), '#1c1f23'), tint(rod([0, -0.075, 0], [0, -0.17, 0], 0.014, 0.015, 10), '#1c1f23'), tint(rod([0, -0.17, 0], [0, -long * 0.55, 0], 0.009, 0.009), color), tint(rod([0, -long * 0.55, 0], [0, -long + 0.05, 0], 0.007, 0.007), '#cdd3d8'), tint(rod([0, -long * 0.53, 0], [0, -long * 0.58, 0], 0.0125, 0.0125), '#1c1f23'), tint(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 14).translate(0, -long + 0.055, 0), '#1c1f23'), tint(rod([0, -long + 0.05, 0], [0, -long, 0], 0.006, 0.0035), '#6f777e'), tint(new THREE.TorusGeometry(0.035, 0.0035, 5, 16).scale(0.7, 1.2, 1).translate(0.02, 0.03, 0), '#1c1f23')], { roughness: 0.45, metalness: 0.15 });
}
export function axe() { return join([tint(rod([0, 0.02, 0], [0, -0.6, 0], 0.011, 0.012), '#2f6fa8'), tint(rod([0, -0.6, 0], [0, -0.68, 0], 0.009, 0.002), '#c5ccd2'), tint(rod([0, 0.03, 0], [0, 0.005, 0.16], 0.012, 0.004, 5), '#c5ccd2'), tint(new THREE.BoxGeometry(0.05, 0.008, 0.085).translate(0, 0.03, -0.055), '#c5ccd2'), tint(rod([0, -0.4, 0], [0, -0.58, 0], 0.016, 0.016), '#1c1f23')], { roughness: 0.4, metalness: 0.35 }); }
// Goggles, and an oxygen mask with its hose above 8,000 m. Origin between the eyes.
export function goggles(mask) {
  const g = new THREE.Group(), lens = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.056, 24, 1, true, -0.92, 1.84), new THREE.MeshStandardMaterial({ color: '#e0761c', roughness: 0.12, metalness: 0.75, side: THREE.DoubleSide })); lens.position.z = -0.066; g.add(lens);
  const p = [tint(new THREE.TorusGeometry(0.0815, 0.0055, 6, 30, 1.9).rotateZ(-0.95).rotateX(Math.PI / 2).rotateY(-Math.PI / 2).translate(0, 0.029, -0.066), '#17191c'), tint(new THREE.TorusGeometry(0.0815, 0.0055, 6, 30, 1.9).rotateZ(-0.95).rotateX(Math.PI / 2).rotateY(-Math.PI / 2).translate(0, -0.029, -0.066), '#17191c'), tint(new THREE.CylinderGeometry(0.087, 0.087, 0.03, 30, 1, true, 0.95, 4.4).scale(0.98, 1, 1.18).translate(0, 0, -0.085), '#20242a')];
  if (mask) { p.push(tint(new THREE.SphereGeometry(0.046, 16, 12).scale(1, 1.12, 0.95).translate(0, -0.082, 0.0), '#3b4148'), tint(new THREE.CylinderGeometry(0.02, 0.024, 0.03, 14).rotateX(1.2).translate(0, -0.1, 0.043), '#17191c'), tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.115, 0.045], [0.06, -0.2, 0.05], [0.14, -0.27, 0.0], [0.15, -0.26, -0.17]].map((q) => new THREE.Vector3(...q))), 18, 0.011, 7), '#565e66')); }
  g.add(join(p, { side: THREE.DoubleSide })); return g;
}
export function beads([a, b]) { const l = []; for (const [r, y, c, n] of [[0.075, 0, a, 34], [0.092, -0.018, b, 40]]) for (let i = 0; i < n; i++) { const t = (i / n) * 6.2832, front = Math.max(0, Math.cos(t)); l.push(tint(new THREE.SphereGeometry(0.0058, 6, 5).translate(Math.sin(t) * r * 0.95, y - front * front * 0.07, Math.cos(t) * r * 0.85 + front * 0.03), c)); } return join(l, { roughness: 0.35 }); }

// Everything needed to put a character on its skeleton
export async function outfit(name, gear, covered, size) {
  const C = CAST[name], g = gear === 'summit' && SUMMIT[name] ? 'summit' : 'trek', M = await measure(C.mesh);
  const [shape, body, head, skirt] = await Promise.all([shaped(name, g, covered ? 1 : 0), painted(name, 'body', g, size), C.skin ? painted(name, 'head', '', 512) : null, C.skirt ? dressed(name) : null]);
  return { C, at: M.at, shape, body, head, skirt, summit: g === 'summit' };
}
