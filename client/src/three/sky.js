import * as THREE from 'three';
import { NOISE, ambient, bakeNoise, noiseMap } from './noise.js';
import { lerp } from './geo.js';

export const TIMES = {
  day: { top: '#2f6fb5', low: '#bcd6ea', sun: '#fff4e2', power: 3.3, fill: 1.0, el: 42, dusk: 0, cloud: 0.5 },
  high: { top: '#164a92', low: '#a9cbe8', sun: '#fffaf2', power: 3.7, fill: 1.0, el: 46, dusk: 0, cloud: 0.32 },
  morning: { top: '#3d78b8', low: '#e6d9c9', sun: '#ffdfb0', power: 3.1, fill: 0.9, el: 22, dusk: 0.15, cloud: 0.42 },
  evening: { top: '#33507f', low: '#f0b88b', sun: '#ffb070', power: 3.1, fill: 1.6, el: 14, dusk: 0.45, cloud: 0.5 },
  moon: { top: '#14284c', low: '#56718f', sun: '#cfdcf7', power: 1.7, fill: 0.9, el: 40, dusk: 0.9, cloud: 0.3 },
  night: { top: '#0a1730', low: '#24344f', sun: '#a9c0ea', power: 0.55, fill: 0.42, el: 38, dusk: 1, cloud: 0.25 },
};
const shader = {
  vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = vec4(p.xy, p.w*.999999, p.w); }',
  fragmentShader: `varying vec3 d; uniform vec3 top, low, sun, dir; uniform float dusk, cloud, time;
    ${NOISE.replace('float fb(', 'float fb1(')} float fb(vec2 p){ return fb1(p)*.84 + fb1(p*8.3+5.)*.16; }
    void main(){ vec3 n = normalize(d); float h = max(n.y, 0.); float s = max(dot(n,dir),0.);
      vec3 c = mix(low, top, pow(smoothstep(-.02,.75,h), .55));
      c = mix(c, low*1.08, exp(-h*9.)*.75);
      c += sun*(pow(s,1400.)*6. + pow(s,60.)*.22 + pow(s,6.)*.10) * (1.-dusk*.35);
      if (n.y > .015) { vec2 p = n.xz/(n.y+.12)*1.25 + vec2(time*.004, 0.); float q = fb(p), w = fb(p*3.1+q);
        float m = smoothstep(1.-cloud-.02, 1.-cloud+.28, q*.78+w*.3) * smoothstep(.015,.16,n.y);
        float lit = clamp(.62 + (q - fb(p+dir.xz*.09))*3.2, .3, 1.15);
        c = mix(c, mix(low*.82, mix(vec3(1.), sun, .35), lit)*(1.-dusk*.55), m*.82); }
      if (dusk > .8) { vec3 g=floor(n*260.); float st = step(.9972, fract(sin(dot(g,vec3(12.98,78.23,37.71)))*43758.5)); c += st*smoothstep(.05,.4,n.y)*.9; }
      gl_FragColor = vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
export function makeSky(scene, renderer, { low }) {
  const u = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: new THREE.Vector3(0, 1, 0) }, dusk: { value: 0 }, cloud: { value: 0.4 }, time: { value: 0 }, noiseT: noiseMap }; bakeNoise();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), new THREE.ShaderMaterial({ ...shader, uniforms: u, side: THREE.BackSide, depthWrite: false })); dome.frustumCulled = false; dome.renderOrder = 10; scene.add(dome);
  const sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(low ? 1024 : 1536); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; scene.add(sun, sun.target);
  const fill = new THREE.HemisphereLight('#cfe2f5', '#6d6555', 1); scene.add(fill); scene.fog = new THREE.FogExp2('#bcd6ea', 0.00003);
  const pm = new THREE.PMREMGenerator(renderer), envScene = new THREE.Scene(); const envs = new Map();
  return {
    u,
    set(name, azimuth, haze = 1) {
      const t = TIMES[name], el = (t.el * Math.PI) / 180;
      u.top.value.set(t.top); u.low.value.set(t.low); u.sun.value.set(t.sun); u.dusk.value = t.dusk; u.cloud.value = t.cloud;
      u.dir.value.set(Math.sin(azimuth) * Math.cos(el), Math.sin(el), Math.cos(azimuth) * Math.cos(el));
      sun.color.set(t.sun); sun.intensity = t.power; fill.intensity = t.fill; fill.color.set(t.top).lerp(new THREE.Color('#ffffff'), 0.55);
      scene.fog.color.copy(u.low.value).lerp(u.top.value, 0.25); scene.fog.density = 0.000026 * haze;
      const k = `${name}${azimuth.toFixed(1)}`; if (!envs.has(k)) { envScene.add(dome); envs.set(k, pm.fromScene(envScene, 0, 0.1, 100)); scene.add(dome); if (envs.size > 10) { const [o, e] = envs.entries().next().value; envs.delete(o); e.dispose(); } } scene.environment = envs.get(k).texture;
      ambient.value.copy(u.low.value).lerp(u.top.value, 0.4).multiplyScalar(1.1); { const a = ambient.value, m = (a.r + a.g + a.b) / 3; a.lerp(new THREE.Color(m, m, m), 0.55); }
      scene.environmentIntensity = lerp(0.55, 0.5, t.dusk);
    },
    follow(p, r, time) { sun.position.copy(p).addScaledVector(u.dir.value, 160); sun.target.position.copy(p); const c = sun.shadow.camera; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 340; c.updateProjectionMatrix(); } u.time.value = time; },
    dispose() { pm.dispose(); envs.forEach((e) => e.dispose()); dome.geometry.dispose(); dome.material.dispose(); },
  };
}
