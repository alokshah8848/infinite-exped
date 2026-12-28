// Real scanned-style people (Microsoft Rocketbox, MIT) with recorded walking, standing and sitting.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { clamp } from './geo.js';
import { model } from './nature.js';
import { tex } from './ground.js';
import { CAST, axe, beads, boot, goggles, outfit, pole, topi } from './outfits.js';

const std = (color, roughness = 0.85, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
let clips;
async function moves() {
  if (!clips) { clips = {}; for (const c of (await model('people/moves')).animations) { const k = c.clone(); for (const t of k.tracks) if (t.name === 'Bip01.position') for (let i = 0; i < t.values.length; i += 3) { t.values[i] = 0; t.values[i + 2] = 0; } clips[k.name] = k; } }
  return clips;
}
export function backpack(color = '#1f5f7a', big = true) {
  const g = new THREE.Group(), cloth = std(color, 0.9, { normalMap: tex('plastered_wall-n', false) }), dark = std('#1b232c', 0.9), box = (w, h, d, m, x, y, z, r = 0.05) => { const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 6, r), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  // Soft fabric shape: fuller at the bottom, with folds
  const soft = (m) => { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - y * 0.42, f = Math.sin(y * 46 + x * 14) * 0.0035 + Math.sin(x * 38 - y * 21) * 0.003; p.setX(i, x * k); p.setZ(i, z * (1 + Math.cos(y * 5) * 0.12) + (z < 0 ? f : 0)); } m.geometry.computeVertexNormals(); return m; };
  const strap = (x, y, w, h) => box(w, h, 0.008, dark, x, y, -0.121, 0.003);
  strap(-0.085, 0.13, 0.016, 0.2); strap(0.085, 0.13, 0.016, 0.2); box(0.13, 0.016, 0.01, dark, 0, 0.06, -0.128, 0.004);
  soft(box(0.31, big ? 0.52 : 0.42, 0.2, cloth, 0, 0, 0, 0.08)); box(0.29, 0.13, 0.22, dark, 0, big ? 0.28 : 0.22, 0.01, 0.055); box(0.22, 0.24, 0.07, cloth, 0, -0.08, -0.115, 0.034);
  box(0.07, 0.22, 0.13, dark, 0.18, -0.12, 0, 0.032); box(0.07, 0.22, 0.13, dark, -0.18, -0.12, 0, 0.032);
  if (big) { const roll = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.3, 6, 16), std('#8d8468', 0.95)); roll.rotation.z = Math.PI / 2; roll.position.set(0, -0.32, -0.02); roll.castShadow = true; g.add(roll); }
  for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[s * 0.1, 0.16, 0.08], [s * 0.12, 0.215, 0.17], [s * 0.13, 0.13, 0.285], [s * 0.14, -0.04, 0.28], [s * 0.16, -0.18, 0.1]].map((p) => new THREE.Vector3(...p))); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.019, 6), dark); m.scale.x = 1; g.add(m); }
  g.scale.setScalar(0.92); return g;
}
export function duffel(color = '#c4532d') { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.46, 6, 18), std(color, 0.8)); b.rotation.z = Math.PI / 2; b.position.y = 0.165; b.castShadow = true; g.add(b); for (const x of [-0.14, 0.14]) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.173, 0.012, 6, 24), std('#20262d')); s.rotation.y = Math.PI / 2; s.position.set(x, 0.165, 0); g.add(s); } return g; }

// who: trekker, friend, guest (visitors), sherpa (trek guide), dai, didi, sherpani (people of Nepal in their own dress)
// gear: 'trek' adds walking poles, 'summit' a down suit, goggles, high boots with crampons and an ice axe
export async function person(who = 'trekker', { pack = null, hat = null, helmet = null, vest = null, gear = null, scale = 1, low = false, alt = 0 } = {}) {
  const topped = CAST[who].topi && !helmet, [src, set, fit] = await Promise.all([model(`people/${CAST[who].mesh}`), moves(), outfit(who, gear, topped || hat || helmet, low ? 512 : 768)]);
  const body = clone(src.scene), root = new THREE.Group(), bones = {}, old = [], { C, at } = fit; root.add(body); body.scale.setScalar(0.01 * scale);
  body.traverse((o) => { if (o.isBone) bones[o.name] = o; if (o.isMesh) old.push(o); });
  const skin = (g, m) => { const o = new THREE.SkinnedMesh(g, m); o.bind(old[0].skeleton, old[0].bindMatrix); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; old[0].parent.add(o); return o; }, photo = (n) => tex(`${C.mesh}-${n}`, true, 'people');
  skin(fit.shape.body, std('#ffffff', 0.88, { map: fit.body, envMapIntensity: 0.7 })); skin(fit.shape.head, std('#ffffff', 0.62, { map: fit.head ?? photo('head'), envMapIntensity: 0.7 }));
  if (fit.shape.opacity) skin(fit.shape.opacity, std(C.hair ? '#2b211c' : '#ffffff', 0.8, { map: photo('opacity'), alphaTest: 0.45, side: THREE.DoubleSide }));
  if (fit.skirt) skin(fit.skirt.g, std('#ffffff', 0.92, { map: fit.skirt.map, side: THREE.DoubleSide })); for (const o of old) o.removeFromParent();
  root.updateMatrixWorld(true);
  const wear = (bone, obj, x, y, z) => { obj.position.set(x, y, z); root.add(obj); obj.updateMatrixWorld(true); bones[bone]?.attach(obj); return obj; };
  if (C.boots) for (const n of ['L', 'R']) { const f = at[`${n}_Foot`], t = at[`${n}_Toe0`], b = boot(fit.summit ? ['#2a3038', '#f0a21c'] : C.boots, fit.summit); b.rotation.y = Math.atan2(t[0] - f[0], t[2] - f[2]) * 0.85; wear(`Bip01_${n}_Foot`, b, f[0] / 100, 0, f[2] / 100); }
  if (topped) { const h = topi(), brow = at.MMiddleEyebrow; h.rotation.set(-0.1, 0, 0.05); wear('Bip01_Head', h, 0, brow[1] / 100 + 0.027, at.Head[2] / 100 + 0.017); hat = null; }
  if (C.beads) wear('Bip01_Neck', beads(C.beads), 0, at.Neck[1] / 100 - 0.012, at.Neck[2] / 100 + 0.02);
  if (fit.summit && !helmet) wear('Bip01_Head', goggles(alt > 8000), 0, at.LEye[1] / 100 + 0.004, at.MMiddleEyebrow[2] / 100 + 0.012);
  const head = bones.Bip01_Head.getWorldPosition(new THREE.Vector3());
  if (pack) wear('Bip01_Spine2', backpack(pack), 0, 1.27, -0.215);
  if (hat) { const h = new THREE.Group(), cap = new THREE.Mesh(new THREE.SphereGeometry(0.112, 24, 14, 0, 6.3, 0, 1.62), std(hat, 1)); cap.scale.set(0.92, 1.1, 1.08); h.add(cap); const band = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.017, 8, 28), std(hat, 1)); band.rotation.x = Math.PI / 2; band.scale.set(0.92, 1.08, 1.5); h.add(band); h.traverse((m) => { m.castShadow = true; }); h.rotation.x = -0.2; wear('Bip01_Head', h, 0, head.y + 0.132, head.z + 0.018); }
  if (helmet) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.135, 24, 14, 0, 6.3, 0, 1.6), std(helmet, 0.35)); h.scale.set(0.92, 1.05, 1.1); h.castShadow = true; wear('Bip01_Head', h, 0, head.y + 0.085, head.z + 0.025); }
  if (vest) { const v = new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.4, 0.3, 4, 0.1), std(vest, 0.8)); v.castShadow = true; wear('Bip01_Spine2', v, 0, 1.24, 0.0); }
  // Poles and axe stay in the hands but point at the ground
  const sticks = []; if (gear) for (const n of ['L', 'R']) { const o = fit.summit && n === 'R' ? axe() : pole(C.boots?.[1]); root.add(o); sticks.push({ o, n, axe: fit.summit && n === 'R' }); }
  const mixer = new THREE.AnimationMixer(body); let now = null;
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();
  const api = {
    root, bones, mixer, pose: null,
    play(name, { speed = 1, at = 0, fade = 0.3 } = {}) { const a = mixer.clipAction(set[name], body); a.timeScale = speed; if (now === a) return api; a.reset().play(); a.time = at; if (now) { a.crossFadeFrom(now, fade); } now = a; mixer.update(0); return api; },
    speed(v) { if (now) now.timeScale = v; }, update(dt) {
      mixer.update(dt);
      if (sticks.length) {
        root.updateMatrixWorld(true); const moving = now === mixer.clipAction(set.walk, body);
        for (const { o, n, axe: ice } of sticks) { const s = n === 'L' ? 1 : -1; if (!moving) api.aim(`Bip01_${n}_UpperArm`, `Bip01_${n}_Forearm`, s * 0.28, -1, 0.12); api.aim(`Bip01_${n}_Forearm`, `Bip01_${n}_Hand`, s * 0.12, -0.32, 1);
          (bones[`Bip01_${n}_Finger2`] ?? bones[`Bip01_${n}_Hand`]).getWorldPosition(va); root.worldToLocal(va); o.position.copy(va); const reach = ice ? -0.1 : (moving ? va.z * 0.9 - 0.42 : 0.1); vb.set(s * 0.06, -Math.max(0.3, va.y), reach).normalize(); o.quaternion.setFromUnitVectors(vc.set(0, -1, 0), vb); if (!ice) o.scale.y = clamp(va.y / (-vb.y * 1.02), 0.8, 1.12); }
      }
      if (api.pose) { root.updateMatrixWorld(true); api.pose(api); } },
    // Point a limb the way we want, in the person's own directions (x left, y up, z forward)
    aim(bone, child, x, y, z) {
      const b = bones[bone], c = bones[child]; if (!b || !c) return; b.updateWorldMatrix(true, true);
      b.getWorldPosition(va); c.getWorldPosition(vb).sub(va).normalize(); root.getWorldQuaternion(qa); vc.set(x, y, z).normalize().applyQuaternion(qa);
      qb.setFromUnitVectors(vb, vc); b.getWorldQuaternion(qa); qb.multiply(qa); b.parent.getWorldQuaternion(qa).invert(); b.quaternion.copy(qa.multiply(qb)); b.updateMatrixWorld(true);
    },
    // Turn a hand so the thumb side faces the chest
    palm(n) {
      const h = bones[`Bip01_${n}_Hand`], [a, b, c] = ['Finger1', 'Finger4', 'Finger2'].map((k) => bones[`Bip01_${n}_${k}`].getWorldPosition(new THREE.Vector3())), up = c.sub(h.getWorldPosition(va)).normalize(); a.sub(b).addScaledVector(up, -a.dot(up)).normalize();
      vb.set(0, 0, -1).applyQuaternion(root.getWorldQuaternion(qa)); vb.addScaledVector(up, -vb.dot(up)).normalize(); const turn = Math.atan2(vc.crossVectors(a, vb).dot(up), a.dot(vb)); qb.setFromAxisAngle(up, turn); h.getWorldQuaternion(qa); qb.multiply(qa); h.parent.getWorldQuaternion(qa).invert(); h.quaternion.copy(qa.multiply(qb)); h.updateMatrixWorld(true);
    },
    arms(l1, l2, r1, r2) { api.aim('Bip01_L_UpperArm', 'Bip01_L_Forearm', ...l1); api.aim('Bip01_L_Forearm', 'Bip01_L_Hand', ...l2); api.aim('Bip01_R_UpperArm', 'Bip01_R_Forearm', ...r1); api.aim('Bip01_R_Forearm', 'Bip01_R_Hand', ...r2); },
    legs(l1, l2, r1, r2) { api.aim('Bip01_L_Thigh', 'Bip01_L_Calf', ...l1); api.aim('Bip01_L_Calf', 'Bip01_L_Foot', ...l2); api.aim('Bip01_R_Thigh', 'Bip01_R_Calf', ...r1); api.aim('Bip01_R_Calf', 'Bip01_R_Foot', ...r2); },
  };
  // Palms together: namaste
  api.greet = () => { api.pose = (o) => { o.arms([0.02, -1, 0.34], [-0.86, 0.64, 0.7], [-0.02, -1, 0.34], [0.86, 0.64, 0.7]); for (const n of ['L', 'R']) { o.aim(`Bip01_${n}_Hand`, `Bip01_${n}_Finger2`, 0, 1, 0.25); api.palm(n); } }; return api; };
  return api.play('idle', { at: Math.random() * 5 });
}
export const WALK_SPEED = 1.4;
