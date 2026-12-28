// Vehicles built to real sizes in metres. All of them point along +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { duffel } from './people.js';

const paint = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.18 });
const glass = () => new THREE.MeshPhysicalMaterial({ color: '#10181f', roughness: 0.06, metalness: 0.2, envMapIntensity: 1.7 });
const M = (color, roughness = 0.7, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
export function sign(text, { w = 512, h = 128, bg = '#10243a', fg = '#ffffff', size = 64, font = 'IBM Plex Sans Variable, Nirmala UI, Noto Sans Devanagari, sans-serif' } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = [text].flat(); lines.forEach((l, i) => { let s = size; do g.font = `700 ${s}px ${font}`; while (g.measureText(l).width > w * 0.92 && (s -= 2) > 10); g.fillText(l, w / 2, (h * (i + 0.5)) / lines.length + 3); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, transparent: !bg });
}
function profile(pts, wheels, width, bevel) { // Side outline, with round wheel arches, pushed out to the full width
  const s = new THREE.Shape(); s.moveTo(...pts[0]); pts.slice(1).forEach((p) => (p.length === 4 ? s.quadraticCurveTo(...p) : s.lineTo(...p)));
  const floor = pts[0][1]; [...wheels].sort((a, b) => b.z - a.z).forEach((w) => { const a = Math.asin(Math.min(1, Math.max(0, floor - w.y) / w.r)), c = Math.cos(a) * w.r; s.lineTo(w.z + c, floor); s.absarc(w.z, w.y, w.r, a, Math.PI - a, false); }); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20 }); g.translate(0, 0, -(width - bevel * 2) / 2); g.rotateY(-Math.PI / 2); return g;
}
function wheel(r, w) { const g = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(r * 0.76, r * 0.25, 14, 34), M('#17181a', 0.95)); t.scale.z = w / (r * 0.5); g.add(t); const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w * 0.7, 26), M('#b9bfc4', 0.35, 0.8)); rim.rotation.x = Math.PI / 2; g.add(rim); const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.24, w * 0.95, 16), M('#6b7178', 0.4, 0.8)); hub.rotation.x = Math.PI / 2; g.add(hub);
  for (let i = 0; i < 8; i++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.065, r * 0.065, w * 0.74, 10), M('#1c1f22')); h.rotation.x = Math.PI / 2; h.position.set(Math.cos(i * 0.785) * r * 0.39, Math.sin(i * 0.785) * r * 0.39, 0); g.add(h); }
  g.traverse((m) => { m.castShadow = true; }); const o = new THREE.Group(); g.rotation.y = Math.PI / 2; o.add(g); return o; }
const spinner = (list, r) => (d) => list.forEach((w) => { w.rotation.x += d / r; });
const reserved = () => sign(['RESERVED', 'Infinite Exped'], { bg: '#ffffff', fg: '#10243a', w: 256, h: 128, size: 44 });

export function bus({ color = '#f3f5f6', stripe = '#f5a81c', to = 'Pokhara', ours = true } = {}) {
  const g = new THREE.Group(), W = 2.5, r = 0.5, wz = [3.2, -2.75], x = W / 2;
  const body = profile([[-5.1, 0.5], [-5.2, 1.0], [-5.16, 2.95], [-5.12, 3.2, -4.85, 3.22], [4.3, 3.22], [4.72, 3.2, 4.85, 2.95], [5.14, 1.45], [5.22, 1.25, 5.22, 1.0], [5.18, 0.5]], wz.map((z) => ({ z, y: r, r: 0.64 })), W, 0.11);
  add(g, body, paint(color)); add(g, new THREE.BoxGeometry(W * 0.9, 0.3, 9.6), M('#1d2125'), 0, 0.55, 0);
  const dark = glass(), black = M('#15191d', 0.5);
  for (const s of [-1, 1]) {
    add(g, new RoundedBoxGeometry(0.03, 0.98, 8.9, 3, 0.014), dark, s * (x + 0.002), 2.28, -0.42);
    for (let i = 0; i < 7; i++) add(g, new THREE.BoxGeometry(0.02, 0.98, 0.06), black, s * (x + 0.013), 2.28, -4.05 + i * 1.22);
    add(g, new THREE.BoxGeometry(0.012, 0.03, 8.8), M('#c9ced2', 0.3, 0.8), s * (x + 0.016), 1.98, -0.42);
    const band = add(g, new THREE.PlaneGeometry(9.7, 0.34), M(stripe, 0.45), s * (x + 0.006), 1.28, -0.1); band.rotation.y = (s * Math.PI) / 2;
    const thin = add(g, new THREE.PlaneGeometry(9.7, 0.07), M('#10243a', 0.45), s * (x + 0.006), 1.05, -0.1); thin.rotation.y = (s * Math.PI) / 2;
    if (ours) { const name = add(g, new THREE.PlaneGeometry(3.1, 0.42), sign('Infinite Exped', { bg: null, fg: '#10243a', w: 1024, h: 140, size: 118 }), s * (x + 0.012), 1.6, 0.2); name.rotation.y = (s * Math.PI) / 2; name.castShadow = false; }
    add(g, new RoundedBoxGeometry(0.09, 0.42, 0.24, 3, 0.04), black, s * (x + 0.24), 2.3, 5.08); add(g, new THREE.CylinderGeometry(0.016, 0.016, 0.34, 6), black, s * (x + 0.1), 2.62, 4.98).rotation.z = Math.PI / 2;
    const lamp = add(g, new RoundedBoxGeometry(0.42, 0.24, 0.06, 4, 0.03), new THREE.MeshStandardMaterial({ color: '#eef4f8', roughness: 0.1, emissive: '#fff6dc', emissiveIntensity: 0.5 }), s * 0.88, 0.98, 5.33); lamp.rotation.x = -0.05;
    add(g, new RoundedBoxGeometry(0.2, 0.5, 0.05, 3, 0.02), M('#a3211b', 0.3), s * 1.02, 1.15, -5.31);
  }
  const door = add(g, new RoundedBoxGeometry(0.03, 1.95, 0.8, 3, 0.012), dark, x + 0.006, 1.68, 4.12); door.castShadow = false; // Left side: Nepal drives on the left
  const ws = add(g, new RoundedBoxGeometry(2.2, 1.34, 0.05, 4, 0.02), dark, 0, 2.12, 5.125); ws.rotation.x = -0.19; add(g, new THREE.BoxGeometry(0.03, 1.3, 0.02), black, 0, 2.12, 5.155).rotation.x = -0.19;
  const board = add(g, new THREE.PlaneGeometry(1.7, 0.27), sign(ours ? `Tourist bus: ${to}` : to, { bg: '#0b1016', fg: '#ffc14a', w: 768, h: 120, size: 78 }), 0, 2.97, 5.03); board.rotation.x = -0.24;
  if (ours) { const card = add(g, new THREE.PlaneGeometry(0.62, 0.31), reserved(), -0.62, 1.69, 5.262); card.rotation.x = -0.19; }
  add(g, new RoundedBoxGeometry(2.42, 0.32, 0.22, 4, 0.08), M('#2a3036', 0.6), 0, 0.62, 5.3); add(g, new RoundedBoxGeometry(1.15, 0.2, 0.05, 3, 0.02), black, 0, 1.0, 5.33); add(g, new THREE.PlaneGeometry(0.52, 0.14), sign('बा २ ख ४५६७', { bg: '#1c4fa0', w: 256, h: 70, size: 40 }), 0, 0.64, 5.42);
  const rear = add(g, new RoundedBoxGeometry(2.0, 0.85, 0.04, 3, 0.02), dark, 0, 2.35, -5.3); rear.castShadow = false;
  const rail = M('#aab1b7', 0.35, 0.8); for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.02, 0.02, 5.6, 8), rail, s * 1.02, 3.48, -1.4).rotation.x = Math.PI / 2; for (let i = 0; i < 6; i++) { const b = add(g, new THREE.CylinderGeometry(0.018, 0.018, 2.04, 8), rail, 0, 3.48, -4.2 + i * 1.12); b.rotation.z = Math.PI / 2; for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.016, 0.016, 0.26, 6), rail, s * 1.02, 3.36, -4.2 + i * 1.12); }
  if (ours) ['#c4532d', '#2c5f86', '#d99a24', '#3c6b4a', '#8a3a3a', '#2c5f86', '#444c55'].forEach((c, i) => { const d = duffel(c); d.position.set(((i % 3) - 1) * 0.66, 3.25, -3.6 + i * 0.52); d.rotation.y = (i % 2) * 0.5; g.add(d); });
  const wheels = wz.flatMap((z) => [-1, 1].map((s) => { const w = wheel(r, 0.3); w.position.set(s * (x - 0.2), r, z); g.add(w); return w; }));
  return { root: g, roll: spinner(wheels, r), length: 10.4, height: 3.3 };
}
export function jeep({ color = '#e9ecee', ours = true } = {}) {
  const g = new THREE.Group(), W = 1.8, r = 0.38, wz = [1.42, -1.33], x = W / 2;
  add(g, profile([[-2.12, 0.48], [-2.2, 0.7], [-2.18, 1.12], [0.95, 1.13], [1.95, 1.06], [2.17, 1.02, 2.2, 0.85], [2.18, 0.48]], wz.map((z) => ({ z, y: r, r: 0.5 })), W, 0.09), paint(color));
  add(g, profile([[-2.1, 1.08], [-2.02, 1.82], [-1.98, 1.93, -1.85, 1.93], [0.28, 1.93], [0.42, 1.92, 0.5, 1.84], [1.08, 1.1]], [], W - 0.14, 0.07), paint(color));
  const dark = glass(), black = M('#15191d', 0.55); add(g, new THREE.BoxGeometry(1.5, 0.25, 3.9), black, 0, 0.5, 0);
  for (const s of [-1, 1]) {
    const shape = new THREE.Shape([[-1.93, 1.17], [-1.88, 1.8], [0.3, 1.8], [0.86, 1.17]].map((p) => new THREE.Vector2(...p))), w = add(g, new THREE.ShapeGeometry(shape), dark.clone(), s * (x - 0.066), 0, 0); w.rotation.y = -Math.PI / 2; w.material.side = THREE.DoubleSide; w.castShadow = false;
    for (const z of [-1.12, -0.32]) add(g, new THREE.BoxGeometry(0.02, 0.66, 0.08), paint(color), s * (x - 0.062), 1.49, z);
    for (const z of [-1.12, -0.28, 0.78]) add(g, new THREE.BoxGeometry(0.006, 0.55, 0.012), black, s * (x + 0.001), 0.82, z); for (const z of [-0.95, -0.12]) add(g, new RoundedBoxGeometry(0.03, 0.035, 0.17, 2, 0.012), black, s * (x + 0.01), 1.0, z);
    add(g, new RoundedBoxGeometry(0.05, 0.1, 3.0, 2, 0.02), black, s * (x + 0.03), 0.43, 0.02); add(g, new RoundedBoxGeometry(0.16, 0.15, 0.1, 3, 0.04), black, s * (x + 0.09), 1.24, 0.72);
    add(g, new RoundedBoxGeometry(0.34, 0.2, 0.08, 4, 0.035), new THREE.MeshStandardMaterial({ color: '#f1f6f9', roughness: 0.08, emissive: '#fff6dc', emissiveIntensity: 0.5 }), s * 0.66, 0.9, 2.19); add(g, new RoundedBoxGeometry(0.14, 0.4, 0.05, 3, 0.02), M('#a3211b', 0.3), s * 0.78, 1.05, -2.25);
    if (ours) { const n = add(g, new THREE.PlaneGeometry(1.15, 0.17), sign('Infinite Exped', { bg: null, fg: '#10243a', w: 768, h: 114, size: 96 }), s * (x + 0.004), 0.75, 0.1); n.rotation.y = (s * Math.PI) / 2; n.castShadow = false; }
  }
  const ws = add(g, new THREE.PlaneGeometry(1.5, 0.86), dark, 0, 1.475, 0.86); ws.rotation.set(-0.665, 0, 0); ws.rotation.x = -(Math.PI / 2 - Math.atan2(0.74, 0.58)); ws.castShadow = false;
  if (ours) { const c = add(g, new THREE.PlaneGeometry(0.4, 0.2), reserved(), -0.45, 1.27, 1.035); c.rotation.x = ws.rotation.x; c.castShadow = false; }
  add(g, new THREE.PlaneGeometry(1.4, 0.55), dark, 0, 1.5, -2.105).rotation.y = Math.PI;
  add(g, new RoundedBoxGeometry(0.92, 0.2, 0.06, 3, 0.02), black, 0, 0.9, 2.2); add(g, new RoundedBoxGeometry(1.78, 0.24, 0.2, 4, 0.08), black, 0, 0.58, 2.2); add(g, new RoundedBoxGeometry(1.78, 0.22, 0.16, 4, 0.07), black, 0, 0.58, -2.24); add(g, new THREE.PlaneGeometry(0.42, 0.12), sign('बा ३ च ८१२', { bg: '#1c4fa0', w: 256, h: 70, size: 40 }), 0, 0.6, 2.305);
  const rack = M('#23282d', 0.5, 0.5); for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.016, 0.016, 2.0, 8), rack, s * 0.68, 2.08, -0.85).rotation.x = Math.PI / 2; for (let i = 0; i < 5; i++) add(g, new THREE.CylinderGeometry(0.013, 0.013, 1.36, 8), rack, 0, 2.05, -1.8 + i * 0.48).rotation.z = Math.PI / 2;
  if (ours) ['#c4532d', '#2c5f86', '#d99a24', '#3c6b4a'].forEach((c, i) => { const d = duffel(c); d.position.set(i % 2 ? 0.32 : -0.32, 2.05, -1.5 + (i >> 1) * 0.62); g.add(d); });
  const wheels = wz.flatMap((z) => [-1, 1].map((s) => { const w = wheel(r, 0.24); w.position.set(s * (x - 0.13), r, z); g.add(w); return w; }));
  return { root: g, roll: spinner(wheels, r), length: 4.4, height: 2 };
}
// Mahindra Scorpio: tall and upright, flat bonnet with a scoop, slatted grille, raised rear roof
export function scorpio({ color = '#eef0f1', ours = true } = {}) {
  const g = new THREE.Group(), W = 1.82, r = 0.39, wz = [1.4, -1.28], x = W / 2, body = paint(color), dark = glass(), black = M('#15181b', 0.6), clad = M('#33383c', 0.75), chrome = M('#d5dade', 0.2, 0.9), silver = M('#aeb4b9', 0.4, 0.6);
  add(g, profile([[-2.18, 0.5], [-2.23, 0.75], [-2.2, 1.2], [0.98, 1.21], [1.95, 1.17], [2.14, 1.15, 2.17, 1.02], [2.19, 0.5]], wz.map((z) => ({ z, y: r, r: 0.52 })), W, 0.07), body);
  add(g, profile([[-2.16, 1.16], [-2.1, 1.9], [-2.07, 2.0, -1.95, 2.0], [-0.95, 2.0], [-0.72, 1.94], [0.25, 1.92], [0.38, 1.91, 0.45, 1.83], [1.02, 1.18]], [], W - 0.15, 0.06), body);
  add(g, new THREE.BoxGeometry(1.5, 0.26, 3.9), black, 0, 0.52, 0);
  add(g, new RoundedBoxGeometry(0.62, 0.07, 0.5, 4, 0.03), body, 0, 1.29, 1.42); add(g, new THREE.BoxGeometry(0.52, 0.035, 0.02), black, 0, 1.3, 1.675); // bonnet scoop
  for (const s of [-1, 1]) {
    const pane = (p) => { const w = add(g, new THREE.ShapeGeometry(new THREE.Shape(p.map((q) => new THREE.Vector2(...q)))), dark.clone(), s * (x - 0.071), 0, 0); w.rotation.y = -Math.PI / 2; w.material.side = THREE.DoubleSide; w.castShadow = false; };
    pane([[-0.18, 1.25], [-0.18, 1.82], [0.33, 1.82], [0.84, 1.25]]); pane([[-1.1, 1.25], [-1.1, 1.84], [-0.27, 1.82], [-0.27, 1.25]]); pane([[-2.0, 1.27], [-1.97, 1.86], [-1.2, 1.86], [-1.2, 1.27]]);
    for (const z of [-1.15, -0.22, 0.86]) add(g, new THREE.BoxGeometry(0.006, 0.62, 0.012), black, s * (x + 0.001), 0.88, z);
    for (const z of [-0.98, -0.05]) add(g, new RoundedBoxGeometry(0.035, 0.04, 0.2, 2, 0.014), chrome, s * (x + 0.012), 1.09, z);
    add(g, new RoundedBoxGeometry(0.035, 0.17, 1.78, 3, 0.014), clad, s * (x + 0.008), 0.7, 0.06); add(g, new RoundedBoxGeometry(0.2, 0.05, 1.75, 3, 0.02), silver, s * (x + 0.04), 0.4, 0.06); // side cladding and step
    for (const z of wz) { const a = add(g, new THREE.TorusGeometry(0.53, 0.045, 8, 26, Math.PI), clad, s * (x + 0.004), r, z); a.rotation.y = Math.PI / 2; } // wheel arches
    add(g, new RoundedBoxGeometry(0.2, 0.17, 0.12, 4, 0.045), body, s * (x + 0.11), 1.32, 0.78);
    const lamp = new THREE.MeshStandardMaterial({ color: '#f1f6f9', roughness: 0.08, emissive: '#fff6dc', emissiveIntensity: 0.55 }); add(g, new RoundedBoxGeometry(0.36, 0.27, 0.08, 4, 0.04), black, s * 0.68, 0.98, 2.24); for (const k of [0, 1]) add(g, new THREE.CylinderGeometry(0.082, 0.082, 0.05, 20), lamp, s * (0.6 + k * 0.165), 0.985, 2.285).rotation.x = Math.PI / 2; add(g, new RoundedBoxGeometry(0.1, 0.12, 0.07, 3, 0.03), M('#f0912c', 0.3), s * 0.875, 0.99, 2.225);
    add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 16), lamp, s * 0.68, 0.6, 2.38).rotation.x = Math.PI / 2; add(g, new RoundedBoxGeometry(0.13, 0.72, 0.07, 3, 0.025), M('#a81f1a', 0.25), s * 0.81, 1.42, -2.215); // fog lamp, tall tail lamp
    add(g, new THREE.CylinderGeometry(0.02, 0.02, 2.2, 8), silver, s * 0.7, 2.12, -0.85).rotation.x = Math.PI / 2; for (const z of [-1.9, -0.9, 0.15]) add(g, new THREE.BoxGeometry(0.03, 0.1, 0.06), black, s * 0.7, 2.07, z);
    if (ours) { const n = add(g, new THREE.PlaneGeometry(1.0, 0.13), sign('Infinite Exped', { bg: null, fg: '#10243a', w: 768, h: 100, size: 88 }), s * (x + 0.004), 0.9, 0.32); n.rotation.y = (s * Math.PI) / 2; n.castShadow = false; }
  }
  const ws = add(g, new THREE.PlaneGeometry(1.52, 0.86), dark, 0, 1.55, 0.85); ws.rotation.x = -(Math.PI / 2 - Math.atan2(0.65, 0.57)); ws.castShadow = false; if (ours) { const c = add(g, new THREE.PlaneGeometry(0.4, 0.2), reserved(), -0.45, 1.35, 1.045); c.rotation.x = ws.rotation.x; c.castShadow = false; }
  add(g, new RoundedBoxGeometry(0.94, 0.27, 0.06, 4, 0.03), black, 0, 0.98, 2.255); add(g, new RoundedBoxGeometry(0.98, 0.035, 0.05, 3, 0.015), chrome, 0, 1.125, 2.285); for (let i = 0; i < 7; i++) add(g, new RoundedBoxGeometry(0.045, 0.22, 0.04, 2, 0.015), chrome, -0.39 + i * 0.13, 0.975, 2.295); // grille
  add(g, new RoundedBoxGeometry(1.84, 0.3, 0.26, 5, 0.09), clad, 0, 0.62, 2.25); add(g, new RoundedBoxGeometry(0.95, 0.12, 0.05, 3, 0.02), silver, 0, 0.5, 2.38); add(g, new RoundedBoxGeometry(1.84, 0.28, 0.2, 5, 0.08), clad, 0, 0.62, -2.31);
  const plate = () => sign('बा १९ च ४५२१', { bg: '#1c4fa0', w: 256, h: 70, size: 38 }); add(g, new THREE.PlaneGeometry(0.44, 0.12), plate(), 0, 0.67, 2.39); add(g, new THREE.PlaneGeometry(0.44, 0.12), plate(), 0, 0.92, -2.315).rotation.y = Math.PI;
  const rw = add(g, new THREE.PlaneGeometry(1.36, 0.52), dark, 0, 1.6, -2.225); rw.rotation.y = Math.PI; const nm = add(g, new THREE.PlaneGeometry(0.62, 0.1), sign('SCORPIO', { bg: null, fg: '#3a4046', w: 384, h: 64, size: 54 }), -0.38, 1.14, -2.31); nm.rotation.y = Math.PI; add(g, new RoundedBoxGeometry(1.5, 0.05, 0.24, 3, 0.02), body, 0, 2.05, -2.2);
  const rack = M('#23282d', 0.5, 0.5); for (let i = 0; i < 4; i++) add(g, new THREE.CylinderGeometry(0.014, 0.014, 1.4, 8), rack, 0, 2.14, -1.8 + i * 0.52).rotation.z = Math.PI / 2;
  if (ours) ['#c4532d', '#2c5f86', '#d99a24', '#3c6b4a'].forEach((c, i) => { const d = duffel(c); d.position.set(i % 2 ? 0.32 : -0.32, 2.14, -1.55 + (i >> 1) * 0.62); g.add(d); });
  const wheels = wz.flatMap((z) => [-1, 1].map((s) => { const w = wheel(r, 0.25); w.position.set(s * (x - 0.12), r, z); g.add(w); return w; }));
  return { root: g, roll: spinner(wheels, r), length: 4.46, height: 2 };
}
// Smooth body through a list of cross-sections: [z, y, halfWidth, halfHeight]
export function loft(rows, seg = 28, k = 2.2) {
  const pos = [], idx = [], uv = []; rows.forEach(([z, y, w, h], i) => { for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pos.push(Math.sign(c) * Math.abs(c) ** (2 / k) * w, y + Math.sign(s) * Math.abs(s) ** (2 / k) * h, z); uv.push(j / seg, i / (rows.length - 1)); if (i && j < seg) { const n = i * (seg + 1) + j; idx.push(n - seg - 1, n, n - seg, n - seg, n, n + 1); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function wing(root, tip, half, sweep, rise, t = 0.14) { // One wing, along +x
  const pos = [], idx = [], S = 14; for (let i = 0; i <= 8; i++) { const f = i / 8, c = root + (tip - root) * f; for (let j = 0; j <= S; j++) { const a = (j / S) * Math.PI * 2, u = (Math.cos(a) + 1) / 2, th = Math.sin(a) * t * c * 0.5 * Math.sqrt(Math.max(0, u)) * (1 - 0.35 * u); pos.push(half * f, rise * f + th, -sweep * f + (u - 0.6) * c); if (i && j < S) { const n = i * (S + 1) + j; idx.push(n - S - 1, n - S, n, n, n - S, n + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const both = (m) => { m.side = THREE.DoubleSide; return m; };
export function twinOtter() {
  const g = new THREE.Group(), white = both(paint('#f4f6f7')), gold = both(paint('#f5a81c')), navy = both(paint('#10243a')), dark = both(glass());
  add(g, loft([[7.2, 1.55, 0.02, 0.02], [7.0, 1.57, 0.26, 0.24], [6.4, 1.62, 0.5, 0.46], [5.6, 1.72, 0.68, 0.66], [4.9, 1.88, 0.78, 0.86], [4.2, 1.95, 0.82, 0.93], [-1.4, 1.95, 0.82, 0.93], [-3.6, 2.12, 0.62, 0.72], [-6.2, 2.42, 0.32, 0.4], [-8.2, 2.62, 0.1, 0.2]], 32, 3), white);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) add(g, new RoundedBoxGeometry(0.04, 0.38, 0.42, 3, 0.018), dark, s * 0.825, 2.2, 3.35 - i * 0.78); const st = add(g, new THREE.PlaneGeometry(7.6, 0.16), gold, s * 0.838, 1.72, 0.7); st.rotation.y = (s * Math.PI) / 2; const st2 = add(g, new THREE.PlaneGeometry(7.6, 0.07), navy, s * 0.838, 1.58, 0.7); st2.rotation.y = (s * Math.PI) / 2;
    const nm = add(g, new THREE.PlaneGeometry(2.2, 0.26), sign('Mountain flight', { bg: null, fg: '#10243a', w: 1024, h: 120, size: 96 }), s * 0.842, 1.4, 2.2); nm.rotation.y = (s * Math.PI) / 2;
    const w = add(g, wing(1.98, 1.98, 9.9, 0, 0.3, 0.15), white, 0, 2.98, 1.1); if (s < 0) w.scale.x = -1; const tip = add(g, wing(1.98, 1.98, 1.3, 0, 0.04, 0.155), gold, s * 8.62, 3.24, 1.1); if (s < 0) tip.scale.x = -1;
    const strut = add(g, new THREE.CylinderGeometry(0.05, 0.05, 3.2, 10), white, s * 1.95, 2.08, 1.35); strut.scale.z = 2.4; strut.rotation.z = s * -1.02;
    add(g, loft([[3.5, 3.0, 0.14, 0.14], [3.3, 2.98, 0.3, 0.3], [2.2, 2.94, 0.36, 0.4], [0.4, 3.0, 0.26, 0.3], [-0.6, 3.06, 0.05, 0.1]], 20), white, s * 2.85, 0, 0); add(g, new THREE.ConeGeometry(0.15, 0.4, 18), M('#c4c9cd', 0.25, 0.9), s * 2.85, 3.0, 3.68).rotation.x = Math.PI / 2;
    const tp = add(g, wing(1.35, 0.95, 3.1, 0.12, 0, 0.1), white, 0, 3.0, -7.5); if (s < 0) tp.scale.x = -1;
    const leg = add(g, new THREE.CylinderGeometry(0.07, 0.07, 1.1, 8), white, s * 1.25, 1.0, 0.75); leg.rotation.z = s * 0.9; const wh = wheel(0.4, 0.24); wh.position.set(s * 1.72, 0.4, 0.75); g.add(wh);
  }
  const fin = add(g, wing(2.5, 1.2, 2.9, 0.9, 0, 0.09), gold, 0, 2.6, -7.2); fin.rotation.z = Math.PI / 2; const nose = wheel(0.3, 0.2); nose.position.set(0, 0.3, 5.5); g.add(nose); add(g, new THREE.CylinderGeometry(0.05, 0.05, 1, 8), white, 0, 0.8, 5.5);
  add(g, loft([[5.7, 2.2, 0.42, 0.1], [5.25, 2.33, 0.62, 0.3], [4.7, 2.46, 0.72, 0.4], [4.4, 2.5, 0.74, 0.39]], 24, 3), dark);
  const props = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 2.85, 3.0, 3.72); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.17, 1.25, 0.03), M('#22262a')); b.position.y = 0.66; const h = new THREE.Group(); h.rotation.z = (i * Math.PI * 2) / 3; h.add(b); p.add(h); } const disc = new THREE.Mesh(new THREE.CircleGeometry(1.3, 40), new THREE.MeshBasicMaterial({ color: '#4a5158', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); p.add(disc); p.userData.disc = disc; g.add(p); return p; });
  return { root: g, spin(dt, on = 1) { props.forEach((p) => { p.rotation.z += dt * 47 * on; p.userData.disc.material.opacity = 0.2 * on; }); }, length: 15.7, height: 5.9 };
}
export function airliner() {
  const g = new THREE.Group(), white = both(paint('#f5f7f8')), gold = both(paint('#f5a81c')), navy = both(paint('#10243a')), dark = both(glass());
  add(g, loft([[18.9, 3.4, 0.03, 0.03], [18.5, 3.42, 0.6, 0.55], [17.4, 3.55, 1.25, 1.2], [15.6, 3.8, 1.8, 1.85], [13.5, 3.95, 1.97, 2.05], [-7, 3.95, 1.97, 2.05], [-12, 4.35, 1.4, 1.55], [-16.5, 4.95, 0.55, 0.75], [-18.6, 5.2, 0.12, 0.2]], 36, 2), white); add(g, loft([[17.75, 4.28, 0.7, 0.12], [17.2, 4.5, 1.02, 0.32], [16.6, 4.72, 1.15, 0.36]], 20), dark);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 38; i++) add(g, new THREE.PlaneGeometry(0.24, 0.34), dark, s * 1.965, 4.35, 12.8 - i * 0.52).rotation.y = (s * Math.PI) / 2;
    const w = add(g, wing(6.4, 1.6, 17, 8.2, 1.5, 0.12), white, s * 0.6, 3.0, 2.6); if (s < 0) w.scale.x = -1; const t = add(g, wing(3.3, 1.3, 6.2, 2.9, 0.6, 0.1), white, 0, 5.2, -15.6); if (s < 0) t.scale.x = -1;
    add(g, loft([[5.4, 1.9, 0.98, 0.98], [5.1, 1.9, 1.12, 1.12], [3.2, 1.9, 1.12, 1.12], [1.2, 2.0, 0.6, 0.6]], 26), navy, s * 5.6, 0, 1.1); add(g, new THREE.CircleGeometry(0.95, 26), M('#22272c', 0.4, 0.7), s * 5.6, 1.9, 6.42);
    for (const z of [-0.4]) { const wh = wheel(0.58, 0.4); wh.position.set(s * 2.9, 0.58, z); g.add(wh); add(g, new THREE.CylinderGeometry(0.12, 0.12, 2, 8), white, s * 2.9, 1.6, z); }
  }
  const fin = add(g, wing(5.6, 2, 6.2, 4.4, 0, 0.09), gold, 0, 5.4, -14); fin.rotation.z = Math.PI / 2; const n = wheel(0.42, 0.4); n.position.set(0, 0.42, 14.2); g.add(n); add(g, new THREE.CylinderGeometry(0.09, 0.09, 1.7, 8), white, 0, 1.3, 14.2);
  return { root: g, spin() {}, length: 38, height: 12 };
}
export function raft() {
  const g = new THREE.Group(), blue = both(M('#1d5f9a', 0.45)), gold = M('#f5a81c', 0.45), c = [];
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, s = Math.sin(a), k = Math.cos(a); c.push(new THREE.Vector3(Math.sign(k) * Math.abs(k) ** 0.55 * 0.92, 0.28 + 0.34 * Math.max(0, Math.abs(s) - 0.78) / 0.22, Math.sign(s) * Math.abs(s) ** 0.75 * 2.05)); }
  add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c, true), 90, 0.25, 16, true), blue); const line = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c.map((p) => new THREE.Vector3(p.x * 1.27, p.y + 0.02, p.z * 1.115)), true), 90, 0.03, 6, true); add(g, line, gold);
  for (const z of [-0.85, 0.05, 0.95]) add(g, new THREE.CapsuleGeometry(0.18, 1.3, 6, 16), gold, 0, 0.34, z).rotation.z = Math.PI / 2; add(g, new THREE.BoxGeometry(1.5, 0.08, 3.4), M('#39424b'), 0, 0.12, 0); return g;
}
export function kayak(color = '#d9481f') { const g = new THREE.Group(); add(g, loft([[2.1, 0.32, 0.01, 0.01], [1.8, 0.26, 0.12, 0.09], [1.1, 0.19, 0.27, 0.16], [0, 0.17, 0.34, 0.18], [-1.1, 0.19, 0.27, 0.16], [-1.8, 0.26, 0.12, 0.09], [-2.1, 0.32, 0.01, 0.01]], 24), both(M(color, 0.4))); const rim = add(g, new THREE.TorusGeometry(0.3, 0.03, 8, 30), M('#15191d'), 0, 0.35, 0); rim.rotation.x = Math.PI / 2; rim.scale.y = 1.55; return g; }
export function paddle(len = 2.1, double = true) { const g = new THREE.Group(); add(g, new THREE.CylinderGeometry(0.016, 0.016, len, 8), M('#20262c')).rotation.z = Math.PI / 2; for (const s of double ? [-1, 1] : [1]) { const b = add(g, new THREE.SphereGeometry(0.1, 16, 10), M('#f5a81c', 0.5), (s * len) / 2 + s * 0.12, 0, 0); b.scale.set(2.1, 1, 0.16); } return g; }
export function bike() {
  const g = new THREE.Group(), f = M('#c4392b', 0.35, 0.3), k = M('#17191c'), tube = (a, b, r = 0.02, m = f) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), t = add(g, new THREE.CylinderGeometry(r, r, A.distanceTo(B), 10), m); t.position.copy(A).add(B).multiplyScalar(0.5); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); };
  const wheels = [0.56, -0.54].map((z) => { const w = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.028, 10, 40), k); t.rotation.y = Math.PI / 2; t.castShadow = true; w.add(t); for (let i = 0; i < 14; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.64, 4), M('#b9bfc4', 0.3, 0.8)); s.rotation.x = (i / 14) * Math.PI; w.add(s); } w.position.set(0, 0.35, z); g.add(w); return w; });
  tube([0, 0.32, -0.06], [0, 0.82, -0.2]); tube([0, 0.32, -0.06], [0, 0.78, 0.36], 0.026); tube([0, 0.77, -0.18], [0, 0.86, 0.34]); for (const s of [-1, 1]) { tube([s * 0.05, 0.35, -0.54], [0, 0.32, -0.06], 0.012); tube([s * 0.05, 0.35, -0.54], [0, 0.76, -0.18], 0.011); tube([s * 0.06, 0.35, 0.56], [s * 0.05, 0.74, 0.39], 0.02, k); } tube([0, 0.7, 0.4], [0, 1.0, 0.31], 0.022, k); tube([-0.34, 1.02, 0.32], [0.34, 1.02, 0.32], 0.014, k); add(g, new RoundedBoxGeometry(0.14, 0.05, 0.27, 3, 0.02), k, 0, 0.92, -0.23); tube([0, 0.8, -0.2], [0, 0.92, -0.22], 0.014, k);
  return { root: g, roll: (d) => wheels.forEach((w) => { w.rotation.x += d / 0.35; }) };
}
export function motorbike() {
  const g = new THREE.Group(), body = paint('#4d5a4a'), k = M('#17191c', 0.8), steel = M('#8d949a', 0.3, 0.85), tube = (a, b, r, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), t = add(g, new THREE.CylinderGeometry(r, r, A.distanceTo(B), 12), m); t.position.copy(A).add(B).multiplyScalar(0.5); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); };
  const wheels = [0.74, -0.7].map((z) => { const w = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.065, 14, 44), k); t.rotation.y = Math.PI / 2; t.castShadow = true; w.add(t); for (let i = 0; i < 12; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.52, 4), steel); s.rotation.x = (i / 12) * Math.PI; w.add(s); } const h = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 16), steel); h.rotation.z = Math.PI / 2; w.add(h); w.position.set(0, 0.355, z); g.add(w); return w; });
  for (const s of [-1, 1]) { tube([s * 0.09, 0.355, 0.74], [s * 0.08, 0.98, 0.47], 0.026, steel); tube([s * 0.08, 0.36, -0.7], [s * 0.06, 0.42, -0.1], 0.024, k); tube([s * 0.1, 0.4, -0.62], [s * 0.1, 0.78, -0.42], 0.028, steel); add(g, new RoundedBoxGeometry(0.2, 0.32, 0.4, 3, 0.05), M('#3b4038', 0.6, 0.3), s * 0.29, 0.68, -0.66); }
  add(g, new RoundedBoxGeometry(0.3, 0.32, 0.36, 4, 0.06), steel, 0, 0.5, 0.08); add(g, new THREE.CylinderGeometry(0.1, 0.11, 0.24, 18), M('#5e656b', 0.4, 0.7), 0, 0.72, 0.13); const tank = add(g, new THREE.SphereGeometry(0.2, 28, 18), body, 0, 0.93, 0.18); tank.scale.set(0.85, 0.75, 1.45); add(g, new RoundedBoxGeometry(0.27, 0.1, 0.68, 4, 0.045), k, 0, 0.87, -0.32);
  add(g, new RoundedBoxGeometry(0.17, 0.04, 0.46, 3, 0.018), body, 0, 0.77, 0.76); add(g, new RoundedBoxGeometry(0.16, 0.04, 0.36, 3, 0.018), k, 0, 0.76, -0.82); const lamp = add(g, new THREE.SphereGeometry(0.095, 22, 14), M('#fff6dc', 0.15, 0.1), 0, 0.98, 0.6); lamp.scale.z = 0.6; add(g, new THREE.BoxGeometry(0.28, 0.24, 0.012), new THREE.MeshPhysicalMaterial({ color: '#cfe0ea', transparent: true, opacity: 0.35, roughness: 0.05 }), 0, 1.2, 0.56).rotation.x = -0.35;
  tube([-0.38, 1.13, 0.4], [0.38, 1.13, 0.4], 0.016, k); tube([0.17, 0.42, 0], [0.2, 0.46, -0.78], 0.045, steel); return { root: g, roll: (d) => wheels.forEach((w) => { w.rotation.x += d / 0.355; }) };
}
export function cabin() { // Cable car cabin with a stretch of cable
  const g = new THREE.Group(), red = paint('#b3322b'), k = M('#2a3036', 0.4, 0.6), pane = new THREE.MeshPhysicalMaterial({ color: '#bcd4e0', transparent: true, opacity: 0.22, roughness: 0.04, depthWrite: false }); add(g, new RoundedBoxGeometry(1.9, 0.75, 2.2, 5, 0.16), red, 0, -2.75, 0); add(g, new RoundedBoxGeometry(1.95, 0.22, 2.25, 5, 0.1), red, 0, -1.02, 0); add(g, new THREE.BoxGeometry(1.8, 1.35, 2.1), pane, 0, -1.75, 0).castShadow = false; for (const x of [-0.9, 0.9]) for (const z of [-1.05, 1.05]) add(g, new THREE.CylinderGeometry(0.035, 0.035, 1.4, 10), k, x, -1.75, z);
  add(g, new THREE.BoxGeometry(0.09, 0.95, 0.12), k, 0, -0.46, 0); const line = new THREE.Group(); add(line, new RoundedBoxGeometry(0.2, 0.16, 0.7, 3, 0.05), k, 0, 0.02, 0); const c = add(line, new THREE.CylinderGeometry(0.03, 0.03, 900, 8), k); c.rotation.x = Math.PI / 2; return { car: g, line };
}
export function canopy(color = '#f5a81c') { // Paraglider wing and lines
  const g = new THREE.Group(), pos = [], col = [], idx = [], N = 36, K = 10, a = new THREE.Color(color), b = new THREE.Color('#f6f8f9'), c = new THREE.Color('#1f5f8a');
  for (let i = 0; i <= N; i++) { const t = (i / N) * 2 - 1, ang = t * 1.02, ch = 2.7 * Math.sqrt(1 - (t * 0.93) ** 2), x = Math.sin(ang) * 6, y = Math.cos(ang) * 6 + 1.4; for (let j = 0; j <= K; j++) { const s = (j / K) * Math.PI * 2, u = (Math.cos(s) + 1) / 2, th = Math.sin(s) * 0.17 * Math.sqrt(u) * (i % 2 ? 1.12 : 1); pos.push(x + Math.sin(ang) * th, y + Math.cos(ang) * th, (u - 0.6) * ch); const q = Math.abs(t) < 0.34 ? a : Math.abs(t) < 0.7 ? b : c; col.push(q.r, q.g, q.b); if (i && j < K) { const n = i * (K + 1) + j; idx.push(n - K - 1, n - K, n, n, n - K, n + 1); } } }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); m.setIndex(idx); m.computeVertexNormals(); add(g, m, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }));
  const l = []; for (let i = 2; i <= N - 2; i += 2) { const an = ((i / N) * 2 - 1) * 1.02; for (const z of [0.7, -0.5]) l.push(Math.sin(an) * 6, Math.cos(an) * 6 + 1.35, z, Math.sign(an || 1) * 0.24, 1.35, 0); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(l, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#39424b', transparent: true, opacity: 0.55 }))); return g;
}
