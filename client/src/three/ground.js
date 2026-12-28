// The ground you see: far mountains, the area around the camera, and a fine strip along the path.
import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { breathe, clamp, lerp, seeded, smooth } from './geo.js';
import { NOISE, bakeNoise, lit, noiseMap } from './noise.js';

const noise = new SimplexNoise({ random: seeded(77) });
export const fbm = (x, z) => noise.noise(x, z) * 0.55 + noise.noise(x * 2.1 + 9, z * 2.1) * 0.28 + noise.noise(x * 4.3, z * 4.3 + 5) * 0.17;

const loader = new THREE.TextureLoader(), texes = {}, waiting = new Set();
// Resolves once every picture asked for so far has arrived (or failed), at most 5 seconds
export const picturesReady = () => Promise.race([Promise.all(waiting), new Promise((r) => { setTimeout(r, 5000); })]);
export const tex = (name, srgb = true, dir = 'tex') => (texes[dir + name] ??= (() => { let done; const job = new Promise((r) => { done = () => { waiting.delete(job); r(); }; }); waiting.add(job); const t = loader.load(`/world/${dir}/${name}.webp`, done, undefined, done); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; })());

// Satellite colour far away; grass, soil, rock and snow photo textures close up.
export function groundMaterial(R, { near = false, origin = { x: 0, y: 0, z: 0 }, snow = 5200, path = 'brown_mud_rocks_01', dry = 0 } = {}) {
  bakeNoise(); const m = new THREE.MeshLambertMaterial();
  const u = { noiseT: noiseMap, sat: { value: R.map }, nrm: { value: R.normals }, size: { value: R.size }, org: { value: new THREE.Vector3(origin.x, origin.y, origin.z) }, snowAt: { value: snow }, dry: { value: dry }, dusk: { value: 0 },
    ...(near && { grass: { value: tex('sparse_grass') }, rock: { value: tex('rock_face_03') }, snowT: { value: tex('snow_02') }, soil: { value: tex(path) }, rockN: { value: tex('rock_face_03-n', false) }, soilN: { value: tex('rocks_ground_02-n', false) } }) };
  m.userData.u = u; m.customProgramCacheKey = () => (near ? 'near' : 'far');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); lit(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${near ? 'attribute float trail; varying float vTrail;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvW = position; ${near ? 'vTrail = trail;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; ${near ? 'varying float vTrail; uniform sampler2D grass, rock, snowT, soil, rockN, soilN;' : ''}
      uniform sampler2D sat, nrm; uniform float size, snowAt, dry; uniform vec3 org; vec3 gN; vec3 gBump = vec3(0.);
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      ${NOISE}`)
      .replace('#include <color_fragment>', `
      vec3 w = vW + org; vec2 uvS = w.xz/size + .5;
      gN = normalize(texture2D(nrm, uvS).xyz*2.-1.);
      vec3 base = texture2D(sat, uvS).rgb;
      base = mix(vec3(dot(base, vec3(.3,.55,.15))), base, .8);
      float n = fb(w.xz*.012), n2 = fb(w.xz*.0021), up = ${near ? 'normalize(cross(dFdx(vW), dFdy(vW))).y; up = mix(gN.y, abs(up), .5)' : 'gN.y'};
      // Steep faces shed snow and show rock
      float bare = smoothstep(.80, .56, up + (n-.5)*.34 + (n2-.5)*.16);
      vec3 stone = mix(vec3(.10,.095,.09), vec3(.27,.245,.22), fb(vec2(w.x+w.z, w.y*2.6)*.014)) * (.75+.5*n);
      float high = smoothstep(snowAt-500., snowAt+250., w.y + (n2-.5)*900.);
      float white = high * (1.-bare*.93);
      base = mix(base, vec3(.42,.40,.36), smoothstep(.62,.95,base.g)*(1.-high)*.85);
      base *= .82 + .4*n;
      // Tree cover: dark crowns with lighter gaps
      float wood = smoothstep(4100., 3300., w.y)*(1.-dry)*smoothstep(.03,.0,base.r-base.g); vec2 tw = mat2(.8,.6,-.6,.8)*w.xz; float fade = smoothstep(2400., 350., length(vViewPosition)); float crowns = mix(.5, vn(tw*.085)*.55 + vn(tw*.19+4.)*.45, fade); float open = smoothstep(.42,.62, fb(w.xz*.0042+9.));
      base = mix(base, base*mix(vec3(.45,.5,.42), vec3(1.35,1.32,1.15), smoothstep(.25,.75,crowns)), wood*mix(1.,.35,open)); base = mix(base, base*vec3(1.45,1.3,1.05), wood*open*.7);
      base = mix(base, stone, bare*mix(.55,.96,high)); base *= 1. + (fb(tw*.07 + w.y*.05)-.5)*1.1*fade*(.35+.65*bare);
      base = mix(base, vec3(.80,.85,.92)*(.86+.2*n), white);
      ${near ? `
      float far = smoothstep(40., 260., length(vViewPosition));
      if (far < 1.) {
        vec2 p = w.xz;
        vec3 gr = texture2D(grass, p*.42).rgb*.6 + texture2D(grass, p*.071).rgb*.4;
        vec3 rk = texture2D(rock, vec2(p.x+p.y*.5, w.y)*.16).rgb; vec3 rk2 = texture2D(rock, p*.21).rgb; rk = mix(rk, rk2, smoothstep(.5,.8,up));
        vec3 sw = mix(vec3(.9), min(texture2D(snowT, p*.35).rgb*1.25, vec3(1.)), .5), so = texture2D(soil, p*.45).rgb;
        float lush = smoothstep(4300., 2200., w.y)*(1.-dry); float g = smoothstep(.36-lush*.3,.62-lush*.22, fb(p*.31)+ (up-.8)*.7 - dry*.35); gr = mix(gr, gr*vec3(.72,1.0,.55)*1.1, lush*.8);
        vec3 tone = clamp(base/.16, .45, 1.9);
        vec3 near1 = mix(so*vec3(1.02,.98,.93), gr*mix(vec3(1.05,1.05,.92), tone, .55), g);
        near1 = mix(near1, rk*vec3(.95,.93,.92), smoothstep(.78,.6, up + (vn(p*.6)-.5)*.2));
        float patchy = smoothstep(.42,.6, fb(p*.13) + (high-.5)*1.5);
        float snowy = clamp(patchy*step(.02,high)*smoothstep(.45,.66,up),0.,1.);
        vec3 worn = mix(so*1.12, sw*vec3(.86,.9,.96), snowy);
        near1 = mix(near1, sw*vec3(.93,.965,1.03), snowy);
        near1 = mix(near1, worn, vTrail*.9);
        near1 *= .86+.28*fb(p*.045);
        vec3 bn = texture2D(soilN, p*.45).xyz*2.-1.; bn = mix(bn, texture2D(rockN, p*.21).xyz*2.-1., smoothstep(.8,.6,up));
        gBump = vec3(bn.x, 0., -bn.y) * (1.-far) * mix(.75,.22,snowy);
        base = mix(near1, base, far);
      }` : ''}
      diffuseColor.rgb = mix(vec3(dot(base, vec3(.32,.5,.18))), base, .7) * 1.12;`)
      .replace('#include <normal_fragment_maps>', near ? `normal = normalize(normal + (viewMatrix*vec4(gBump,0.)).xyz);` : `
        vec3 rough = vec3(fb(w.xz*.02)-fb(w.xz*.02+vec2(.35,0.)), 0., fb(w.xz*.02)-fb(w.xz*.02+vec2(0.,.35)));
        normal = normalize((viewMatrix*vec4(normalize(gN + rough*mix(1.5,.4,up)),0.)).xyz);`);
  };
  return m;
}

// Split a grid into tiles, so tiles out of view cost nothing
function tiles(pos, extra, N, T, mat) {
  const group = new THREE.Group(), step = Math.ceil(N / T);
  for (let tj = 0; tj < N; tj += step) for (let ti = 0; ti < N; ti += step) {
    const w = Math.min(step, N - ti), h = Math.min(step, N - tj), idx = new Uint32Array(w * h * 6), box = new THREE.Box3(), v = new THREE.Vector3(); let q = 0;
    for (let j = tj; j <= tj + h; j++) for (let i = ti; i <= ti + w; i++) { const n = j * (N + 1) + i; box.expandByPoint(v.fromBufferAttribute(pos, n)); if (i < ti + w && j < tj + h) { const c = n + N + 1; idx[q++] = n; idx[q++] = c; idx[q++] = n + 1; idx[q++] = n + 1; idx[q++] = c; idx[q++] = c + 1; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); for (const k in extra) g.setAttribute(k, extra[k]); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingBox = box; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 270;
    group.add(new THREE.Mesh(g, mat));
  }
  return group;
}
export async function farMesh(R, detail, origin, opts) {
  const key = `far${detail}`;
  if (!R.meshes[key]) {
    const N = detail, S = R.size * 0.996, pos = new Float32Array((N + 1) ** 2 * 3), nor = new Int8Array((N + 1) ** 2 * 3);
    for (let j = 0, k = 0; j <= N; j++) { await breathe(); for (let i = 0; i <= N; i++, k += 3) { const x = (i / N - 0.5) * S, z = (j / N - 0.5) * S; pos[k] = x; pos[k + 1] = R.height(x, z); pos[k + 2] = z; nor[k + 1] = 127; } }
    const made = tiles(new THREE.BufferAttribute(pos, 3), { normal: new THREE.BufferAttribute(nor, 3, true) }, N, 8, null); R.meshes[key] ??= { list: made.children.map((m) => m.geometry), dispose() { this.list.forEach((x) => x.dispose()); } };
  }
  const mat = groundMaterial(R, { ...opts, origin: { x: 0, y: 0, z: 0 } }), group = new THREE.Group(); group.material = mat;
  for (const g of R.meshes[key].list) { const m = new THREE.Mesh(g, mat); m.userData.shared = true; group.add(m); }
  group.position.set(-origin.x, -origin.y, -origin.z); return group;
}
// Push the coarse mountains down where the detailed ground takes over
export function sink(mesh, x, z, r) {
  const old = mesh.material.onBeforeCompile, key = mesh.material.customProgramCacheKey();
  mesh.material.onBeforeCompile = (s) => { old(s); s.uniforms.hole = { value: new THREE.Vector3(x, z, r) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 hole;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float d = distance(position.xz, hole.xy); transformed.y -= 260. * smoothstep(hole.z, hole.z*.72, d); }'); };
  mesh.material.customProgramCacheKey = () => `${key}-hole`;
}

/* A spot is a small detailed piece of the region, centred on 0,0,0.
   path: points in region metres (optional). kind: trail | road | dirt | river | none. pads: flat areas [{x,z,r,y?}] in spot metres. */
export async function makeSpot(R, centre, { path = null, kind = 'trail', pads = [], alt = 0, low = false, rough = 1, grade = null, wide = 0, ...look } = {}) {
  const oy = R.height(centre.x, centre.z), lift = alt && Math.abs(alt - oy) < 420 ? alt - oy : 0;
  const origin = { x: centre.x, y: oy, z: centre.z };
  const WIDE = wide || { trail: 0.55, road: 3.7, dirt: 2.7, river: 15, runway: 42, none: 0 }[kind], BLEND = { trail: 3.2, road: 13, dirt: 9, river: 22, runway: 70, none: 1 }[kind];
  const raw = (x, z) => {
    const d = Math.hypot(x, z), base = R.height(x + origin.x, z + origin.z) - oy + (lift ? lift * Math.exp(-(d * d) / 90000) - lift : 0);
    return base + (fbm((x + origin.x) * 0.021, (z + origin.z) * 0.021) * 3.4 + fbm(x * 0.13, z * 0.13) * 0.75) * rough;
  };
  const lineY = [], line = path?.map((p) => ({ x: p.x - origin.x, z: p.z - origin.z }));
  if (line) {
    const ys = line.map((p) => raw(p.x, p.z)), gap = Math.hypot(line[1].x - line[0].x, line[1].z - line[0].z), w = Math.max(2, Math.round({ trail: 7, road: 60, dirt: 40, river: 120, runway: 60, none: 5 }[kind] / gap));
    for (let i = 0; i < ys.length; i++) { let s = 0, n = 0; for (let k = -w; k <= w; k++) { const f = 1 - Math.abs(k) / (w + 1); s += ys[clamp(i + k, 0, ys.length - 1)] * f; n += f; } lineY.push(s / n); }
    if (grade !== null) { const m = lineY.length >> 1, y0 = lineY[m]; for (let i = 0; i < lineY.length; i++) lineY[i] = y0 + (i - m) * gap * grade; } // runways are one even slope
    if (kind === 'river') for (let i = 1; i < lineY.length; i++) lineY[i] = Math.min(lineY[i], lineY[i - 1] - 0.002 * gap);
  }
  pads.forEach((p) => { p.y ??= raw(p.x, p.z); });
  const box = line && new THREE.Box2().setFromPoints(line.map((p) => new THREE.Vector2(p.x, p.z))).expandByScalar(WIDE + BLEND + 4);
  const nearest = (x, z) => {
    if (!line || x < box.min.x || x > box.max.x || z < box.min.y || z > box.max.y) return null;
    let d = Infinity, k = 0; for (let i = 0; i < line.length; i++) { const e = (line[i].x - x) ** 2 + (line[i].z - z) ** 2; if (e < d) { d = e; k = i; } }
    let best = { d: Math.sqrt(d), y: lineY[k] };
    for (const [a, b] of [[k - 1, k], [k, k + 1]]) if (line[a] && line[b]) {
      const A = line[a], B = line[b], vx = B.x - A.x, vz = B.z - A.z, t = clamp(((x - A.x) * vx + (z - A.z) * vz) / (vx * vx + vz * vz || 1)), e = Math.hypot(A.x + vx * t - x, A.z + vz * t - z);
      if (e <= best.d + 1e-4) best = { d: e, y: lerp(lineY[a], lineY[b], t) };
    }
    return best;
  };
  const height = (x, z, info) => {
    let y = raw(x, z);
    for (const p of pads) y = lerp(p.y, y, smooth(p.r, p.r * 1.7 + 8, Math.hypot(x - p.x, z - p.z)));
    const n = nearest(x, z);
    if (n) {
      if (kind === 'river') y = lerp(n.y - 2.2, Math.max(y, n.y + 0.4), smooth(WIDE - 5, WIDE + 9, n.d + fbm(x * 0.05, z * 0.05) * 5));
      else y = lerp(n.y, y, smooth(WIDE, WIDE + BLEND, n.d));
      if (info) info.d = n.d;
    } else if (info) info.d = 1e3;
    return y;
  };
  const mat = groundMaterial(R, { near: true, origin, path: kind === 'river' ? 'rocks_ground_02' : 'brown_mud_rocks_01', ...look });
  const group = new THREE.Group(), info = { d: 1e3 };
  const finish = (pos, trail, idx) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('trail', new THREE.BufferAttribute(trail, 1)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; group.add(m); return g;
  };
  const worn = (d) => (kind === 'trail' ? 1 - smooth(0.35, 1.0, d + fbm(d * 3, d) * 0.1) : kind === 'dirt' ? 1 - smooth(2.4, 3.3, d) : kind === 'river' ? 1 - smooth(14, 24, d) : kind === 'road' ? 1 - smooth(3.6, 5, d) : 0);
  // Area around the camera: fine in the middle, wider steps further out
  const long = line ? line.length * Math.hypot(line[1].x - line[0].x, line[1].z - line[0].z) : 0;
  const span = Math.max(2600, long * 1.6), N = low ? 150 : 200, k = kind === 'trail' || !line ? 0.045 : 0.2, half = N / 2, strip = { trail: 11, road: 46, dirt: 40, river: 60, runway: 110, none: 0 }[kind];
  {
    const pos = new Float32Array((N + 1) ** 2 * 3), tr = new Float32Array((N + 1) ** 2);
    const warp = (i) => { const t = i / half - 1, a = Math.abs(t); return Math.sign(t) * span * (k * a + (1 - k) * a ** 4); };
    for (let j = 0; j <= N; j++) { await breathe(); for (let i = 0; i <= N; i++) {
      const n = j * (N + 1) + i, x = warp(i), z = warp(j), edge = Math.max(Math.abs(x), Math.abs(z)); let y = height(x, z, info);
      if (line) { let d = info.d; if (d > 900) d = strip + 1; y -= (kind === 'trail' ? 0.9 : 3.5) * smooth(strip, strip * 0.75, d); }
      y -= 40 * smooth(span * 0.93, span, edge);
      pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; tr[n] = worn(info.d);
    } }
    const nor = new Float32Array(pos.length), P = (n, c) => pos[n * 3 + c];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { // Slope from the neighbours on each side
      const n = j * (N + 1) + i, l = i ? n - 1 : n, r = i < N ? n + 1 : n, u = j ? n - N - 1 : n, d = j < N ? n + N + 1 : n, sx = (P(r, 1) - P(l, 1)) / (P(r, 0) - P(l, 0)), sz = (P(d, 1) - P(u, 1)) / (P(d, 2) - P(u, 2)), k = 1 / Math.hypot(sx, 1, sz); nor[n * 3] = -sx * k; nor[n * 3 + 1] = k; nor[n * 3 + 2] = -sz * k;
    }
    const area = tiles(new THREE.BufferAttribute(pos, 3), { normal: new THREE.BufferAttribute(nor, 3), trail: new THREE.BufferAttribute(tr, 1) }, N, 6, mat); area.children.forEach((m) => { m.receiveShadow = true; }); group.add(area);
  }
  const dirAt = (i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: (b.x - a.x) / l, z: (b.z - a.z) / l }; };
  if (line) {
    // Fine strip along the path
    const C = low ? 28 : 38, L = line.length, pos = new Float32Array(L * (C + 1) * 3), tr = new Float32Array(L * (C + 1)), idx = [];
    for (let i = 0; i < L; i++) { if (!(i % 8)) await breathe(); const d = dirAt(i); for (let c = 0; c <= C; c++) {
      const t = (c / C) * 2 - 1, off = Math.sign(t) * strip * (0.3 * Math.abs(t) + 0.7 * t * t), x = line[i].x - d.z * off, z = line[i].z + d.x * off, n = i * (C + 1) + c;
      pos[n * 3] = x; pos[n * 3 + 1] = height(x, z, info) - (Math.abs(t) > 0.985 || i === 0 || i === L - 1 ? (kind === 'trail' ? 1.2 : 5) : 0); pos[n * 3 + 2] = z; tr[n] = worn(info.d);
      if (i < L - 1 && c < C) idx.push(n, n + 1, n + C + 1, n + 1, n + C + 2, n + C + 1);
    } }
    finish(pos, tr, idx);
    if (kind === 'road') { // Tarmac with worn edge lines
      const pos2 = [], uv = [], ix = []; let run = 0;
      for (let i = 1; i < L - 1; i++) { const d = dirAt(i); run += Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z); for (const s of [-1, 1]) { pos2.push(line[i].x - d.z * 3.4 * s, lineY[i] + 0.06, line[i].z + d.x * 3.4 * s); uv.push((s + 1) / 2, run / 8); } if (i > 1) { const n = (i - 1) * 2; ix.push(n - 2, n - 1, n, n - 1, n + 1, n); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos2, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      const road = new THREE.MeshStandardMaterial({ roughness: 0.92, map: tex('asphalt_02'), color: '#8d8f93', side: THREE.DoubleSide });
      road.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec2 q = vMapUv; vec3 a = texture2D(map, vec2(q.x*1.6, q.y*2.)).rgb; float line = step(abs(q.x-.5),.012)*step(fract(q.y*1.3),.5) + step(abs(q.x-.045),.011) + step(abs(q.x-.955),.011); float wear = texture2D(map, q*vec2(.7,.5)).g; diffuseColor.rgb *= mix(a, vec3(.95), clamp(line,0.,1.)*smoothstep(.12,.3,wear)*.8);`); };
      const m = new THREE.Mesh(g, road); m.receiveShadow = true; group.add(m);
    }
    if (kind === 'river') group.add(water(line, lineY, dirAt, 21));
  }
  const at = (s) => { // Position s metres along the path
    const gap = Math.hypot(line[1].x - line[0].x, line[1].z - line[0].z), f = clamp(s / gap, 0, line.length - 1.001), i = Math.floor(f), t = f - i, d = dirAt(t > 0.5 ? i + 1 : i), d0 = dirAt(i), d1 = dirAt(i + 1);
    return { x: lerp(line[i].x, line[i + 1].x, t), z: lerp(line[i].z, line[i + 1].z, t), y: lerp(lineY[i], lineY[i + 1], t), yaw: Math.atan2(lerp(d0.x, d1.x, t), lerp(d0.z, d1.z, t)), rise: (lineY[i + 1] - lineY[i]) / gap, d };
  };
  return { R, origin, group, height, at, line, length: long, mat, pads, alt: () => oy + 0, clear: (x, z) => { height(x, z, info); return info.d; } };
}

export const waterTime = { value: 0 };
export function waterMaterial(color = '#3f7d78', flow = 1, wild = 1) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.12, metalness: 0, envMapIntensity: 1.2, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => `w${flow}${wild}`;
  m.onBeforeCompile = (s) => { s.uniforms.time = waterTime; bakeNoise(); s.uniforms.noiseT = noiseMap;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = uv; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vF; varying vec3 vP; uniform float time; ${NOISE}
      float wv(vec2 p){ float t=time*${flow.toFixed(2)}; return vn(p*vec2(.9,.35)-vec2(0.,t*1.2))*.55+vn(p*vec2(1.9,.9)-vec2(t*.2,t*1.9))*.3+vn(p*4.-vec2(t*.4,t*2.6))*.15; }`)
      .replace('#include <color_fragment>', `float w0 = wv(vF); float foam = smoothstep(.68,.86, w0*.75 + vn(vF*vec2(.16,.05)-vec2(0.,time*.02))*.5) * ${wild.toFixed(2)}; diffuseColor.rgb = mix(diffuseColor.rgb*(.75+.5*w0), vec3(.92,.96,.97), foam*.85);`)
      .replace('#include <normal_fragment_maps>', `vec3 bw = vec3(w0-wv(vF+vec2(.12,0.)), 0., w0-wv(vF+vec2(0.,.12))) * ${(0.7 + wild * 1.6).toFixed(2)} * smoothstep(400.,5.,length(vViewPosition)); normal = normalize(normal + (viewMatrix*vec4(bw,0.)).xyz);`); };
  return m;
}
function water(line, ys, dirAt, w) {
  const pos = [], uv = [], ix = []; let run = 0;
  for (let i = 0; i < line.length; i++) { const d = dirAt(i); if (i) run += Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z); for (const s of [-1, 1]) { pos.push(line[i].x - d.z * w * s, ys[i] - 0.5, line[i].z + d.x * w * s); uv.push(s * w, run); } if (i) { const n = i * 2; ix.push(n - 2, n - 1, n, n - 1, n + 1, n); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  return new THREE.Mesh(g, waterMaterial('#4a7a70', 1.5, 0.75));
}
