import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

import casualManUrl from '../../assets/models/pedestrians/casual-man-hi.glb?url';
import casualManLod1Url from '../../assets/models/pedestrians/casual-man-lod1.glb?url';
import casualManLod2Url from '../../assets/models/pedestrians/casual-man-lod2.glb?url';
import businessmanUrl from '../../assets/models/pedestrians/businessman-hi.glb?url';
import businessmanLod1Url from '../../assets/models/pedestrians/businessman-lod1.glb?url';
import businessmanLod2Url from '../../assets/models/pedestrians/businessman-lod2.glb?url';
import hoodieTeenUrl from '../../assets/models/pedestrians/hoodie-teen-hi.glb?url';
import hoodieTeenLod1Url from '../../assets/models/pedestrians/hoodie-teen-lod1.glb?url';
import hoodieTeenLod2Url from '../../assets/models/pedestrians/hoodie-teen-lod2.glb?url';
import constructionWorkerUrl from '../../assets/models/pedestrians/construction-worker-hi.glb?url';
import constructionWorkerLod1Url from '../../assets/models/pedestrians/construction-worker-lod1.glb?url';
import constructionWorkerLod2Url from '../../assets/models/pedestrians/construction-worker-lod2.glb?url';
import casualWomanUrl from '../../assets/models/pedestrians/casual-woman-hi.glb?url';
import casualWomanLod1Url from '../../assets/models/pedestrians/casual-woman-lod1.glb?url';
import casualWomanLod2Url from '../../assets/models/pedestrians/casual-woman-lod2.glb?url';
import femaleAthleteUrl from '../../assets/models/pedestrians/female-athlete-hi.glb?url';
import femaleAthleteLod1Url from '../../assets/models/pedestrians/female-athlete-lod1.glb?url';
import femaleAthleteLod2Url from '../../assets/models/pedestrians/female-athlete-lod2.glb?url';
import elderlyWomanUrl from '../../assets/models/pedestrians/elderly-woman-hi.glb?url';
import elderlyWomanLod1Url from '../../assets/models/pedestrians/elderly-woman-lod1.glb?url';
import elderlyWomanLod2Url from '../../assets/models/pedestrians/elderly-woman-lod2.glb?url';
import nurseUrl from '../../assets/models/pedestrians/nurse-hi.glb?url';
import nurseLod1Url from '../../assets/models/pedestrians/nurse-lod1.glb?url';
import nurseLod2Url from '../../assets/models/pedestrians/nurse-lod2.glb?url';
import teenBoyUrl from '../../assets/models/pedestrians/teen-boy-hi.glb?url';
import teenBoyLod1Url from '../../assets/models/pedestrians/teen-boy-lod1.glb?url';
import teenBoyLod2Url from '../../assets/models/pedestrians/teen-boy-lod2.glb?url';

/* ------------------------------------------------------------------
   Street crowd: CC0 human models (Grab3D) decimated and texture-sized
   for runtime. Five male and four female silhouettes are cloned into a
   crowd of 32, each with its own AnimationMixer playing a walk clip.
   The models are real skinned meshes with PBR clothing and faces, not
   procedural boxes. Draw cost is one skinned mesh per person plus one
   instanced contact-shadow pass.
------------------------------------------------------------------- */

const MODEL_DEFS = {
  'casual-man': {
    url: casualManUrl, lodUrl: casualManLod1Url, lod2Url: casualManLod2Url, gender: 'male', height: 1.80,
    source: 'https://grab3d.com/models/characters/man/',
  },
  businessman: {
    url: businessmanUrl, lodUrl: businessmanLod1Url, lod2Url: businessmanLod2Url, gender: 'male', height: 1.82,
    source: 'https://grab3d.com/models/characters/businessman/',
  },
  'hoodie-teen': {
    url: hoodieTeenUrl, lodUrl: hoodieTeenLod1Url, lod2Url: hoodieTeenLod2Url, gender: 'male', height: 1.68,
    source: 'https://grab3d.com/models/characters/hoodie-teen/',
  },
  'construction-worker': {
    url: constructionWorkerUrl, lodUrl: constructionWorkerLod1Url, lod2Url: constructionWorkerLod2Url, gender: 'male', height: 1.82,
    source: 'https://grab3d.com/models/characters/construction-worker/',
  },
  'casual-woman': {
    url: casualWomanUrl, lodUrl: casualWomanLod1Url, lod2Url: casualWomanLod2Url, gender: 'female', height: 1.70,
    source: 'https://grab3d.com/models/characters/woman/',
  },
  'female-athlete': {
    url: femaleAthleteUrl, lodUrl: femaleAthleteLod1Url, lod2Url: femaleAthleteLod2Url, gender: 'female', height: 1.73,
    source: 'https://grab3d.com/models/characters/female-athlete/',
  },
  'elderly-woman': {
    url: elderlyWomanUrl, lodUrl: elderlyWomanLod1Url, lod2Url: elderlyWomanLod2Url, gender: 'female', height: 1.62,
    source: 'https://grab3d.com/models/characters/elderly-woman/',
  },
  nurse: {
    url: nurseUrl, lodUrl: nurseLod1Url, lod2Url: nurseLod2Url, gender: 'female', height: 1.71,
    source: 'https://grab3d.com/models/characters/nurse/',
  },
  'teen-boy': {
    url: teenBoyUrl, lodUrl: teenBoyLod1Url, lod2Url: teenBoyLod2Url, gender: 'male', height: 1.66,
    source: 'https://grab3d.com/models/characters/teen-character/',
  },
};

const MODEL_KEYS = Object.keys(MODEL_DEFS);
const MALE_KEYS = MODEL_KEYS.filter((key) => MODEL_DEFS[key].gender === 'male');
const FEMALE_KEYS = MODEL_KEYS.filter((key) => MODEL_DEFS[key].gender === 'female');
// High meshes carry 2K base color, 1K normal and 512 metal/rough atlases.
// LOD1/LOD2 reuse the high material through shareCharacterMaterial(), so the
// extra resolution is paid once per outfit, not once per LOD.

const EAST_WALK_Z = [-224, -140];
const WEST_WALK_Z = [-224, -146];

// The 40k crowd is only needed within a few metres of the camera. An 8k
// clone handles the mid-distance, a 2k clone carries the far block,
// and whole people are skipped beyond the visible avenue radius. This
// keeps the street populated without paying 32 x 40k skinned triangles
// all the way down the avenue.
const LOD_HIGH_DISTANCE = 22;
const LOD_HIGH_HYSTERESIS = 3;
const LOD_MID_DISTANCE = 68;
const LOD_MID_HYSTERESIS = 4;
const PEDESTRIAN_CULL_DISTANCE = 110;
const CULL_HYSTERESIS = 8;
// Far LODs do not need a 60 Hz skeleton evaluation. Stepping LOD1 at 30 Hz
// and LOD2 at 20 Hz preserves the walk phase while cutting mixer CPU.
const LOD1_INTERVAL = 1 / 30;
const LOD2_INTERVAL = 1 / 20;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.46, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Pick a relaxed, double-support frame from the walk cycle for people
// who stand still. Contact frames keep both soles on the ground and the
// arms near the body, which reads much better than a frozen mid-stride.
function findIdleTime(scene, clip) {
  try {
    const probe = cloneSkeleton(scene);
    const mixer = new THREE.AnimationMixer(probe);
    const action = mixer.clipAction(clip);
    action.play();
    action.paused = false;
    const findBone = (side) => {
      const exact = probe.getObjectByName(`${side}Foot`);
      if (exact) return exact;
      let found = null;
      const re = new RegExp(`^${side}.*foot$`, 'i');
      probe.traverse((obj) => {
        if (!found && obj.isBone && re.test(obj.name)) found = obj;
      });
      return found;
    };
    const leftFoot = findBone('Left');
    const rightFoot = findBone('Right');
    if (!leftFoot || !rightFoot) return clip.duration * 0.24;
    const left = new THREE.Vector3();
    const right = new THREE.Vector3();
    const n = 40;
    let bestTime = 0;
    let bestScore = Infinity;
    for (let i = 0; i < n; i += 1) {
      const time = clip.duration * (i / (n - 1));
      action.time = time;
      mixer.update(0.0001);
      probe.updateMatrixWorld(true);
      leftFoot.getWorldPosition(left);
      rightFoot.getWorldPosition(right);
      const footLift = Math.max(left.y, right.y);
      const footSpread = Math.hypot(left.x - right.x, left.z - right.z);
      const balance = Math.abs(left.y - right.y);
      const score = footLift * 10 + footSpread * 2 + balance * 2;
      if (score < bestScore) {
        bestScore = score;
        bestTime = time;
      }
    }
    return bestTime;
  } catch (err) {
    console.warn('Idle pose probe failed', err);
    return clip.duration * 0.24;
  }
}

// Bones used for the lightweight alive layer. The Grab3D rigs have no jaw,
// eye or finger controls, so this deliberately stays on the torso/neck/arms
// where additive rotations still read as breathing and conversation.
const LIFE_BONES = [
  'Spine', 'Spine01', 'Spine02', 'neck', 'Head',
  'LeftArm', 'LeftForeArm', 'RightArm', 'RightForeArm',
];

function captureLifePose(obj) {
  const pose = new Map();
  for (const name of LIFE_BONES) {
    const bone = obj.getObjectByName(name);
    if (bone) pose.set(name, { bone, base: bone.quaternion.clone() });
  }
  return pose;
}

function lifeHeadTarget(p, playerPos, t, range) {
  const dx = playerPos ? playerPos.x - p.x : 0;
  const dz = playerPos ? playerPos.z - p.z : 0;
  if (p.curious && playerPos && dx * dx + dz * dz < range * range) {
    let want = Math.atan2(dx, dz) - p.yaw;
    if (want > Math.PI) want -= Math.PI * 2;
    if (want < -Math.PI) want += Math.PI * 2;
    return Math.max(-0.55, Math.min(0.55, want));
  }
  // A slow idle glance keeps the whole street from staring straight ahead.
  return Math.sin(t * 0.22 + p.lifePhase) * 0.045;
}

function applyStanderLife(p, dt, t, playerPos) {
  const pose = p.activeLife;
  if (!pose) return;
  // Restore the settled walk-frame pose first; additive motion must not
  // accumulate over frames while the walk action is paused.
  for (const entry of pose.values()) entry.bone.quaternion.copy(entry.base);

  const phase = p.lifePhase;
  const breath = Math.sin(t * 0.78 + phase);
  const spine01 = pose.get('Spine01')?.bone;
  const spine02 = pose.get('Spine02')?.bone;
  const neck = pose.get('neck')?.bone;
  const head = pose.get('Head')?.bone;
  const leftArm = pose.get('LeftArm')?.bone;
  const rightArm = pose.get('RightArm')?.bone;
  const leftForeArm = pose.get('LeftForeArm')?.bone;
  const rightForeArm = pose.get('RightForeArm')?.bone;

  if (spine01) spine01.rotateX(breath * 0.009);
  if (spine02) {
    spine02.rotateX(breath * 0.005);
    spine02.rotateZ(Math.sin(t * 0.31 + phase * 1.4) * 0.011);
  }
  if (leftArm) leftArm.rotateZ(Math.sin(t * 0.48 + phase) * 0.013);
  if (rightArm) rightArm.rotateZ(-Math.sin(t * 0.48 + phase) * 0.013);
  if (leftForeArm) leftForeArm.rotateX(Math.sin(t * 0.6 + phase * 1.1) * 0.009);
  if (rightForeArm) rightForeArm.rotateX(-Math.sin(t * 0.6 + phase * 1.1) * 0.009);
  if (neck) neck.rotateX(Math.sin(t * 0.52 + phase) * 0.007);

  const want = lifeHeadTarget(p, playerPos, t, 15);
  p.headYaw += (want - p.headYaw) * Math.min(1, dt * 2.4);
  if (head) {
    head.rotateY(p.headYaw);
    head.rotateX(Math.sin(t * 0.9 + phase * 1.2) * 0.018);
    head.rotateZ(Math.sin(t * 0.4 + phase) * 0.012);
  }

  // The two people at the curb trade a small forearm gesture; without
  // finger bones this reads as a conversational beat rather than a wave.
  if (p.gesture && rightArm && rightForeArm && head) {
    const pulse = Math.max(0, Math.sin(t * 0.32 + phase * 1.8) - 0.72) / 0.28;
    rightArm.rotateZ(-0.14 * pulse);
    rightForeArm.rotateX(-0.46 * pulse);
    rightForeArm.rotateZ(0.08 * pulse);
    head.rotateX(-0.025 * pulse);
  }
}

function applyWalkerLife(p, dt, t, playerPos) {
  const head = p.activeHeadBone;
  if (!head) return;
  const want = lifeHeadTarget(p, playerPos, t, 9);
  p.headYaw += (want - p.headYaw) * Math.min(1, dt * 2.2);
  head.rotateY(p.headYaw);
  head.rotateX(Math.sin(t * 0.8 + p.lifePhase) * 0.011);
  const spine02 = p.activeLife?.get('Spine02')?.bone;
  if (spine02) spine02.rotateZ(Math.sin(t * 0.4 + p.lifePhase * 1.3) * 0.006);
}

export class PedestrianSystem {
  constructor({ scene, city } = {}) {
    this.scene = scene;
    this.city = city;
    this.group = new THREE.Group();
    this.group.name = 'street-pedestrians';
    this.scene.add(this.group);
    this.rnd = mulberry32(0x1987cafe);
    this.people = [];
    this.walkers = 0;
    this.standers = 0;
    this.elapsed = 0;
    this.cameraWorld = new THREE.Vector3();
    this.lodHighCount = 0;
    this.lodLowCount = 0;
    this.lod2Count = 0;
    this.culledCount = 0;
    this.templates = new Map();
    this.loaded = false;
    this.loadError = null;
    this.initPromise = null;
    this.buildPopulation();
    this.buildShadows();
  }

  /* --------------------------- population --------------------------- */

  buildPopulation() {
    const rnd = this.rnd;
    let maleSlot = 0;
    let femaleSlot = 0;
    const add = (p) => {
      const fallbackModel = p.gender === 'male'
        ? MALE_KEYS[maleSlot++ % MALE_KEYS.length]
        : FEMALE_KEYS[femaleSlot++ % FEMALE_KEYS.length];
      const model = p.model ?? fallbackModel;
      const person = {
        id: this.people.length,
        gender: p.gender,
        model,
        distance: 0,
        lodLevel: 0,
        culled: false,
        x: p.x,
        z: p.z,
        startZ: p.z,
        zMin: p.zMin ?? p.z,
        zMax: p.zMax ?? p.z,
        dir: p.dir ?? 1,
        startDir: p.dir ?? 1,
        speed: p.speed ?? (0.52 + rnd() * 0.48),
        phase: rnd() * Math.PI * 2,
        walk: !!p.walk,
        yaw: p.yaw ?? (p.dir === -1 ? Math.PI : 0),
        startYaw: p.yaw ?? (p.dir === -1 ? Math.PI : 0),
        curious: p.curious ?? rnd() < 0.46,
        lifePhase: rnd() * Math.PI * 2,
        gesture: !p.walk && ((p.pose ?? 'stand') === 'talk' || rnd() < 0.34),
        sway: 0.7 + rnd() * 0.6,
        height: p.height ?? (p.gender === 'male'
          ? 0.982 + rnd() * 0.042
          : 0.925 + rnd() * 0.045),
        width: p.width ?? (p.gender === 'male'
          ? 1.01 + rnd() * 0.04
          : 0.94 + rnd() * 0.04),
        pose: p.pose ?? 'stand',
        idleTime: 0,
        turnTimer: 0,
        headYaw: 0,
        headBone: null,
        activeHeadBone: null,
        activeLife: null,
        lifePoses: new WeakMap(),
      };
      this.people.push(person);
      if (person.walk) this.walkers += 1;
      else this.standers += 1;
    };

    // Hero block, east sidewalk: a stream of six, plus four lingering
    // by the storefronts.
    const eastZ = [-220, -204, -188, -172, -156, -142];
    for (let i = 0; i < eastZ.length; i++) {
      add({
        gender: i % 2 === 0 ? 'male' : 'female',
        x: 16.0 + rnd() * 1.15,
        z: eastZ[i],
        zMin: EAST_WALK_Z[0], zMax: EAST_WALK_Z[1],
        walk: true,
        dir: i % 3 === 1 ? -1 : 1,
        speed: 0.5 + rnd() * 0.5,
      });
    }
    for (let i = 0; i < 4; i++) {
      add({
        gender: i < 2 ? 'male' : 'female',
        x: 17.35 + rnd() * 0.30,
        z: [-214, -206, -196, -187][i],
        walk: false,
        yaw: -Math.PI / 2,
      });
    }

    // Hero block, west sidewalk.
    const westZ = [-224, -208, -191, -173];
    for (let i = 0; i < westZ.length; i++) {
      add({
        gender: i % 2 === 0 ? 'female' : 'male',
        x: -20.35 + (rnd() - 0.5) * 0.45,
        z: westZ[i],
        zMin: WEST_WALK_Z[0], zMax: WEST_WALK_Z[1],
        walk: true,
        dir: i % 2 === 0 ? 1 : -1,
        speed: 0.46 + rnd() * 0.45,
      });
    }
    for (let i = 0; i < 4; i++) {
      add({
        gender: i < 2 ? 'male' : 'female',
        x: -20.55 + (rnd() - 0.5) * 0.30,
        z: [-216, -201, -187, -170][i],
        walk: false,
        yaw: Math.PI / 2,
      });
    }

    // The couple talking by the curb, closest to the spawn.
    add({
      gender: 'male', model: 'casual-man',
      x: -16.12, z: -203.0,
      walk: false, yaw: -Math.PI / 2, pose: 'talk', curious: false,
      height: 1.0,
    });
    add({
      gender: 'female', model: 'casual-woman',
      x: -17.24, z: -203.0,
      walk: false, yaw: Math.PI / 2, pose: 'talk', curious: false,
      height: 1.0,
    });

    // Rest of the avenue: two pedestrians each side of every other block.
    const blocks = [
      [-100, -24],
      [24, 100],
      [140, 220],
    ];
    for (const [z0, z1] of blocks) {
      add({
        gender: 'male', x: 16.4, z: z0 + 12, zMin: z0, zMax: z1,
        walk: true, dir: 1, speed: 0.55 + rnd() * 0.4,
      });
      add({
        gender: 'female', x: 16.9, z: z1 - 12, zMin: z0, zMax: z1,
        walk: true, dir: -1, speed: 0.5 + rnd() * 0.4,
      });
      add({
        gender: 'female', x: -16.4, z: z0 + 16, zMin: z0, zMax: z1,
        walk: true, dir: 1, speed: 0.48 + rnd() * 0.4,
      });
      add({
        gender: 'male', x: -16.0, z: z1 - 16, zMin: z0, zMax: z1,
        walk: true, dir: -1, speed: 0.52 + rnd() * 0.4,
      });
    }
  }

  buildShadows() {
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: 0.46, depthWrite: false,
      map: makeShadowTexture(), alphaTest: 0.01,
      polygonOffset: true, polygonOffsetFactor: -1,
    });
    const geo = new THREE.CircleGeometry(0.44, 16);
    geo.rotateX(-Math.PI / 2);
    this.shadowMesh = new THREE.InstancedMesh(geo, shadowMat, this.people.length);
    this.shadowMesh.name = 'pedestrian-contact-shadows';
    this.shadowMesh.frustumCulled = false;
    this.shadowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.shadowMesh);
  }

  /* ------------------------------ loading ----------------------------- */

  async init() {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this.loadModels();
    try {
      await this.initPromise;
      this.buildCrowd();
      this.loaded = true;
    } catch (err) {
      this.loadError = err?.message || String(err);
      console.error('Pedestrian models failed to load', err);
      throw err;
    }
  }

  configureCharacterScene(scene) {
  let primaryMaterial = null;
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = false;
    obj.receiveShadow = true;
    obj.frustumCulled = true;
    // A skinned mesh keeps the bind-pose bounds; pad the sphere so animated
    // arms and legs do not disappear at the screen edge.
    obj.geometry.computeBoundingSphere();
    if (obj.geometry.boundingSphere) {
      obj.geometry.boundingSphere.radius = Math.max(1.35, obj.geometry.boundingSphere.radius);
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    if (!primaryMaterial) primaryMaterial = mats[0] || null;
    for (const mat of mats) {
      if (!mat) continue;
      mat.envMapIntensity = 0.75;
      // Character atlases pack jackets and white shirts next to each other.
      // Standard mipmaps bleed those neighbours into the cloth at distance,
      // producing white snow. Linear minification plus anisotropy keeps the
      // islands crisp without the bleed.
      for (const mapKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
        const texture = mat[mapKey];
        if (!texture) continue;
        texture.generateMipmaps = false;
        texture.minFilter = THREE.LinearFilter;
        texture.anisotropy = 8;
        texture.needsUpdate = true;
      }
      mat.needsUpdate = true;
    }
  });
  return primaryMaterial;
}

  shareCharacterMaterial(scene, material) {
  if (!material) return;
  const staleMaterials = new Set();
  scene.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (mat && mat !== material) staleMaterials.add(mat);
    }
    obj.material = material;
  });
  // LOD textures are never rendered; release their GPU copies after the
  // material is redirected to the LOD0 atlas.
  const staleTextures = new Set();
  for (const mat of staleMaterials) {
    for (const mapKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) {
      const texture = mat[mapKey];
      if (texture && texture !== material[mapKey]) staleTextures.add(texture);
    }
    mat.dispose();
  }
  for (const texture of staleTextures) texture.dispose();
}

  async loadModels() {
  const loader = new GLTFLoader();
  const results = await Promise.all(MODEL_KEYS.map(async (key) => {
    const def = MODEL_DEFS[key];
    const [gltf, lodGltf, lod2Gltf] = await Promise.all([
      loader.loadAsync(def.url),
      loader.loadAsync(def.lodUrl).catch((err) => {
        console.warn(`Pedestrian LOD1 missing for ${key}`, err);
        return null;
      }),
      loader.loadAsync(def.lod2Url).catch((err) => {
        console.warn(`Pedestrian LOD2 missing for ${key}`, err);
        return null;
      }),
    ]);
    const scene = gltf.scene;
    const material = this.configureCharacterScene(scene);
    let lodScene = lodGltf?.scene ?? null;
    if (lodScene) {
      this.configureCharacterScene(lodScene);
      this.shareCharacterMaterial(lodScene, material);
    } else {
      lodScene = scene;
    }
    let lod2Scene = lod2Gltf?.scene ?? null;
    if (lod2Scene) {
      this.configureCharacterScene(lod2Scene);
      this.shareCharacterMaterial(lod2Scene, material);
    } else {
      lod2Scene = lodScene;
    }
    const clip = gltf.animations.find((a) => /walk/i.test(a.name)) || gltf.animations[0] || null;
    const box = new THREE.Box3().setFromObject(scene);
    const lodBox = new THREE.Box3().setFromObject(lodScene);
    const lod2Box = new THREE.Box3().setFromObject(lod2Scene);
    return {
      key, scene, lodScene, lod2Scene, clip, material,
      baseHeight: Math.max(1.1, box.max.y - box.min.y),
      baseMinY: box.min.y,
      lodBaseMinY: lodBox.min.y,
      lod2BaseMinY: lod2Box.min.y,
      idleTime: clip ? findIdleTime(scene, clip) : 0,
      hasLod: !!lodGltf?.scene,
      hasLod2: !!lod2Gltf?.scene,
    };
  }));
  for (const t of results) this.templates.set(t.key, t);
}

  buildCrowd() {
    const prepareModel = (source) => {
      const obj = cloneSkeleton(source);
      obj.position.set(0, 0, 0);
      obj.rotation.set(0, 0, 0);
      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      // Sit the feet exactly on the sidewalk. The GLB already contains
      // a real skinned foot sole; this only corrects export origin drift.
      obj.position.y = -box.min.y + 0.004;
      return obj;
    };

    const settleIdleFeet = (obj, mixer, action) => {
      // Force one evaluation of the paused idle pose before reading the
      // toe joints; a plain mixer.update(0) skips paused actions.
      action.paused = false;
      mixer.update(0.0001);
      action.paused = true;
      obj.updateMatrixWorld(true);
      const contactBones = ['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot']
        .map((name) => obj.getObjectByName(name))
        .filter(Boolean);
      if (!contactBones.length) return;
      const probe = new THREE.Vector3();
      let lowest = Infinity;
      for (const bone of contactBones) {
        bone.getWorldPosition(probe);
        lowest = Math.min(lowest, probe.y);
      }
      obj.position.y -= (lowest - 0.012);
    };

    for (const p of this.people) {
      const t = this.templates.get(p.model) || this.templates.get(MALE_KEYS[0]);
      if (!t) continue;

      const obj = prepareModel(t.scene);
      const lodObj = prepareModel(t.lodScene);
      const lod2Obj = prepareModel(t.lod2Scene);
      lodObj.visible = false;
      lod2Obj.visible = false;

      const root = new THREE.Group();
      root.name = `pedestrian-${p.id}-${p.model}`;
      root.position.set(p.x, 0.02, p.z);
      root.rotation.y = p.yaw;
      root.scale.set(p.width, p.height, p.width);
      root.add(obj);
      this.group.add(root);

      p.root = root;
      p.modelObject = obj;
      p.lodObject = lodObj;
      p.lod2Object = lod2Obj;
      p.activeObject = obj;
      p.headBone = obj.getObjectByName('Head') || obj.getObjectByName('head') || null;
      p.lodLevel = 0;
      p.culled = false;
      p.distance = 0;
      if (t.clip) {
        p.mixer = new THREE.AnimationMixer(obj);
        p.action = p.mixer.clipAction(t.clip);
        p.action.play();
        p.lodMixer = new THREE.AnimationMixer(lodObj);
        p.lodAction = p.lodMixer.clipAction(t.clip);
        p.lodAction.play();
        p.lod2Mixer = new THREE.AnimationMixer(lod2Obj);
        p.lod2Action = p.lod2Mixer.clipAction(t.clip);
        p.lod2Action.play();
        const timeScale = p.walk ? (0.72 + p.speed * 0.52) : 1;
        p.action.timeScale = timeScale;
        p.lodAction.timeScale = timeScale;
        p.lod2Action.timeScale = timeScale;
        const duration = Math.max(0.001, t.clip.duration);
        const idleBase = t.idleTime ?? duration * 0.24;
        p.idleTime = Math.min(duration - 0.001, Math.max(0.001,
          idleBase + (this.rnd() - 0.5) * 0.012));
        p.action.time = p.walk ? (p.phase % duration) : p.idleTime;
        p.lodAction.time = p.action.time;
        p.lod2Action.time = p.action.time;
        p.action.paused = !p.walk;
        p.lodAction.paused = !p.walk;
        p.lod2Action.paused = !p.walk;
        p.animAccum = 0;
        if (!p.walk) {
          settleIdleFeet(obj, p.mixer, p.action);
          settleIdleFeet(lodObj, p.lodMixer, p.lodAction);
          settleIdleFeet(lod2Obj, p.lod2Mixer, p.lod2Action);
        }
      } else {
        p.mixer = null;
        p.lodMixer = null;
        p.lod2Mixer = null;
        p.action = null;
        p.lodAction = null;
        p.lod2Action = null;
        p.idleTime = 0;
      }
      // Capture the settled idle pose of every LOD. Standers get an
      // additive breathing/glance layer on top of this base each frame;
      // walkers use it only for a small spine counter-sway.
      for (const model of [obj, lodObj, lod2Obj]) {
        p.lifePoses.set(model, captureLifePose(model));
      }
      p.activeLife = p.lifePoses.get(obj) || null;
      p.activeHeadBone = obj.getObjectByName('Head') || obj.getObjectByName('head') || null;
      p.shadowObject = new THREE.Object3D();
      p.shadowObject.position.set(p.x, 0.025, p.z);
      p.shadowObject.scale.set(p.width * 0.95, 1, p.width * 0.95);
    }
    this.updateMatrices(true);
  }

  /* ---------------------------- animation ---------------------------- */

  reset() {
    for (const p of this.people) {
      p.z = p.startZ;
      p.dir = p.startDir;
      p.yaw = p.startYaw;
      p.headYaw = 0;
      p.turnTimer = 0;
      if (p.action) {
        p.action.paused = !p.walk;
        p.action.time = p.walk ? (p.phase % p.action.getClip().duration) : p.idleTime;
        p.action.timeScale = p.walk ? (0.72 + p.speed * 0.52) : 1;
      }
      if (p.lodAction) {
        p.lodAction.paused = !p.walk;
        p.lodAction.time = p.action ? p.action.time : p.idleTime;
        p.lodAction.timeScale = p.walk ? (0.72 + p.speed * 0.52) : 1;
      }
      if (p.lod2Action) {
        p.lod2Action.paused = !p.walk;
        p.lod2Action.time = p.action ? p.action.time : p.idleTime;
        p.lod2Action.timeScale = p.walk ? (0.72 + p.speed * 0.52) : 1;
      }
      p.animAccum = 0;
      p.lodLevel = 0;
      p.culled = false;
      p.distance = 0;
      if (p.modelObject) p.modelObject.visible = true;
      if (p.lodObject) p.lodObject.visible = false;
      if (p.lod2Object) p.lod2Object.visible = false;
      if (p.activeObject && p.activeObject.parent === p.root) p.root.remove(p.activeObject);
      if (p.modelObject) {
        p.root.add(p.modelObject);
        p.activeObject = p.modelObject;
        p.activeLife = p.lifePoses.get(p.modelObject) || null;
        p.activeHeadBone = p.modelObject.getObjectByName('Head') || p.modelObject.getObjectByName('head') || null;
      }
      p.headYaw = 0;
      if (p.root) {
        p.root.position.set(p.x, 0.02, p.z);
        p.root.rotation.set(0, 0, 0);
        p.root.rotation.y = p.yaw;
        p.root.visible = true;
      }
    }
    this.updateMatrices(true);
  }

  update(dt, t, playerPos, camera = null) {
    this.elapsed = t;
    if (!this.loaded) return;
    if (camera?.getWorldPosition) camera.getWorldPosition(this.cameraWorld);
    else if (playerPos) this.cameraWorld.copy(playerPos);
    else this.cameraWorld.set(0, 0, 0);

    this.lodHighCount = 0;
    this.lodLowCount = 0;
    this.lod2Count = 0;
    this.culledCount = 0;

    for (const p of this.people) {
      if (!p.root) continue;
      const previousLevel = p.lodLevel ?? 0;
      const wasCulled = !!p.culled;

      if (p.walk) {
        if (p.turnTimer > 0) {
          p.turnTimer = Math.max(0, p.turnTimer - dt);
        } else {
          p.z += p.dir * p.speed * dt;
          if (p.z > p.zMax || p.z < p.zMin) {
            p.z = Math.min(p.zMax, Math.max(p.zMin, p.z));
            p.dir *= -1;
            p.yaw = p.dir === -1 ? Math.PI : 0;
            p.turnTimer = 0.35 + this.rnd() * 0.4;
          }
        }
      }
      p.root.position.set(p.x, 0.02, p.z);
      p.root.rotation.y = p.yaw;
      if (!p.walk) {
        // A small living sway on the whole body; the skinned pose itself
        // stays in a relaxed mid-walk frame so the legs are not A-pose.
        p.root.rotation.z = Math.sin(t * 0.55 * p.sway + p.phase) * 0.008;
        p.root.position.y = 0.02 + Math.sin(t * 0.8 * p.sway + p.phase) * 0.004;
      } else {
        p.root.rotation.z = Math.sin(t * 0.9 + p.phase) * 0.004;
      }

      p.distance = p.root.position.distanceTo(this.cameraWorld);
      const cullLimit = p.culled
        ? PEDESTRIAN_CULL_DISTANCE - CULL_HYSTERESIS
        : PEDESTRIAN_CULL_DISTANCE + CULL_HYSTERESIS;
      p.culled = p.distance > cullLimit;
      p.root.visible = !p.culled;

      // Three distance bands with hysteresis. Level 0 is the 40k mesh,
      // level 1 the 8k mesh and level 2 the 2k mesh. A person already on
      // LOD2 must come closer than 64 m before LOD1 is restored, and a
      // high-detail person must pass 25 m before dropping out of LOD0.
      let level;
      if (p.distance <= (previousLevel === 0 ? LOD_HIGH_DISTANCE + LOD_HIGH_HYSTERESIS : LOD_HIGH_DISTANCE - LOD_HIGH_HYSTERESIS)) {
        level = 0;
      } else if (p.distance <= (previousLevel === 2 ? LOD_MID_DISTANCE - LOD_MID_HYSTERESIS : LOD_MID_DISTANCE + LOD_MID_HYSTERESIS)) {
        level = 1;
      } else {
        level = 2;
      }
      p.lodLevel = level;
      if (p.modelObject) p.modelObject.visible = level === 0;
      if (p.lodObject) p.lodObject.visible = level === 1;
      if (p.lod2Object) p.lod2Object.visible = level === 2;

      // Only the active LOD is parented into the scene graph. Detaching the
      // two inactive skinned meshes avoids per-frame world/skeleton walks
      // over 64 extra objects; switching is infrequent and cheap.
      const activeObject = level === 0 ? p.modelObject : level === 1 ? p.lodObject : p.lod2Object;
      if (activeObject && p.activeObject !== activeObject) {
        if (p.activeObject && p.activeObject.parent === p.root) p.root.remove(p.activeObject);
        p.root.add(activeObject);
        activeObject.visible = true;
        activeObject.updateMatrixWorld(true);
        p.activeObject = activeObject;
        p.activeLife = p.lifePoses.get(activeObject) || null;
        p.activeHeadBone = activeObject.getObjectByName('Head') || activeObject.getObjectByName('head') || null;
      }

      if (p.culled) {
        this.culledCount += 1;
      } else if (level === 0) {
        this.lodHighCount += 1;
      } else if (level === 1) {
        this.lodLowCount += 1;
      } else {
        this.lod2Count += 1;
      }

      if (!p.culled && p.mixer) {
        const mixer = level === 0 ? p.mixer : level === 1 ? p.lodMixer : p.lod2Mixer;
        const action = level === 0 ? p.action : level === 1 ? p.lodAction : p.lod2Action;
        const interval = level === 0 ? 0 : level === 1 ? LOD1_INTERVAL : LOD2_INTERVAL;
        const switched = level !== previousLevel || (wasCulled && !p.culled);
        let mixerUpdated = false;
        if (mixer) {
          if (interval === 0) {
            mixer.update(dt);
            mixerUpdated = true;
          } else {
            p.animAccum = Math.min(interval * 2, (p.animAccum || 0) + dt);
            if (switched) p.animAccum = interval;
            if (p.animAccum >= interval) {
              mixer.update(p.animAccum);
              p.animAccum = 0;
              mixerUpdated = true;
            }
          }
        }
        // The inactive LODs stay at the active clip time so a swap starts
        // from the identical pose; they are not evaluated every frame.
        const activeTime = action?.time ?? 0;
        if (p.action && p.action !== action) p.action.time = activeTime;
        if (p.lodAction && p.lodAction !== action) p.lodAction.time = activeTime;
        if (p.lod2Action && p.lod2Action !== action) p.lod2Action.time = activeTime;

        // Alive layer: standers get additive breathing, weight shift and a
        // conversational glance on top of their settled frame; walkers get a
        // subtle head/spine counter-motion after each mixer evaluation.
        if (!p.walk) {
          applyStanderLife(p, dt, t, playerPos);
        } else if (mixerUpdated) {
          applyWalkerLife(p, dt, t, playerPos);
        }
      }

      if (p.shadowObject) {
        p.shadowObject.position.set(p.x, 0.025, p.z);
        const shadowScale = p.root.visible ? p.width * 0.95 : 0;
        p.shadowObject.scale.set(shadowScale, 1, shadowScale);
      }
    }
    this.updateMatrices();
  }

  updateMatrices(force = false) {
    if (!this.shadowMesh) return;
    for (const p of this.people) {
      if (!p.shadowObject) continue;
      p.shadowObject.updateMatrixWorld(true);
      this.shadowMesh.setMatrixAt(p.id, p.shadowObject.matrixWorld);
    }
    this.shadowMesh.instanceMatrix.needsUpdate = true;
    if (force) this.shadowMesh.instanceMatrix.needsUpdate = true;
  }

  diagnostics() {
    const male = this.people.filter((p) => p.gender === 'male').length;
    const female = this.people.length - male;
    return {
      count: this.people.length,
      male,
      female,
      walkers: this.walkers,
      standers: this.standers,
      models: this.templates.size,
      lodModels: [...this.templates.values()].filter((t) => t.hasLod).length,
      lod2Models: [...this.templates.values()].filter((t) => t.hasLod2).length,
      skinnedMeshes: this.people.filter((p) => p.modelObject).length,
      lodMeshes: this.people.filter((p) => p.lodObject).length,
      lod2Meshes: this.people.filter((p) => p.lod2Object).length,
      animations: this.people.filter((p) => p.action).length,
      lodAnimations: this.people.filter((p) => p.lodAction).length,
      lod2Animations: this.people.filter((p) => p.lod2Action).length,
      lodHigh: this.lodHighCount,
      lodLow: this.lodLowCount,
      lod2: this.lod2Count,
      culled: this.culledCount,
      loaded: this.loaded,
      loadError: this.loadError,
    };
  }
}
