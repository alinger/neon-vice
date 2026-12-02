import * as THREE from 'three';

/* ------------------------------------------------------------------
   Procedural low-poly runner.
   Built at ~1.8 m tall with feet at y=0 so the player controller can
   scale it onto its capsule cleanly. Every animated node is named, and
   the clips below only touch those names — no external rig needed.
------------------------------------------------------------------- */

const MAT = {
  jacket: new THREE.MeshStandardMaterial({ color: 0xd92a68, roughness: 0.55, metalness: 0.15, name: 'jacket' }),
  jacketDark: new THREE.MeshStandardMaterial({ color: 0x8f1445, roughness: 0.6, metalness: 0.1 }),
  pants: new THREE.MeshStandardMaterial({ color: 0x241c3d, roughness: 0.8 }),
  boot: new THREE.MeshStandardMaterial({ color: 0x14111c, roughness: 0.5, metalness: 0.3 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xf0b394, roughness: 0.75 }),
  hair: new THREE.MeshStandardMaterial({ color: 0x15121b, roughness: 0.9 }),
  visor: new THREE.MeshStandardMaterial({ color: 0x0b3b46, emissive: 0x25e7ff, emissiveIntensity: 2.2, roughness: 0.2, metalness: 0.6 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffcf6a, emissive: 0x7a5410, emissiveIntensity: 0.4, roughness: 0.3, metalness: 0.9 }),
};

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function joint(name, x, y, z) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  return g;
}

function makeArm(side) {
  const s = side === 'L' ? 1 : -1;
  const shoulder = joint(`arm${side}`, 0.255 * s, 0.40, 0);
  shoulder.add(box(0.115, 0.32, 0.14, MAT.jacket, 0, -0.14, 0));
  const elbow = joint(`fore${side}`, 0, -0.30, 0);
  elbow.add(box(0.095, 0.28, 0.115, MAT.jacketDark, 0, -0.13, 0));
  const hand = box(0.095, 0.1, 0.105, MAT.skin, 0, -0.30, 0);
  elbow.add(hand);
  // fingerless glove trim
  hand.add(box(0.1, 0.035, 0.11, MAT.visor, 0, 0.02, 0));
  shoulder.add(elbow);
  // shoulder pad
  shoulder.add(box(0.145, 0.09, 0.16, MAT.jacketDark, 0, 0.02, 0));
  return shoulder;
}

function makeLeg(side) {
  const s = side === 'L' ? 1 : -1;
  const hip = joint(`leg${side}`, 0.105 * s, -0.03, 0);
  hip.add(box(0.145, 0.45, 0.165, MAT.pants, 0, -0.22, 0));
  const knee = joint(`shin${side}`, 0, -0.44, 0);
  knee.add(box(0.125, 0.42, 0.145, MAT.pants, 0, -0.21, 0));
  const foot = box(0.14, 0.1, 0.27, MAT.boot, 0, -0.45, 0.055);
  knee.add(foot);
  hip.add(knee);
  // sock stripe
  knee.add(box(0.13, 0.05, 0.15, MAT.visor, 0, -0.02, 0));
  return hip;
}

function quatValues(x, y, z) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
  return [q.x, q.y, q.z, q.w];
}

function quatTrack(name, times, eulers) {
  if (!eulers.length) return null;
  const values = [];
  for (const e of eulers) values.push(...quatValues(e[0], e[1], e[2]));
  return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values);
}

function posTrack(name, times, values) {
  return new THREE.VectorKeyframeTrack(`${name}.position`, times, values);
}

function clipFrom(name, duration, tracks) {
  const t = tracks.filter(Boolean);
  return new THREE.AnimationClip(name, duration, t);
}

function buildIdle() {
  const T = [0, 1.5, 3];
  const torso = quatTrack('torso', T, [[0.03, 0.02, 0.01], [-0.01, -0.03, -0.01], [0.03, 0.02, 0.01]]);
  const head = quatTrack('head', T, [[0.02, 0.10, 0], [0.05, -0.08, 0.02], [0.02, 0.10, 0]]);
  const armL = quatTrack('armL', T, [[-0.06, 0, 0.10], [-0.01, 0, 0.06], [-0.06, 0, 0.10]]);
  const armR = quatTrack('armR', T, [[-0.04, 0, -0.09], [0.01, 0, -0.05], [-0.04, 0, -0.09]]);
  const hips = posTrack('hips', T, [0, 0.98, 0, 0, 0.992, 0, 0, 0.98, 0]);
  return clipFrom('idle', 3, [torso, head, armL, armR, hips]);
}

function buildWalk() {
  const D = 0.92;
  const t = [0, 0.23, 0.46, 0.69, 0.92];
  const phase = t.map((x) => (x / D) * Math.PI * 2);
  const legL = quatTrack('legL', t, phase.map((p) => [0.55 * Math.sin(p), 0, 0.02]));
  const legR = quatTrack('legR', t, phase.map((p) => [-0.55 * Math.sin(p), 0, -0.02]));
  const shinL = quatTrack('shinL', t, phase.map((p) => [-Math.max(0.05, 0.55 * Math.sin(p + 1.5)), 0, 0]));
  const shinR = quatTrack('shinR', t, phase.map((p) => [-Math.max(0.05, 0.55 * Math.sin(p + 1.5 + Math.PI)), 0, 0]));
  const armL = quatTrack('armL', t, phase.map((p) => [-0.45 * Math.sin(p), 0, 0.08]));
  const armR = quatTrack('armR', t, phase.map((p) => [-0.45 * Math.sin(p + Math.PI), 0, -0.08]));
  const hips = posTrack('hips', t, phase.map((p) => [0, 0.98 + 0.018 * Math.abs(Math.cos(p)), 0]).flat());
  const torso = quatTrack('torso', t, phase.map((p) => [0.06, 0.06 * Math.sin(p), 0]));
  return clipFrom('walk', D, [legL, legR, shinL, shinR, armL, armR, hips, torso]);
}

function buildRun() {
  const D = 0.62;
  const t = [0, 0.155, 0.31, 0.465, 0.62];
  const phase = t.map((x) => (x / D) * Math.PI * 2);
  const legL = quatTrack('legL', t, phase.map((p) => [0.92 * Math.sin(p), 0, 0.02]));
  const legR = quatTrack('legR', t, phase.map((p) => [-0.92 * Math.sin(p), 0, -0.02]));
  const shinL = quatTrack('shinL', t, phase.map((p) => [-Math.max(0.15, 0.95 * Math.sin(p + 1.7)), 0, 0]));
  const shinR = quatTrack('shinR', t, phase.map((p) => [-Math.max(0.15, 0.95 * Math.sin(p + 1.7 + Math.PI)), 0, 0]));
  const armL = quatTrack('armL', t, phase.map((p) => [-0.85 * Math.sin(p) - 0.15, 0, 0.12]));
  const armR = quatTrack('armR', t, phase.map((p) => [-0.85 * Math.sin(p + Math.PI) - 0.15, 0, -0.12]));
  const foreL = quatTrack('foreL', t, phase.map((p) => [-0.9, 0, 0]));
  const foreR = quatTrack('foreR', t, phase.map((p) => [-0.9, 0, 0]));
  const hips = posTrack('hips', t, phase.map((p) => [0, 0.98 + 0.035 * Math.abs(Math.cos(p)), 0]).flat());
  const torso = quatTrack('torso', t, phase.map((p) => [0.28, 0.10 * Math.sin(p), 0]));
  const head = quatTrack('head', t, [[-0.18, 0, 0], [-0.16, 0.02, 0], [-0.18, 0, 0], [-0.16, -0.02, 0], [-0.18, 0, 0]]);
  return clipFrom('run', D, [legL, legR, shinL, shinR, armL, armR, foreL, foreR, hips, torso, head]);
}

function buildJump() {
  const t = [0, 0.18, 0.4, 0.56];
  const legL = quatTrack('legL', t, [[0.2, 0, 0], [0.95, 0, 0], [1.15, 0, 0], [0.3, 0, 0]]);
  const legR = quatTrack('legR', t, [[0.2, 0, 0], [0.8, 0, 0], [1.0, 0, 0], [0.3, 0, 0]]);
  const shinL = quatTrack('shinL', t, [[-0.2, 0, 0], [-1.35, 0, 0], [-1.5, 0, 0], [-0.2, 0, 0]]);
  const shinR = quatTrack('shinR', t, [[-0.2, 0, 0], [-1.2, 0, 0], [-1.35, 0, 0], [-0.2, 0, 0]]);
  const armL = quatTrack('armL', t, [[0.2, 0, 0.2], [-1.6, 0, 0.45], [-2.1, 0, 0.6], [-0.2, 0, 0.1]]);
  const armR = quatTrack('armR', t, [[0.2, 0, -0.2], [-1.5, 0, -0.4], [-2.0, 0, -0.55], [-0.2, 0, -0.1]]);
  const torso = quatTrack('torso', t, [[0.1, 0, 0], [-0.2, 0, 0], [-0.15, 0, 0], [0.05, 0, 0]]);
  return clipFrom('jump', 0.56, [legL, legR, shinL, shinR, armL, armR, torso]);
}

function buildCast() {
  const t = [0, 0.12, 0.3, 0.5, 0.7];
  const armL = quatTrack('armL', t, [[0, 0, 0.1], [-1.0, -0.1, 0.35], [-1.45, -0.15, 0.25], [-1.2, -0.1, 0.3], [0, 0, 0.1]]);
  const armR = quatTrack('armR', t, [[0, 0, -0.1], [-1.0, 0.1, -0.35], [-1.45, 0.15, -0.25], [-1.2, 0.1, -0.3], [0, 0, -0.1]]);
  const foreL = quatTrack('foreL', t, [[0, 0, 0], [-0.4, 0, 0], [-0.4, 0, 0], [-0.3, 0, 0], [0, 0, 0]]);
  const foreR = quatTrack('foreR', t, [[0, 0, 0], [-0.4, 0, 0], [-0.4, 0, 0], [-0.3, 0, 0], [0, 0, 0]]);
  const torso = quatTrack('torso', t, [[0, 0, 0], [0.2, 0, 0], [0.3, 0, 0], [0.25, 0, 0], [0, 0, 0]]);
  return clipFrom('cast', 0.7, [armL, armR, foreL, foreR, torso]);
}

export function createRunner() {
  const model = new THREE.Group();
  model.name = 'runner';

  const hips = joint('hips', 0, 0.98, 0);
  hips.add(box(0.34, 0.2, 0.235, MAT.pants, 0, 0, 0));
  hips.add(box(0.36, 0.055, 0.25, MAT.gold, 0, 0.09, 0));

  const torso = joint('torso', 0, 0.09, 0);
  torso.add(box(0.40, 0.45, 0.25, MAT.jacket, 0, 0.24, 0));
  torso.add(box(0.34, 0.3, 0.19, MAT.jacketDark, 0, 0.1, 0.035));
  // chest emblem
  const emblem = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 20), MAT.visor);
  emblem.position.set(0.0, 0.33, 0.135);
  emblem.castShadow = false;
  torso.add(emblem);
  // coat tails
  torso.add(box(0.13, 0.42, 0.05, MAT.jacketDark, -0.11, -0.16, -0.13));
  torso.add(box(0.13, 0.42, 0.05, MAT.jacketDark, 0.11, -0.16, -0.13));

  const head = joint('head', 0, 0.52, 0);
  head.add(box(0.2, 0.23, 0.21, MAT.skin, 0, 0.12, 0));
  head.add(box(0.225, 0.1, 0.12, MAT.hair, 0, 0.235, -0.03));
  // visor band + glowing eye strip
  head.add(box(0.21, 0.075, 0.02, MAT.visor, 0, 0.15, 0.11));
  head.add(box(0.06, 0.28, 0.025, MAT.visor, 0.085, 0.12, 0.112));
  torso.add(head);

  const armL = makeArm('L');
  const armR = makeArm('R');
  torso.add(armL, armR);

  const legL = makeLeg('L');
  const legR = makeLeg('R');
  hips.add(legL, legR);
  hips.add(torso);

  model.add(hips);

  const animations = [buildIdle(), buildWalk(), buildRun(), buildJump(), buildCast()];
  return { model, animations };
}

export function createPlayerMaterialSet() {
  return MAT;
}
