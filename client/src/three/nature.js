// Trees, bushes, rocks and grass, placed by height and slope.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { breathe, seeded } from './geo.js';
import { matte } from './noise.js';
import { tex } from './ground.js';

const gltf = new GLTFLoader(), models = {};
export const model = (path) => (models[path] ??= gltf.loadAsync(`/world/${path}.glb`));
const cross = (planes) => mergeGeometries(Array.from({ length: planes }, (_, i) => {
  const g = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY((i / planes) * Math.PI), n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0); return g;
}));
// Light both sides of a leaf card the same, so crossed cards read as one plant
const soft = (m) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s) => { was(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; m.customProgramCacheKey = () => 'leaf'; return m; };
const leaf = (name, color = '#ffffff', lift = 1.3) => { const m = matte({ map: tex(name, true, 'nature'), alphaTest: 0.38, side: THREE.DoubleSide, color }); m.color.multiplyScalar(lift); return soft(m); };
let blade;
const grassTex = () => (blade ??= (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = seeded(5);
  for (let i = 0; i < 170; i++) { const x = 40 + r() * 176, h = 70 + r() * 170, b = (r() - 0.5) * 90, l = 24 + r() * 26; g.strokeStyle = `hsl(${46 + r() * 24} ${20 + r() * 14}% ${l}%)`; g.lineWidth = 0.8 + r() * 1.7; g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x, 256 - h * 0.6, x + b, 256 - h); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })());

function fill(geo, mat, items, shadow) {
  const m = new THREE.InstancedMesh(geo, mat, items.length), o = new THREE.Object3D(), c = new THREE.Color();
  items.forEach((t, i) => { o.position.set(t.x, t.y, t.z); o.rotation.set(t.tilt ?? 0, t.turn, 0); o.scale.set(t.w, t.h, t.d ?? t.w); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(t.shade)); });
  m.castShadow = !!shadow; m.receiveShadow = !mat.alphaTest; m.computeBoundingSphere(); return m;
}
let few;
// A rougher copy of a shape: points that share a cell are merged into one
function simple(g, cells) {
  const p = g.attributes.position, uv = g.attributes.uv, ix = g.index, at = new Map(), of = [], pos = [], tx = [], n = [], out = []; g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3()), cell = Math.max(s.x, s.y, s.z) / cells;
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i) - b.min.x, p.getY(i) - b.min.y, p.getZ(i) - b.min.z].map((v) => Math.floor(v / cell)).join(); let c = at.get(k); if (c === undefined) { c = n.length; at.set(k, c); n.push(0); pos.push(0, 0, 0); tx.push(uv.getX(i), uv.getY(i)); } n[c]++; pos[c * 3] += p.getX(i); pos[c * 3 + 1] += p.getY(i); pos[c * 3 + 2] += p.getZ(i); of.push(c); }
  for (let c = 0; c < n.length; c++) for (let k = 0; k < 3; k++) pos[c * 3 + k] /= n[c];
  for (let i = 0; i < ix.count; i += 3) { const [x, y, z] = [0, 1, 2].map((k) => of[ix.getX(i + k)]); if (x !== y && y !== z && x !== z) out.push(x, y, z); }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(tx, 2)); r.setIndex(out); r.computeVertexNormals(); return r;
}
export async function plant(spot, { alt, low = false, dry = false, seed = 11, clear = 2, forest = 1, keep = [] }) {
  const g = new THREE.Group(), rnd = seeded(seed), f = low ? 0.5 : 1;
  const scatter = async (n, r0, r1, gap, make, maxSlope = 0.8) => {
    const out = []; for (let i = 0; i < n * 5 && out.length < n; i++) { if (!(i % 24)) await breathe();
      const p = spot.line?.length > 4 && rnd() < 0.75 ? spot.line[(rnd() * spot.line.length) | 0] : { x: 0, z: 0 }, a = rnd() * 6.283, r = r0 + (r1 - r0) * rnd() ** 1.8, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      const y = spot.height(x, z), slope = Math.hypot(spot.height(x + 1.5, z) - y, spot.height(x, z + 1.5) - y) / 1.5;
      if (slope > maxSlope || spot.clear(x, z) < gap || keep.some((k) => Math.hypot(k.x - x, k.z - z) < k.r)) continue;
      out.push({ x, y, z, turn: rnd() * 6.283, ...make(rnd, y + spot.origin.y) });
    } return out; };
  const add = (geo, mat, items, shadow) => items.length && g.add(fill(geo, mat, items, shadow));
  if (alt < 3950 && !dry && forest) {
    const kinds = alt > 2300 ? ['fir0', 'fir1', 'fir2'] : ['tree0', 'tree1', 'tree0'], tall = alt > 2300 ? [6, 15] : [5, 10], thin = alt > 3400 ? 0.35 : 1;
    for (const [i, k] of kinds.entries()) add(cross(3), leaf(k, alt > 2300 ? '#fff6f4' : '#f0dbe2', alt > 2300 ? 1.15 : 0.95), await scatter((alt > 2300 ? 200 : 330) * f * thin * forest, clear + 4, alt > 2300 ? 230 : 300, clear + 3, (r) => { const h = tall[0] + r() * (tall[1] - tall[0]); return { h: h * (alt > 2300 ? 1.35 : 1.1), w: h * (alt > 2300 ? 0.9 : 1.25), shade: 0.62 + r() * 0.4 }; }, 1.1), i < 2);
  }
  if (alt < 4500) for (const k of ['shrub0', 'shrub1']) add(cross(3), leaf(k, dry ? '#d9cba0' : '#b5c088'), await scatter((dry ? 60 : 150) * f, clear + 1, 60, clear + 1.6, (r) => { const h = 0.35 + r() * (alt > 3700 ? 0.5 : 1.2); return { h, w: h * 1.3, shade: 0.55 + r() * 0.5 }; }));
  if (alt < 4900) { const m = soft(matte({ map: grassTex(), alphaTest: 0.35, side: THREE.DoubleSide, color: alt > 3600 || dry ? '#b9b49c' : '#a3aa92' })); add(cross(2), m, await scatter((dry ? 350 : 1500) * f, clear * 0.6, 34, clear * 0.55, (r) => { const h = 0.16 + r() * 0.36; return { h, w: h * 1.4, shade: 0.6 + r() * 0.5 }; })); }
  const stone = (await model('nature/rock1')).scene.getObjectByProperty('isMesh', true), sg = stone.geometry.clone().applyMatrix4(stone.matrixWorld), sm = stone.material.clone(); sm.color.set(alt > 4600 ? '#b9bcc2' : '#a8a196');
  const rocks = async (n, a, b, r1, gap) => await scatter(n * f, clear * 0.6, r1, gap, (r) => { const s = a + (b - a) * r() ** 3; return { w: s, h: s * (0.8 + r() * 0.8), d: s * (0.7 + r() * 0.6), tilt: (r() - 0.5) * 0.7, shade: 0.7 + r() * 0.45 }; }, 1.6);
  const near = await rocks(260, 0.06, 0.4, 30, clear * 0.45), big = await rocks(70, 0.4, 2.2, 130, clear + 1.8);
  // Pebbles use a much simpler shape, and only boulders cast shadows
  few ??= { pebble: simple(sg, 5), boulder: simple(sg, 11) }; const sit = (t) => ({ ...t, y: t.y - t.h * 0.18 }); add(few.pebble, sm, near.map(sit)); add(few.boulder, sm, big.map(sit), true); sg.dispose();
  return g;
}
