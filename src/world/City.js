import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  makeWindowTexture, makeSignTexture, makeAsphaltTexture, makeSidewalkTexture,
  makeSandTexture, makeGlowSprite, neonMaterial, NEON,
} from './Neon.js';
import { buildHeroBlock } from './HeroBlock.js';

/* ------------------------------------------------------------------
   NEON VICE city generator.
   A 600 x 600 m grid of art-deco blocks on a sunset coast. Geometry is
   merged into a handful of draw calls; every building also registers a
   static box collider for the player controller.
------------------------------------------------------------------- */

const ROADS = [-240, -120, 0, 120, 240];
const BLOCKS = [-180, -60, 60, 180];

const DISTRICTS = [
  { id: 'docks', name: '码头区', tag: 'DOCKS', pos: [-180, -180], color: NEON.cyan },
  { id: 'finance', name: '金融区', tag: 'FINANCE', pos: [60, -180], color: NEON.violet },
  { id: 'harbor', name: '南港', tag: 'HARBOR', pos: [180, -180], color: NEON.red },
  { id: 'oldtown', name: '旧城区', tag: 'OLD TOWN', pos: [-180, 60], color: NEON.mint },
  { id: 'neon', name: '霓虹广场', tag: 'NEON PLAZA', pos: [-60, 60], color: NEON.magenta },
  { id: 'club', name: '俱乐部区', tag: 'CLUB VICE', pos: [180, 82], color: NEON.amber },
];

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function scaleBoxUV(geo, w, h, d) {
  const uv = geo.attributes.uv;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 verts each)
  const faceW = [d, d, w, w, w, w];
  const faceH = [h, h, d, d, h, h];
  for (let i = 0; i < uv.count; i++) {
    const f = Math.floor(i / 4);
    const u = uv.getX(i) * (faceW[f] / 17);
    const v = uv.getY(i) * (faceH[f] / 22);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

function boxGeo(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  scaleBoxUV(g, w, h, d);
  g.translate(x, y, z);
  return g;
}

function mergeInto(scene, geoms, material, opts = {}) {
  if (!geoms.length) return null;
  const merged = mergeGeometries(geoms, false);
  if (!merged) return null;
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  mesh.name = opts.name || 'merged';
  scene.add(mesh);
  return mesh;
}

export function buildCity(scene, renderer) {
  const root = new THREE.Group();
  root.name = 'city';
  scene.add(root);

  const rnd = mulberry32(19870812);
  const colliders = [];
  const signs = [];
  const neonByColor = new Map();
  const buildingGeoms = [[], [], [], []];
  const roofGeoms = [];
  const sidewalkGeoms = [];
  const laneGeoms = [];
  const crossGeoms = [];
  const palmSpots = [];
  const lampSpots = [];

  /* ---------------- sky ---------------- */
  const skyUniforms = {
    uTop: { value: new THREE.Color(0x120a2c) },
    uMid: { value: new THREE.Color(0x5a1d78) },
    uHorizon: { value: new THREE.Color(0xff7a63) },
    uSunDir: { value: new THREE.Vector3(-1, 0.12, 0.18).normalize() },
    uSunColor: { value: new THREE.Color(0xffcf8a) },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 40, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: /* glsl */`
        varying vec3 vDir;
        uniform vec3 uTop, uMid, uHorizon, uSunDir, uSunColor;
        void main(){
          float h = clamp(vDir.y, -0.2, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.32, h));
          col = mix(col, uTop, smoothstep(0.28, 0.85, h));
          float sun = max(dot(normalize(vDir), uSunDir), 0.0);
          col += uSunColor * pow(sun, 220.0) * 4.0;
          col += uSunColor * pow(sun, 18.0) * 0.24;
          // faint magenta haze band
          col += vec3(0.28, 0.03, 0.2) * exp(-abs(h) * 10.0) * 0.22;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  sky.frustumCulled = false;
  scene.add(sky);

  // sun disc
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(58, 40),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.55, 0.28).multiplyScalar(2.6), toneMapped: false, fog: false }),
  );
  sun.position.copy(skyUniforms.uSunDir.value).multiplyScalar(1250);
  sun.lookAt(0, 0, 0);
  scene.add(sun);

  /* ---------------- ground ---------------- */
  const asphaltTex = makeAsphaltTexture();
  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 1200, 1, 1),
    new THREE.MeshPhysicalMaterial({
      map: asphaltTex, bumpMap: asphaltTex, bumpScale: 0.018,
      color: 0x8b839f, roughness: 0.48, metalness: 0.18,
      clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 1.25,
      emissive: 0x1a1426, emissiveIntensity: 0.45,
    }),
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.receiveShadow = true;
  asphalt.name = 'asphalt';
  root.add(asphalt);

  // sidewalk slabs for every inner block
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: makeSidewalkTexture(), color: 0x9b93b0, roughness: 0.72, metalness: 0.08,
  });
  for (let i = 0; i < ROADS.length - 1; i++) {
    for (let j = 0; j < ROADS.length - 1; j++) {
      const x0 = ROADS[i] + (ROADS[i] === 0 ? 13 : 9) + 0.2;
      const x1 = ROADS[i + 1] - (ROADS[i + 1] === 0 ? 13 : 9) - 0.2;
      const z0 = ROADS[j] + (ROADS[j] === 0 ? 13 : 9) + 0.2;
      const z1 = ROADS[j + 1] - (ROADS[j + 1] === 0 ? 13 : 9) - 0.2;
      const w = x1 - x0;
      const d = z1 - z0;
      if (w <= 0 || d <= 0) continue;
      const g = new THREE.PlaneGeometry(w, d);
      g.rotateX(-Math.PI / 2);
      g.translate((x0 + x1) / 2, 0.035, (z0 + z1) / 2);
      // tile UV
      const uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 12, uv.getY(k) * d / 12);
      sidewalkGeoms.push(g);
    }
  }
  mergeInto(root, sidewalkGeoms, sidewalkMat, { castShadow: false, name: 'sidewalks' });

  // outer west beach strip
  const sandTex = makeSandTexture();
  const beach = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 720),
    new THREE.MeshStandardMaterial({ map: sandTex, color: 0xb08c92, roughness: 0.95 }),
  );
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(-322, 0.015, 0);
  beach.receiveShadow = true;
  root.add(beach);

  /* ---------------- ocean ---------------- */
  const waterUniforms = { uTime: { value: 0 } };
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(760, 900, 1, 1),
    new THREE.ShaderMaterial({
      uniforms: waterUniforms,
      transparent: false,
      vertexShader: /* glsl */`
        varying vec2 vUv;
        void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
      `,
      fragmentShader: /* glsl */`
        varying vec2 vUv;
        uniform float uTime;
        void main(){
          vec2 p = vUv;
          float near = smoothstep(0.0, 0.22, p.x);
          vec3 deep = vec3(0.035, 0.02, 0.10);
          vec3 shore = vec3(0.32, 0.10, 0.36);
          vec3 col = mix(shore, deep, near);
          float bands = sin((p.y * 180.0) + uTime * 1.4 + sin(p.x * 24.0) * 2.0);
          float glint = smoothstep(0.72, 1.0, bands) * (1.0 - near) * 0.35;
          col += vec3(1.0, 0.45, 0.30) * glint;
          float shimmer = pow(max(0.0, sin(p.y * 70.0 + uTime * 0.8)), 24.0) * 0.10;
          col += vec3(0.95, 0.42, 0.55) * shimmer * smoothstep(0.9, 0.4, p.x);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(-680, -0.35, 0);
  root.add(water);

  // foam line along the shoreline
  const foam = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 720),
    new THREE.MeshBasicMaterial({ color: 0xffd9e6, transparent: true, opacity: 0.35, toneMapped: false }),
  );
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(-303, 0.02, 0);
  root.add(foam);

  /* ---------------- buildings ---------------- */
  const windowTexes = [0, 1, 2, 3].map((v) => makeWindowTexture(v));
  const buildingMats = windowTexes.map((tex) => new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.9,
    color: 0xa39ab8,
    roughness: 0.55,
    metalness: 0.18,
  }));
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x171325, roughness: 0.85, metalness: 0.2 });

  const signTexts = [
    ['VICE', '俱乐部 · CLUB', '#ff3f9e'],
    ['NEON', '霓虹罪恶城', '#2ce7ff'],
    ['HOTEL', 'PALMS · 24H', '#ffb45c'],
    ['OCEAN', 'OCEAN DRIVE', '#5affd0'],
    ['夜行', 'NIGHT RUN', '#a66bff'],
    ['当铺', 'PAWN · CASH', '#ffcf6a'],
    ['LOVE', 'MOTEL', '#ff3f9e'],
    ['88', 'CLUB 88', '#2ce7ff'],
    ['霓虹', 'NEON VICE', '#ff4fa3'],
    ['SURF', 'SURF SHOP', '#5affd0'],
    ['TAXI', '24 HOUR', '#ffb45c'],
    ['酒吧', 'BAR · VICE', '#a66bff'],
  ];
  const signTexCache = new Map();

  function addSignTexture(text, sub, color, vertical) {
    const key = `${text}|${sub}|${color}|${vertical}`;
    if (!signTexCache.has(key)) {
      signTexCache.set(key, makeSignTexture(text, { sub, color, vertical }));
    }
    return signTexCache.get(key);
  }

  function addNeonLine(w, h, d, x, y, z, color) {
    if (!neonByColor.has(color)) neonByColor.set(color, []);
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    neonByColor.get(color).push(g);
  }

  function addSign(text, sub, color, vertical, x, y, z, ry, sw, sh) {
    const tex = addSignTexture(text, sub, color, vertical);
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, toneMapped: false,
      color: new THREE.Color(1.9, 1.9, 1.9), side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.renderOrder = 5;
    root.add(mesh);
    signs.push(mesh);
  }

  function makeBuilding(cx, cz, w, d, h, opts = {}) {
    const variant = Math.floor(rnd() * 4);
    const baseH = h * (opts.baseRatio ?? 0.64);
    const topH = h - baseH;
    buildingGeoms[variant].push(boxGeo(w, baseH, d, cx, baseH / 2, cz));
    // roof cap of the base
    roofGeoms.push(boxGeo(w + 0.3, 0.35, d + 0.3, cx, baseH + 0.15, cz));
    if (topH > 1.2) {
      const tw = w * (opts.setback ?? 0.68);
      const td = d * (opts.setback ?? 0.68);
      buildingGeoms[variant].push(boxGeo(tw, topH, td, cx, baseH + topH / 2, cz));
      roofGeoms.push(boxGeo(tw + 0.3, 0.35, td + 0.3, cx, h + 0.15, cz));
      // crown neon
      const c = opts.neon ?? [NEON.cyan, NEON.magenta, NEON.amber, NEON.violet][Math.floor(rnd() * 4)];
      addNeonLine(tw + 0.8, 0.16, 0.16, cx, h + 0.2, cz - td / 2, c);
      addNeonLine(tw + 0.8, 0.16, 0.16, cx, h + 0.2, cz + td / 2, c);
      addNeonLine(0.16, 0.16, td + 0.8, cx - tw / 2, h + 0.2, cz, c);
      addNeonLine(0.16, 0.16, td + 0.8, cx + tw / 2, h + 0.2, cz, c);
    }
    // vertical trim on a corner
    if (rnd() > 0.45) {
      const c = [NEON.magenta, NEON.cyan, NEON.violet][Math.floor(rnd() * 3)];
      addNeonLine(0.18, baseH * 0.9, 0.18, cx + w / 2 - 0.1, baseH * 0.45, cz + d / 2 - 0.1, c);
    }
    // storefront neon band wrapping the base — reads at street level
    if (h > 10) {
      const c = opts.neon ?? [NEON.cyan, NEON.magenta, NEON.amber, NEON.violet][variant];
      const by = Math.min(3.6, baseH * 0.42);
      addNeonLine(w + 0.34, 0.1, 0.12, cx, by, cz + d / 2, c);
      addNeonLine(w + 0.34, 0.1, 0.12, cx, by, cz - d / 2, c);
      addNeonLine(0.12, 0.1, d + 0.34, cx - w / 2, by, cz, c);
      addNeonLine(0.12, 0.1, d + 0.34, cx + w / 2, by, cz, c);
    }
    colliders.push({
      motion: 'static',
      shape: {
        kind: 'box',
        halfExtents: new THREE.Vector3(w / 2, baseH / 2, d / 2),
        position: new THREE.Vector3(cx, baseH / 2, cz),
      },
    });
    return { cx, cz, w, d, h, baseH, variant };
  }

  const buildingRecords = [];

  // landmark: hotel tower
  function hotelLandmark(cx, cz) {
    const b = makeBuilding(cx, cz, 26, 26, 58, { baseRatio: 0.45, setback: 0.66, neon: NEON.amber });
    // spire
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 2.2, 20, 8), roofMat);
    spire.position.set(cx, 58 + 10, cz);
    spire.castShadow = true;
    root.add(spire);
    const crown = new THREE.Mesh(new THREE.TorusGeometry(7, 0.25, 6, 32), neonMaterial(NEON.amber, 2.6));
    crown.rotation.x = Math.PI / 2;
    crown.position.set(cx, 59, cz);
    root.add(crown);
    addSign('PALMS', 'HOTEL · NEON', '#ffb45c', false, cx, 21, cz + 13.5, 0, 18, 7.2);
    addSign('HOTEL', '', '#ffcf6a', true, cx - 13.3, 18, cz, -Math.PI / 2, 4.5, 14);
    buildingRecords.push(b);
  }

  hotelLandmark(-60, -188);

  // club VICE landmark
  function clubLandmark(cx, cz) {
    const w = 46, d = 26, h = 17;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshStandardMaterial({ color: 0x2a1030, roughness: 0.5, metalness: 0.35, emissive: 0x1c0620, emissiveIntensity: 0.6 }),
    );
    body.position.set(cx, h / 2, cz);
    body.castShadow = body.receiveShadow = true;
    root.add(body);
    // stepped roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 4, d * 0.8), roofMat);
    roof.position.set(cx, h + 2, cz);
    roof.castShadow = true;
    root.add(roof);
    addNeonLine(w + 0.4, 0.2, 0.2, cx, h - 0.2, cz + d / 2, NEON.magenta);
    addNeonLine(w + 0.4, 0.2, 0.2, cx, h - 0.2, cz - d / 2, NEON.cyan);
    // giant VICE sign
    addSign('VICE', 'CLUB · NEON VICE', '#ff3f9e', false, cx, 11.5, cz + d / 2 + 0.6, 0, 32, 11);
    // side vertical sign
    addSign('俱乐部', '', '#2ce7ff', true, cx - w / 2 - 0.6, 12, cz, -Math.PI / 2, 5, 12);
    colliders.push({
      motion: 'static',
      shape: { kind: 'box', halfExtents: new THREE.Vector3(w / 2, h / 2, d / 2), position: new THREE.Vector3(cx, h / 2, cz) },
    });
    // dance floor
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(15, 40),
      new THREE.MeshStandardMaterial({ color: 0x3a1440, roughness: 0.3, metalness: 0.6, emissive: 0x2a0630, emissiveIntensity: 1.0 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.06, cz + 20);
    root.add(floor);
    const ring = new THREE.Mesh(new THREE.RingGeometry(14.6, 15.4, 48), neonMaterial(NEON.magenta, 2.2, { transparent: true, additive: true, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cx, 0.07, cz + 20);
    root.add(ring);
    // neon palm pair in front
    palmSpots.push([cx - 20, cz + 34, 1.1], [cx + 20, cz + 34, 1.1]);
  }
  clubLandmark(180, 30);

  // ten remaining blocks with ordinary buildings
  const reserved = new Set(['-180,-180', '60,-180', '180,-180', '-180,60', '-60,60', '180,60', '-60,-180']);

  function blockRange(center) {
    if (center === -180) return [-227, -133];
    if (center === -60) return [-107, -17];
    if (center === 60) return [17, 107];
    if (center === 180) return [133, 227];
    return [center - 45, center + 45];
  }

  for (const bx of BLOCKS) {
    for (const bz of BLOCKS) {
      if (reserved.has(`${bx},${bz}`)) continue;
      const [x0, x1] = blockRange(bx);
      const [z0, z1] = blockRange(bz);
      const inner = 6;
      const spanX = x1 - x0 - inner * 2;
      const spanZ = z1 - z0 - inner * 2;
      const nx = 2, nz = 2;
      const lotW = (spanX - 7) / nx;
      const lotD = (spanZ - 7) / nz;
      for (let ix = 0; ix < nx; ix++) {
        for (let iz = 0; iz < nz; iz++) {
          if (rnd() < 0.16) continue;
          const lx = x0 + inner + lotW * (ix + 0.5) + ix * 7;
          const lz = z0 + inner + lotD * (iz + 0.5) + iz * 7;
          const dist = Math.hypot(lx, lz);
          const tall = Math.max(0.2, 1 - dist / 360);
          const w = lotW * (0.74 + rnd() * 0.2);
          const d = lotD * (0.74 + rnd() * 0.2);
          const h = 8 + tall * 30 + rnd() * 18;
          const b = makeBuilding(lx, lz, w, d, h);
          buildingRecords.push(b);
        }
      }
    }
  }

  // merged buildings
  buildingGeoms.forEach((geoms, i) => mergeInto(root, geoms, buildingMats[i], { name: `buildings${i}` }));
  mergeInto(root, roofGeoms, roofMat, { name: 'roofs' });
  // neon lines
  for (const [color, geoms] of neonByColor) {
    mergeInto(root, geoms, neonMaterial(color, 2.9), { castShadow: false, receiveShadow: false, name: 'neon-lines' });
  }

  /* ---------------- neon signs on buildings ---------------- */
  let signBudget = 30;
  for (const b of buildingRecords) {
    if (signBudget <= 0) break;
    if (b.h < 9) continue;
    if (Math.hypot(b.cx, b.cz) > 240) continue;
    if (rnd() > 0.62) continue;
    const t = signTexts[Math.floor(rnd() * signTexts.length)];
    const vertical = rnd() < 0.42;
    const face = rnd() < 0.55 ? 'x' : 'z';
    const dir = rnd() < 0.5 ? 1 : -1;
    const sw = vertical ? 4.4 : 14;
    const sh = vertical ? 13 : 5.6;
    const y = Math.min(b.baseH - 2, 5 + rnd() * 14);
    if (face === 'z') {
      addSign(t[0], t[1], t[2], vertical, b.cx, y, b.cz + dir * (b.d / 2 + 0.7), dir > 0 ? 0 : Math.PI, sw, sh);
    } else {
      addSign(t[0], t[1], t[2], vertical, b.cx + dir * (b.w / 2 + 0.7), y, b.cz, dir > 0 ? Math.PI / 2 : -Math.PI / 2, sw, sh);
    }
    signBudget--;
  }
  // one big roof billboard
  addSign('NEON VICE', 'OCEAN DRIVE · 1987', '#ff3f9e', false, -60, 63, -174, 0, 30, 10);
  addSign('霓虹', '罪恶城', '#2ce7ff', true, 54, 33, -192, 0, 6, 16);

  // hand-detailed spawn block: street-front facades, props, wet road
  buildHeroBlock(root, { colliders });

  /* ---------------- plaza floors ---------------- */
  const plazaGroup = new THREE.Group();
  root.add(plazaGroup);
  for (const d of DISTRICTS) {
    const [x, z] = d.pos;
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(17, 48),
      new THREE.MeshStandardMaterial({ color: 0x1a1426, roughness: 0.35, metalness: 0.5 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(x, 0.05, z);
    floor.receiveShadow = true;
    plazaGroup.add(floor);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(16.65, 17.0, 64),
      neonMaterial(d.color, 1.15, { transparent: true, additive: true, side: THREE.DoubleSide, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.07, z);
    plazaGroup.add(ring);

    // bollards
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const bx = x + Math.cos(a) * 14.5;
      const bz = z + Math.sin(a) * 14.5;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 8), new THREE.MeshStandardMaterial({ color: 0x24202e, roughness: 0.4, metalness: 0.7 }));
      b.position.set(bx, 0.55, bz);
      b.castShadow = true;
      plazaGroup.add(b);
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), neonMaterial(d.color, 2.4));
      tip.position.set(bx, 1.14, bz);
      plazaGroup.add(tip);
    }
  }

  /* ---------------- road markings ---------------- */
  const markMat = new THREE.MeshStandardMaterial({ color: 0xc9b58e, roughness: 0.72, metalness: 0.05, emissive: 0x2a1c08, emissiveIntensity: 0.35 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xd4d0e2, roughness: 0.7, metalness: 0.05, transparent: true, opacity: 0.6 });
  const laneMarks = [];
  const crossMarks = [];
  function mark(w, d, x, z) {
    const g = new THREE.PlaneGeometry(w, d);
    g.rotateX(-Math.PI / 2);
    g.translate(x, 0.055, z);
    laneMarks.push(g);
  }
  // main avenue double center line
  for (let z = -315; z < 315; z += 8) {
    mark(0.22, 4.6, -0.55, z);
    mark(0.22, 4.6, 0.55, z);
  }
  // lane dividers
  for (let z = -315; z < 315; z += 12) {
    mark(0.14, 6.2, -7.2, z);
    mark(0.14, 6.2, 7.2, z);
  }
  // cross street center dashes
  for (const z of [-240, -120, 120, 240]) {
    for (let x = -315; x < 315; x += 10) {
      if (Math.abs(x) < 20) continue;
      mark(5.4, 0.18, x, z);
    }
  }
  mergeInto(root, laneMarks, markMat, { castShadow: false, receiveShadow: false, name: 'lane-marks' });

  // crosswalks at every central intersection
  for (const x of ROADS) {
    for (const z of ROADS) {
      const half = x === 0 ? 13 : 9;
      for (let i = -3; i <= 3; i++) {
        const g = new THREE.PlaneGeometry(1.0, Math.min(24, half * 2 - 2));
        g.rotateX(-Math.PI / 2);
        g.rotateY(Math.PI / 2);
        g.translate(x + i * 2.4, 0.06, z);
        crossMarks.push(g);
        const g2 = new THREE.PlaneGeometry(1.0, Math.min(24, half * 2 - 2));
        g2.rotateX(-Math.PI / 2);
        g2.rotateY(Math.PI / 2);
        g2.translate(x, 0.061, z + i * 2.4);
        crossMarks.push(g2);
      }
    }
  }
  mergeInto(root, crossMarks, whiteMat, { castShadow: false, receiveShadow: false, name: 'crosswalks' });

  /* ---------------- palms & lamps ---------------- */
  // palm positions along the avenue + beach + plazas
  for (let z = -290; z <= 290; z += 34) {
    palmSpots.push([-18.5, z, 0.9 + rnd() * 0.25]);
    palmSpots.push([18.5, z + 17, 0.9 + rnd() * 0.25]);
  }
  for (let z = -330; z <= 330; z += 26) {
    palmSpots.push([-314 + rnd() * 8, z, 1.1 + rnd() * 0.4]);
    palmSpots.push([-338 + rnd() * 10, z + 13, 1.0 + rnd() * 0.4]);
  }

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2b2e, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1f5a4a, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide });
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.37, 6.2, 7);
  trunkGeo.translate(0, 3.1, 0);
  const frondGeo = (() => {
    const geoms = [];
    for (let i = 0; i < 7; i++) {
      const g = new THREE.ConeGeometry(0.42, 4.4, 4, 1, true);
      g.scale(1, 1, 0.18);
      g.translate(0, 2.2, 0);
      g.rotateX(Math.PI / 2);
      g.rotateY((i / 7) * Math.PI * 2 + 0.3);
      g.rotateZ(-0.22);
      g.translate(0, 6.1, 0);
      geoms.push(g);
    }
    return mergeGeometries(geoms, false);
  })();

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmSpots.length);
  const fronds = new THREE.InstancedMesh(frondGeo, leafMat, palmSpots.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  palmSpots.forEach((p, i) => {
    q.setFromEuler(new THREE.Euler(0, rnd() * Math.PI * 2, 0));
    m4.compose(new THREE.Vector3(p[0], 0, p[1]), q, new THREE.Vector3(p[2], p[2], p[2]));
    trunks.setMatrixAt(i, m4);
    fronds.setMatrixAt(i, m4);
  });
  trunks.castShadow = trunks.receiveShadow = true;
  fronds.castShadow = true;
  root.add(trunks, fronds);

  // lamps along main avenue. The west side is skipped across the hero block:
  // that stretch already has its own modelled street lamp and storefront light,
  // and a second pole there would visually clutter the close-up spawn framing.
  for (let z = -290; z <= 290; z += 42) {
    const inHeroBlock = z > -235 && z < -135;
    if (!inHeroBlock) lampSpots.push([-14.8, z]);
    lampSpots.push([14.8, z + 21]);
  }
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.12, 7.2, 6);
  poleGeo.translate(0, 3.6, 0);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x191624, roughness: 0.5, metalness: 0.7 });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampSpots.length);
  const lampGeo = new THREE.SphereGeometry(0.34, 8, 6);
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.65, 0.32).multiplyScalar(2.8), toneMapped: false });
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, lampSpots.length);
  lampSpots.forEach((p, i) => {
    m4.makeTranslation(p[0], 0, p[1]);
    poles.setMatrixAt(i, m4);
    m4.makeTranslation(p[0], 7.3, p[1]);
    lamps.setMatrixAt(i, m4);
  });
  poles.castShadow = true;
  root.add(poles, lamps);

  // warm pools of light under every lamp (cheap, instanced additive planes)
  const poolGeo = new THREE.PlaneGeometry(22, 22);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: makeGlowSprite('#ffb45c', 128),
    transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false,
  });
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, lampSpots.length);
  lampSpots.forEach((p, i) => {
    m4.makeTranslation(p[0], 0.045, p[1]);
    pools.setMatrixAt(i, m4);
  });
  pools.renderOrder = 1;
  root.add(pools);

  /* ---------------- pier + ferris wheel ---------------- */
  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(105, 0.35, 26),
    new THREE.MeshStandardMaterial({ color: 0x33222c, roughness: 0.8 }),
  );
  pier.position.set(-352, 0.05, 92);
  pier.receiveShadow = true;
  root.add(pier);
  const pierRailMat = new THREE.MeshStandardMaterial({ color: 0x201820, roughness: 0.5, metalness: 0.6 });
  for (const zz of [79.5, 104.5]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(105, 0.12, 0.12), pierRailMat);
    rail.position.set(-352, 1.1, zz);
    root.add(rail);
    for (let x = -300; x <= -404; x -= 8) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), pierRailMat);
      post.position.set(x, 0.55, zz);
      root.add(post);
    }
  }

  const wheel = new THREE.Group();
  wheel.position.set(-368, 20, 92);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x241a30, roughness: 0.4, metalness: 0.7 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(16, 0.35, 8, 64), wheelMat);
  wheel.add(ring);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.16, 6, 64), neonMaterial(NEON.magenta, 2.2));
  wheel.add(innerRing);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 16, 5), wheelMat);
    spoke.position.set(0, 8, 0);
    spoke.rotation.z = a;
    wheel.add(spoke);
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 1.3), new THREE.MeshStandardMaterial({ color: [0xff3f9e, 0x2ce7ff, 0xffb45c][i % 3], emissive: [0x551029, 0x06303a, 0x3a2408][i % 3], emissiveIntensity: 1.2, roughness: 0.4 }));
    gondola.position.set(Math.cos(a) * 16, Math.sin(a) * 16, 0);
    wheel.add(gondola);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 1.2, 16), wheelMat);
  hub.rotation.x = Math.PI / 2;
  wheel.add(hub);
  root.add(wheel);

  // pier entry arch
  const arch = new THREE.Mesh(new THREE.TorusGeometry(9, 0.35, 8, 32, Math.PI), neonMaterial(NEON.cyan, 2.6));
  arch.position.set(-300, 0.1, 92);
  arch.rotation.y = 0;
  arch.rotation.z = 0;
  root.add(arch);

  /* ---------------- lighthouse ---------------- */
  const lighthouse = new THREE.Group();
  lighthouse.position.set(-350, 0, -120);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.4, 20, 12), new THREE.MeshStandardMaterial({ color: 0xcfc6d6, roughness: 0.6, emissive: 0x1a1020, emissiveIntensity: 0.5 }));
  tower.position.y = 10;
  tower.castShadow = true;
  lighthouse.add(tower);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 3, 12, 1, true), neonMaterial(NEON.red, 1.8));
  stripe.position.y = 13;
  lighthouse.add(stripe);
  const lampRoom = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.4, 10), neonMaterial(NEON.amber, 3.2));
  lampRoom.position.y = 21;
  lighthouse.add(lampRoom);
  root.add(lighthouse);

  /* ---------------- distant skyline ---------------- */
  const distantGeoms = [];
  for (let i = 0; i < 34; i++) {
    const x = 330 + rnd() * 130;
    const z = -380 + rnd() * 760;
    const w = 14 + rnd() * 30;
    const h = 22 + rnd() * 70;
    const d = 14 + rnd() * 30;
    distantGeoms.push(boxGeo(w, h, d, x, h / 2, z));
  }
  const distantMat = new THREE.MeshStandardMaterial({
    map: windowTexes[2], emissiveMap: windowTexes[2], emissive: 0xffffff, emissiveIntensity: 0.4,
    color: 0x4a4560, roughness: 0.8,
  });
  mergeInto(root, distantGeoms, distantMat, { castShadow: false, receiveShadow: false, name: 'skyline' });

  /* ---------------- traffic + car spots ---------------- */
  const carSpots = [
    { x: -10.5, z: -256, ry: 0, color: 0xff3f9e },
    { x: 10.5, z: -196, ry: Math.PI, color: 0x2ce7ff },
    { x: -10.5, z: -86, ry: 0, color: 0xffb45c },
    { x: 10.5, z: 26, ry: Math.PI, color: 0x5affd0 },
    { x: -10.5, z: 140, ry: 0, color: 0xa66bff },
    { x: 10.5, z: 246, ry: Math.PI, color: 0xff4056 },
    { x: 188, z: 74, ry: Math.PI / 2, color: 0xffcf6a },
  ];

  const trafficRoutes = [
    { axis: 'z', lane: -6.2, from: -330, to: 330, speed: 9, dir: 1 },
    { axis: 'z', lane: 6.2, from: 330, to: -330, speed: 8, dir: -1 },
    { axis: 'x', lane: -240, offset: -3.9, from: 330, to: -330, speed: 7, dir: -1 },
    { axis: 'x', lane: 240, offset: 3.9, from: -330, to: 330, speed: 8, dir: 1 },
    { axis: 'x', lane: 120, offset: -3.9, from: 330, to: -330, speed: 7, dir: -1 },
  ];

  /* ---------------- chips ---------------- */
  const chipSpots = [
    [-17, -240], [17, -160], [-17, -40], [17, 60], [-17, 170], [17, 300],
    [-64, 64], [66, -176], [-176, 64], [176, -176],
    [-180, 40], [180, 88], [-350, 92], [-320, -120], [-60, -260], [90, -240],
  ];
  // keep only positions away from buildings (sidewalk/plaza/beach)
  const chips = chipSpots.map(([x, z]) => new THREE.Vector3(x, 0, z));

  /* ---------------- lights ---------------- */
  const sunLight = new THREE.DirectionalLight(0xffa070, 3.2);
  sunLight.position.set(-120, 90, 40);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  const sc = sunLight.shadow.camera;
  sc.left = -120; sc.right = 120; sc.top = 120; sc.bottom = -120; sc.near = 1; sc.far = 420;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.4;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemi = new THREE.HemisphereLight(0xb09ad8, 0x2a1c26, 2.3);
  scene.add(hemi);
  const fill = new THREE.DirectionalLight(0x4f7dff, 0.6);
  fill.position.set(80, 40, -60);
  scene.add(fill);

  // a couple of local neon pools (kept far apart to save shading cost)
  const clubLight = new THREE.PointLight(0xff3f9e, 90, 55, 2);
  clubLight.position.set(180, 6, 60);
  scene.add(clubLight);
  const plazaLight = new THREE.PointLight(0x2ce7ff, 70, 48, 2);
  plazaLight.position.set(-60, 5, 60);
  scene.add(plazaLight);

  /* ---------------- update ---------------- */
  const tmp = new THREE.Vector3();
  function update(dt, t, playerPos) {
    waterUniforms.uTime.value = t;
    wheel.rotation.z += dt * 0.035;
    // sun shadow volume follows the player
    if (playerPos) {
      sunLight.position.set(playerPos.x - 120, 90, playerPos.z + 40);
      sunLight.target.position.set(playerPos.x, 0, playerPos.z);
      sunLight.target.updateMatrixWorld();
    }
    // subtle neon flicker on club point light
    clubLight.intensity = 80 + Math.sin(t * 9.3) * 8 + Math.sin(t * 23.7) * 5;
  }

  return {
    root,
    colliders,
    districts: DISTRICTS,
    chips,
    carSpots,
    trafficRoutes,
    update,
    sunLight,
    skyUniforms,
    asphalt,
    signs,
  };
}
