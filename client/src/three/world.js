// Draws one scene at a time and moves the camera. Used by the home page, trip pages and the 360 tour.
import * as THREE from 'three';
import { clamp, lerp, pace } from './geo.js';
import { picturesReady, waterTime } from './ground.js';
import * as scenes from './scenes.js';
import { flagTime } from './sets.js';
import { makeSky } from './sky.js';

export class World {
  constructor(canvas, { low = false, calm = false, still = false } = {}) {
    Object.assign(this, { canvas, low, calm, still, floorPx: low ? 0.8 : 0.85, drag: 0, dragTo: 0, pitch: 0, t: 0, scene: new THREE.Scene(), now: null, job: 0, shift: [0, 0], ready: false });
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const r = this.renderer; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setPixelRatio(Math.min(devicePixelRatio, low ? 1.5 : 1.25));
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.25, 160000); this.sky = makeSky(this.scene, r, { low }); this.look = new THREE.Vector3(); this.pos = new THREE.Vector3(); this.want = new THREE.Vector3();
    this.sizer = new ResizeObserver(() => this.resize()); this.sizer.observe(canvas.parentElement); this.resize();
    this.watch = new IntersectionObserver(([e]) => { this.hidden = !e.isIntersecting; }); this.watch.observe(canvas); this.last = performance.now(); this.frame = this.frame.bind(this); this.raf = requestAnimationFrame(this.frame);
  }
  resize() { const p = this.canvas.parentElement; if (!p?.clientWidth) return; this.w = p.clientWidth; this.h = p.clientHeight; this.renderer.setSize(this.w, this.h, false); this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix(); this.dirty = true; }
  async build(spec) {
    this.busy = (this.busy ?? 0) + 1; try { return await this.make(spec); } finally { this.busy--; this.calmAt = performance.now() + 500; }
  }
  async make(spec) {
    pace.ms = this.now ? 5 : 30; const s = await (scenes[spec.kind] ?? scenes.walk)(this, spec); s.spec = spec; await picturesReady();
    // Get shaders ready in the background, so the first frame does not stall
    if (this.now && !this.gone) { try { await this.renderer.compileAsync(s.group, this.camera, this.scene); } catch { /* it compiles on first use */ } await this.warm(s); }
    return s;
  }
  // Send a waiting scene to the graphics card a few objects at a time, so showing it does not stall. Runs inside the drawing loop.
  warm(s) {
    if (this.calm || this.hidden || document.hidden) return null; const list = []; s.group.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible) list.push(o); });
    return new Promise((done) => { const end = () => { clearTimeout(timer); this.warming = null; done(); }, timer = setTimeout(end, 4000); this.warming = { s, list, end }; });
  }
  warmStep() {
    const W = this.warming, { s, list, end } = W, now = this.now, r = this.renderer; if (this.gone || !now || now === s) { end(); return; }
    if (!W.sky) { W.sky = true; W.n = 4; this.sky.set(...this.sun(s)); this.light(now); return; }
    W.skip = !W.skip; if (W.skip) return; const t0 = performance.now(), some = new Set(list.splice(-Math.round(W.n))), was = []; // every second frame, as many objects as fit in a few milliseconds
    s.group.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { was.push([o, o.visible, o.frustumCulled]); if (some.has(o)) { o.frustumCulled = false; for (let p = o; p && p !== s.group; p = p.parent) some.add(p); } } }); for (const [o] of was) o.visible = some.has(o);
    now.group.visible = false; this.scene.add(s.group); r.setViewport(0, 0, 4, 4);
    try { r.render(this.scene, this.camera); } finally { for (const [o, v, c] of was) { o.visible = v; o.frustumCulled = c; } this.scene.remove(s.group); now.group.visible = true; r.setViewport(0, 0, this.w, this.h); }
    const ms = performance.now() - t0; W.n = clamp(W.n * (ms < 3 ? 1.7 : ms > 6 ? 0.5 : 1), 1, 60); if (!list.length) end();
  }
  // Time of day for a scene. In dark mode the home page is moonlit.
  sun(s) { const p = s.spec ?? {}; return [this.dark ? 'moon' : p.time ?? ((p.alt || 0) > 4300 ? 'high' : 'day'), (s.view ?? 0) + (p.time === 'morning' ? 2.0 : 2.35), s.haze ?? 1]; }
  light(s) { this.sky.set(...this.sun(s)); this.dirty = true; }
  setDark(on) { if (this.dark === on) return; this.dark = on; if (this.now) this.light(this.now); }
  free(s) { s.group.traverse((o) => { if (o.userData.shared) { o.material.dispose(); return; } if (o.geometry) o.geometry.dispose(); for (const m of [o.material].flat()) if (m) { if (m.map?.isCanvasTexture) m.map.dispose(); m.dispose(); } if (o.isInstancedMesh) o.dispose(); }); }
  // Put a built scene on show
  use(s, { keep = false } = {}) {
    if (this.now === s) return; if (this.now) { this.scene.remove(this.now.group); if (!keep) this.free(this.now); }
    this.now = s; this.scene.add(s.group); this.t = 0; this.snap = true; this.light(s); this.ready = true; this.dirty = true;
  }
  async show(spec) {
    const job = ++this.job; const s = await this.build(spec); if (job !== this.job || this.gone) { this.free(s); return false; } this.use(s); return true;
  }
  frame(ms) {
    this.raf = requestAnimationFrame(this.frame); const raw = (ms - this.last) / 1000, dt = Math.min(0.05, raw); this.last = ms; const s = this.now; if (!s || this.hidden || document.hidden || !this.w) return;
    if (this.calm && !this.dirty && !this.ctl) return; if (this.warming) this.warmStep(); this.step(dt);
    // Slow device: draw fewer pixels until it runs smoothly
    if (this.t > 0.6 && raw < 0.4 && !this.busy && ms > (this.calmAt ?? 0)) { this.slow = lerp(this.slow ?? 0.016, raw, 0.08); const now = this.renderer.getPixelRatio(); if (this.slow > 0.024 && now > this.floorPx && ms > (this.wait ?? 0)) { this.wait = ms + 900; this.slow = 0.016; this.renderer.setPixelRatio(Math.max(this.floorPx, now * 0.88)); this.resize(); } }
  }
  step(dt) {
    const s = this.now; if (!s) return; this.dirty = false; if (!this.calm) this.t += dt; flagTime.value = waterTime.value = this.t; s.update(this.t, this.calm && !this.ctl ? 0.0001 : dt, this.ctl);
    this.drag = lerp(this.drag, this.dragTo, 1 - Math.exp(-8 * dt)); const cam = this.camera;
    if (s.eye) { cam.position.copy(s.eye); this.aim?.(cam); } else {
      const c = s.cam(this.t), tall = this.w < this.h * 0.8, dist = c.dist * (tall ? 1.3 : this.w / this.h > 1.5 ? 1 : 1.12), yaw = c.yaw + this.drag; if (this.yaw === undefined || this.snap) this.yaw = yaw; this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * (1 - Math.exp(-3.5 * dt));
      const f = s.focus; this.want.set(f.x - Math.sin(this.yaw) * dist, f.y + c.up, f.z - Math.cos(this.yaw) * dist); const floor = s.floor ?? ((x, z) => s.spot.height(x, z) + 0.7); let need = floor(this.want.x, this.want.z);
      for (const k of [0.35, 0.65]) { const x = lerp(f.x, this.want.x, k), z = lerp(f.z, this.want.z, k), g = floor(x, z); need = Math.max(need, f.y + (g - f.y) / k * 0.9 - 0.4); } this.want.y = clamp(this.want.y, need, f.y + dist * 1.3);
      if (this.snap) { this.lift = this.want.y - f.y; this.snap = false; } this.lift = lerp(this.lift, this.want.y - f.y, 1 - Math.exp(-3 * dt)); cam.position.set(this.want.x, f.y + this.lift, this.want.z); this.look.copy(f); this.look.y += c.look; cam.lookAt(this.look); }
    const [sx, sy] = this.shift; if (sx || sy) cam.setViewOffset(this.w, this.h, sx * this.w, sy * this.h, this.w, this.h); else if (cam.view?.enabled) cam.clearViewOffset();
    this.sky.follow(s.focus, s.shadow ?? 14, this.t); this.renderer.render(this.scene, cam); this.onFrame?.(this);
  }
  dispose() { this.gone = true; cancelAnimationFrame(this.raf); this.sizer.disconnect(); this.watch.disconnect(); if (this.now) this.free(this.now); this.sky.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
export const device = () => ({ low: matchMedia('(max-width: 820px), (pointer: coarse)').matches, calm: matchMedia('(prefers-reduced-motion: reduce)').matches });
