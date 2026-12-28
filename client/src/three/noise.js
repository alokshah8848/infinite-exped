// Noise baked into one small repeating picture. Reading it is many times cheaper than working it out for every pixel.
import * as THREE from 'three';
import { seeded } from './geo.js';

const N = 512, UNITS = 64;
export const noiseMap = { value: null };
export const ambient = { value: new THREE.Color(0.3, 0.35, 0.4) }; // soft light from the whole sky, set by sky.js
export function bakeNoise() {
  if (noiseMap.value) return;
  const px = new Uint8Array(N * N * 4), sum = new Float32Array(N * N);
  [[1, 0.5], [2, 0.27], [4, 0.15], [8, 0.08]].forEach(([f, w], o) => {
    const S = UNITS * f, r = seeded(31 + o * 17), g = new Float32Array(S * S); for (let i = 0; i < g.length; i++) g[i] = r();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x / N) * S, v = (y / N) * S, i = u | 0, j = v | 0, a = u - i, b = v - j, fu = a * a * (3 - 2 * a), fv = b * b * (3 - 2 * b), i1 = (i + 1) % S, j1 = ((j + 1) % S) * S, j0 = j * S;
      const q = (g[j0 + i] * (1 - fu) + g[j0 + i1] * fu) * (1 - fv) + (g[j1 + i] * (1 - fu) + g[j1 + i1] * fu) * fv, k = y * N + x; sum[k] += q * w; if (!o) px[k * 4 + 1] = q * 255;
    }
  });
  for (let k = 0; k < sum.length; k++) px[k * 4] = sum[k] * 255;
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; noiseMap.value = t;
}
export const NOISE = `uniform sampler2D noiseT; float fb(vec2 p){ return texture2D(noiseT, p/64.).r; } float vn(vec2 p){ return texture2D(noiseT, p/64.).g; }`;
// Matte surface lit by the sun and an even sky light
export function matte(options) {
  const m = new THREE.MeshLambertMaterial(options); m.onBeforeCompile = (s) => lit(s); m.customProgramCacheKey = () => 'matte'; return m;
}
export function lit(s) { s.uniforms.amb = ambient; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 amb;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (diffuseColor.rgb*1.25 + .022) * amb;'); }
