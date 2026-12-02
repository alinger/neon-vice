import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeSignTexture, makeGlowSprite } from './Neon.js';

/* ------------------------------------------------------------------
   Breakable street clutter for the hero block.

   These props are deliberately small and low to the ground: they should
   sell the "the city is yours" fantasy without turning every storefront
   into a combat arena. Each prop owns its visual group, a static collider
   and a tiny HP pool. Pulse / lance / field all route damage here through
   the same query as the drones.
------------------------------------------------------------------- */

const CHUNK_GEO = new THREE.BoxGeometry(1, 1, 1);

const JUNCTION_LAYOUT = [
  { id: 'docks', name: '码头区', terminal: [-180, -180], preferred: [-187, -175], rot: 0.18 },
  { id: 'finance', name: '金融区', terminal: [60, -180], preferred: [53, -183], rot: -0.25 },
  { id: 'harbor', name: '南港', terminal: [180, -180], preferred: [187, -175], rot: -0.18 },
  { id: 'oldtown', name: '旧城区', terminal: [-180, 60], preferred: [-186, 56], rot: 0.22 },
  { id: 'neon', name: '霓虹广场', terminal: [-60, 60], preferred: [-53, 55], rot: -0.15 },
  { id: 'club', name: '俱乐部区', terminal: [180, 82], preferred: [187, 89], rot: 0.3 },
];

function meshOf(geo, mat, { cast = true, receive = true } = {}) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function mergedMesh(geos, mat, opts) {
  if (!geos.length) return null;
  return meshOf(mergeGeometries(geos, false), mat, opts);
}

function boxGeo(w, h, d, x, y, z, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

export class DestructibleSystem {
  constructor({ scene, city = null, onBreak = null } = {}) {
    this.scene = scene;
    this.city = city;
    this.onBreak = onBreak;
    this.controller = null;
    this.props = [];
    this.debris = [];
    this.flashes = [];
    this.rings = [];
    this.nextId = 1;
    this.glowTex = makeGlowSprite('#ffd9a8', 64);

    this.root = new THREE.Group();
    this.root.name = 'destructible-street';
    scene.add(this.root);
    this.debrisRoot = new THREE.Group();
    this.debrisRoot.name = 'destructible-debris';
    scene.add(this.debrisRoot);

    this.mats = this.makeMaterials();
    this.debrisMats = new Map();
    this.buildStreet();
    this.buildJunctionBoxes();
  }

  makeMaterials() {
    return {
      crate: new THREE.MeshStandardMaterial({ color: 0x17131d, roughness: 0.58, metalness: 0.2 }),
      crateCyan: new THREE.MeshBasicMaterial({ color: 0x2ce7ff, toneMapped: false }),
      cratePink: new THREE.MeshBasicMaterial({ color: 0xff3f9e, toneMapped: false }),
      bag: new THREE.MeshStandardMaterial({ color: 0x141019, roughness: 0.93, metalness: 0.02 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x6b452c, roughness: 0.86, metalness: 0.03 }),
      woodDark: new THREE.MeshStandardMaterial({ color: 0x2b1d16, roughness: 0.9, metalness: 0.02 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x30343d, roughness: 0.48, metalness: 0.55 }),
      metalDark: new THREE.MeshStandardMaterial({ color: 0x171820, roughness: 0.55, metalness: 0.45 }),
      cone: new THREE.MeshStandardMaterial({ color: 0xe76525, roughness: 0.62, metalness: 0.04, emissive: 0x2a0902, emissiveIntensity: 0.25 }),
      coneBand: new THREE.MeshStandardMaterial({ color: 0xcfc9bd, roughness: 0.7, metalness: 0.02 }),
      cardboard: new THREE.MeshStandardMaterial({ color: 0x7b5133, roughness: 0.92, metalness: 0.01 }),
      tape: new THREE.MeshStandardMaterial({ color: 0xc39443, roughness: 0.8, metalness: 0.02 }),
      tire: new THREE.MeshStandardMaterial({ color: 0x18181d, roughness: 0.9, metalness: 0.04 }),
      barrel: new THREE.MeshStandardMaterial({ color: 0x30333a, roughness: 0.42, metalness: 0.62 }),
      barrelBand: new THREE.MeshStandardMaterial({ color: 0xffb45c, roughness: 0.5, metalness: 0.2, emissive: 0x2a1202, emissiveIntensity: 0.5 }),
      concrete: new THREE.MeshStandardMaterial({ color: 0x4c443c, roughness: 0.95, metalness: 0.02 }),
      leaf: new THREE.MeshStandardMaterial({ color: 0x24432c, roughness: 0.9, metalness: 0.02 }),
      dumpster: new THREE.MeshStandardMaterial({ color: 0x24352f, roughness: 0.62, metalness: 0.36 }),
      dumpsterDark: new THREE.MeshStandardMaterial({ color: 0x121b18, roughness: 0.8, metalness: 0.25 }),
      vending: new THREE.MeshStandardMaterial({ color: 0x1a1e2b, roughness: 0.36, metalness: 0.6 }),
      vendingGlass: new THREE.MeshStandardMaterial({ color: 0x4dd7de, roughness: 0.18, metalness: 0.2, transparent: true, opacity: 0.38 }),
      barricade: new THREE.MeshStandardMaterial({ color: 0xc8512c, roughness: 0.72, metalness: 0.08 }),
      barricadeWhite: new THREE.MeshStandardMaterial({ color: 0xd7d3c8, roughness: 0.8, metalness: 0.03 }),
      newsbox: new THREE.MeshStandardMaterial({ color: 0x27415a, roughness: 0.46, metalness: 0.5 }),
      trash: new THREE.MeshStandardMaterial({ color: 0x3b414b, roughness: 0.5, metalness: 0.62 }),
      vendingSign: new THREE.MeshBasicMaterial({
        map: makeSignTexture('SODA', { sub: 'ICE COLD · 24H', color: '#2ce7ff' }),
        transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
        color: new THREE.Color(1.3, 1.3, 1.3),
      }),
      panelFrame: new THREE.MeshStandardMaterial({ color: 0x1b1e27, roughness: 0.5, metalness: 0.55 }),
      panelNeon: new THREE.MeshBasicMaterial({ color: 0x2ce7ff, toneMapped: false }),
      sign: new THREE.MeshBasicMaterial({
        map: makeSignTexture('VICE', { sub: 'NEON DISTRICT · 1987', color: '#2ce7ff' }),
        transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
        color: new THREE.Color(1.35, 1.35, 1.35),
      }),
      cafeSign: new THREE.MeshBasicMaterial({
        map: makeSignTexture('OPEN', { sub: 'ALL NIGHT', color: '#ffb45c' }),
        transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
        color: new THREE.Color(1.25, 1.25, 1.25),
      }),
      junction: new THREE.MeshStandardMaterial({ color: 0x252b33, roughness: 0.4, metalness: 0.68 }),
      junctionDark: new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.58, metalness: 0.5 }),
      junctionAmber: new THREE.MeshBasicMaterial({ color: 0xffb45c, toneMapped: false }),
      junctionCyan: new THREE.MeshBasicMaterial({ color: 0x2ce7ff, toneMapped: false }),
      junctionSign: new THREE.MeshBasicMaterial({
        map: makeSignTexture('EMP', { sub: 'GRID 09 · 10m', color: '#ffb45c' }),
        transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
        color: new THREE.Color(1.25, 1.25, 1.25),
      }),
    };
  }

  buildStreet() {
    // Starter cluster: right of the spawn view, close enough to test
    // immediately but pushed far enough off the walk line to avoid blocking.
    this.addCrate(-14.32, -200.8, 0.18, { label: 'neon_crate', points: 60, hp: 2 });
    this.addConePair(-14.62, -205.2, 0.4, { label: 'traffic_cone', points: 30, hp: 1 });

    // Existing hero-block clutter, now breakable and collidable.
    this.addCrate(-16.1, -218.0, -0.12, { label: 'neon_crate', points: 60, hp: 2 });
    this.addCrate(-16.1, -186.0, Math.PI / 2, { label: 'neon_crate', points: 60, hp: 2 });
    this.addCrate(-16.1, -160.0, 0.25, { label: 'neon_crate', points: 60, hp: 2 });
    this.addBagPile(-15.2, -179.3, { label: 'trash_bags', points: 35, hp: 1 });
    this.addSign(-15.12, -166.2, { label: 'a_sign', points: 70, hp: 2 });

    // New sidewalk clutter along the hero block.
    this.addPallet(-18.65, -185.0, { label: 'wood_pallet', points: 70, hp: 3 });
    this.addBarrel(-19.05, -191.5, { label: 'oil_barrel', points: 60, hp: 2 });
    this.addPanel(-18.4, -172.0, { label: 'neon_billboard', points: 75, hp: 2 });
    this.addCardboard(-18.7, -158.0, { label: 'cardboard', points: 30, hp: 1 });
    this.addTireStack(-18.9, -151.0, { label: 'tires', points: 50, hp: 2 });

    // Second wave: heavier street furniture that makes the block feel
    // inhabited, plus a couple of things that are more satisfying to break.
    this.addTrashBin(-15.05, -199.0, 0.2, { label: 'trash_bin', points: 45, hp: 1 });
    this.addDumpster(-18.25, -196.6, Math.PI, { label: 'dumpster', points: 90, hp: 3 });
    this.addNewsBox(-14.95, -211.2, Math.PI, { label: 'news_box', points: 40, hp: 1 });
    this.addVending(-18.45, -211.8, Math.PI / 2, { label: 'vending', points: 85, hp: 3 });
    this.addBarricade(-13.35, -193.8, Math.PI + 0.12, { label: 'barricade', points: 95, hp: 2 });
    this.addCrateStack(-18.55, -182.6, -0.18, { label: 'crate_stack', points: 100, hp: 3 });
    this.addDumpster(-18.30, -169.2, Math.PI, { label: 'dumpster', points: 90, hp: 3 });
    this.addVending(-18.40, -156.8, Math.PI / 2, { label: 'vending', points: 85, hp: 3 });
  }

  buildJunctionBoxes() {
    for (const layout of JUNCTION_LAYOUT) {
      const [x, z] = this.resolveJunctionSpot(layout.terminal, layout.preferred);
      this.addJunctionBox(x, z, layout.rot, layout);
    }
  }

  overlapsCity(x, z, clearance = 1.2) {
    const c2 = clearance * clearance;
    for (const collider of this.city?.colliders ?? []) {
      const shape = collider?.shape;
      if (shape?.kind !== 'box' || !shape.position || !shape.halfExtents) continue;
      const dx = Math.max(Math.abs(x - shape.position.x) - shape.halfExtents.x, 0);
      const dz = Math.max(Math.abs(z - shape.position.z) - shape.halfExtents.z, 0);
      if (dx * dx + dz * dz < c2) return true;
    }
    return false;
  }

  resolveJunctionSpot(terminal, preferred) {
    const [tx, tz] = terminal;
    const clear = (x, z) => {
      const d = Math.hypot(x - tx, z - tz);
      if (d < 4.5 || d > 12) return false;
      if (this.overlapsCity(x, z, 1.2)) return false;
      return !this.props.some((p) => p.emp && Math.hypot(p.position.x - x, p.position.z - z) < 2.0);
    };
    if (clear(preferred[0], preferred[1])) return preferred;
    const baseAngle = Math.atan2(preferred[1] - tz, preferred[0] - tx);
    for (const radius of [7.5, 8.5, 9.5, 10.5, 11.5]) {
      for (let i = 0; i < 12; i++) {
        const angle = baseAngle + (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6);
        const x = tx + Math.cos(angle) * radius;
        const z = tz + Math.sin(angle) * radius;
        if (clear(x, z)) return [x, z];
      }
    }
    return preferred;
  }

  addJunctionBox(x, z, rotY = 0, district = null) {
    const group = new THREE.Group();
    const body = meshOf(new THREE.BoxGeometry(0.92, 1.22, 0.56), this.mats.junction);
    body.position.y = 0.66;
    const base = meshOf(new THREE.BoxGeometry(1.04, 0.10, 0.68), this.mats.junctionDark);
    base.position.y = 0.05;
    const top = meshOf(new THREE.BoxGeometry(0.98, 0.08, 0.62), this.mats.junctionDark);
    top.position.y = 1.31;
    const door = meshOf(new THREE.BoxGeometry(0.76, 0.92, 0.035), this.mats.junctionDark);
    door.position.set(0, 0.64, 0.294);
    const handle = meshOf(new THREE.BoxGeometry(0.05, 0.19, 0.04), this.mats.junctionCyan, { cast: false });
    handle.position.set(0.31, 0.64, 0.32);
    const strips = [];
    for (const yy of [0.18, 1.12]) strips.push(boxGeo(0.80, 0.035, 0.025, 0, yy, 0.32));
    for (const xx of [-0.36, 0.36]) strips.push(boxGeo(0.025, 0.88, 0.025, xx, 0.65, 0.32));
    const vent = [];
    for (let i = 0; i < 4; i++) vent.push(boxGeo(0.45, 0.018, 0.02, 0, 0.98 + i * 0.055, 0.315));
    const sign = meshOf(new THREE.PlaneGeometry(0.44, 0.27), this.mats.junctionSign, { cast: false });
    sign.position.set(0, 0.80, 0.318);
    const insulators = [];
    for (const xx of [-0.24, 0.24]) {
      const cyl = new THREE.CylinderGeometry(0.055, 0.075, 0.18, 8);
      cyl.translate(xx, 1.38, 0);
      insulators.push(cyl);
    }
    group.add(
      body, base, top, door, handle,
      mergedMesh(strips, this.mats.junctionAmber, { cast: false }),
      mergedMesh(vent, this.mats.junctionDark, { cast: false }),
      sign,
      mergedMesh(insulators, this.mats.junctionCyan),
    );
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    return this.addProp({
      label: 'emp_box',
      points: 0,
      hp: 2,
      group,
      colliderHalf: new THREE.Vector3(0.54, 0.68, 0.38),
      colliderY: 0.68,
      debrisColor: 0xffb45c,
      altColor: 0x252b33,
      flashColor: '#ffe0a6',
      emp: { radius: 10, duration: 4, district: district?.id || null, terminal: district?.terminal || null },
    });
  }

  addProp({ label, points, hp, group, colliderHalf, colliderY, debrisColor, altColor = null, flashColor = '#ffd9a8', emp = null }) {
    group.name = `breakable-${this.nextId}`;
    this.root.add(group);
    const prop = {
      id: this.nextId++,
      label,
      points,
      hp,
      maxHp: hp,
      broken: false,
      group,
      position: group.position.clone(),
      colliderHalf,
      colliderY,
      colliderHandle: null,
      debrisColor,
      altColor,
      flashColor,
      emp,
      hitPulse: 0,
    };
    this.props.push(prop);
    return prop;
  }

  addCrate(x, z, rotY = 0, opts = {}) {
    const group = new THREE.Group();
    const body = meshOf(new THREE.BoxGeometry(0.74, 0.72, 0.56), this.mats.crate);
    body.position.y = 0.37;
    const stripeA = meshOf(new THREE.BoxGeometry(0.78, 0.15, 0.60), this.mats.crateCyan, { cast: false });
    stripeA.position.y = 0.53;
    const stripeB = meshOf(new THREE.BoxGeometry(0.78, 0.05, 0.60), this.mats.cratePink, { cast: false });
    stripeB.position.y = 0.20;
    group.add(body, stripeA, stripeB);
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    return this.addProp({
      label: opts.label || 'neon_crate', points: opts.points || 60, hp: opts.hp || 2, group,
      colliderHalf: new THREE.Vector3(0.40, 0.37, 0.31), colliderY: 0.37,
      debrisColor: 0x2ce7ff, altColor: 0x17131d, flashColor: '#8ff6ff',
    });
  }

  addBagPile(x, z, opts = {}) {
    const group = new THREE.Group();
    const geos = [];
    const spots = [[-0.18, 0.30, 0.02, 0.36], [0.17, 0.28, 0.06, 0.31], [0.02, 0.30, -0.20, 0.28]];
    for (const [dx, y, dz, r] of spots) {
      const g = new THREE.SphereGeometry(1, 8, 6);
      g.scale(r, r * 1.12, r);
      g.translate(dx, y, dz);
      geos.push(g);
    }
    group.add(mergedMesh(geos, this.mats.bag));
    group.position.set(x, 0, z);
    return this.addProp({
      label: opts.label || 'trash_bags', points: opts.points || 35, hp: opts.hp || 1, group,
      colliderHalf: new THREE.Vector3(0.54, 0.28, 0.46), colliderY: 0.28,
      debrisColor: 0x1a1721, flashColor: '#c9a7ff',
    });
  }

  addSign(x, z, opts = {}) {
    const group = new THREE.Group();
    const board = meshOf(new THREE.PlaneGeometry(0.84, 1.18), this.mats.cafeSign, { cast: false });
    board.position.set(0, 0.76, 0.065);
    const frameGeos = [
      boxGeo(0.96, 1.28, 0.045, 0, 0.76, -0.01),
      boxGeo(0.055, 1.30, 0.06, -0.43, 0.68, -0.04, -0.07),
      boxGeo(0.055, 1.30, 0.06, 0.43, 0.68, -0.04, 0.07),
    ];
    group.add(mergedMesh(frameGeos, this.mats.woodDark));
    group.add(board);
    group.position.set(x, 0, z);
    group.rotation.y = Math.PI / 2;
    return this.addProp({
      label: opts.label || 'a_sign', points: opts.points || 70, hp: opts.hp || 2, group,
      colliderHalf: new THREE.Vector3(0.50, 0.66, 0.14), colliderY: 0.66,
      debrisColor: 0xffb45c, altColor: 0x2b1d16, flashColor: '#ffd39a',
    });
  }

  addPallet(x, z, opts = {}) {
    const group = new THREE.Group();
    const geos = [];
    for (let layer = 0; layer < 2; layer++) {
      const y = 0.10 + layer * 0.16;
      for (let i = 0; i < 5; i++) {
        geos.push(boxGeo(1.18, 0.055, 0.12, 0, y, -0.34 + i * 0.17));
      }
      geos.push(boxGeo(0.10, 0.12, 0.82, -0.45, y - 0.07, 0));
      geos.push(boxGeo(0.10, 0.12, 0.82, 0.45, y - 0.07, 0));
    }
    group.add(mergedMesh(geos, this.mats.wood));
    group.position.set(x, 0, z);
    group.rotation.y = 0.16;
    return this.addProp({
      label: opts.label || 'wood_pallet', points: opts.points || 70, hp: opts.hp || 3, group,
      colliderHalf: new THREE.Vector3(0.60, 0.18, 0.46), colliderY: 0.18,
      debrisColor: 0x7a4e30, altColor: 0x2b1d16, flashColor: '#ffc58e',
    });
  }

  addBarrel(x, z, opts = {}) {
    const group = new THREE.Group();
    const body = meshOf(new THREE.CylinderGeometry(0.32, 0.35, 0.82, 12, 1), this.mats.barrel);
    body.position.y = 0.43;
    const bandA = meshOf(new THREE.CylinderGeometry(0.355, 0.355, 0.06, 12, 1), this.mats.barrelBand, { cast: false });
    bandA.position.y = 0.30;
    const bandB = bandA.clone();
    bandB.position.y = 0.58;
    const cap = meshOf(new THREE.CylinderGeometry(0.31, 0.31, 0.035, 12, 1), this.mats.metalDark);
    cap.position.y = 0.845;
    group.add(body, bandA, bandB, cap);
    group.position.set(x, 0, z);
    group.rotation.y = 0.35;
    return this.addProp({
      label: opts.label || 'oil_barrel', points: opts.points || 60, hp: opts.hp || 2, group,
      colliderHalf: new THREE.Vector3(0.36, 0.44, 0.36), colliderY: 0.44,
      debrisColor: 0xffb45c, altColor: 0x30343d, flashColor: '#ffd49a',
    });
  }

  addPanel(x, z, opts = {}) {
    const group = new THREE.Group();
    const frame = mergedMesh([
      boxGeo(0.98, 1.44, 0.075, 0, 0.78, 0),
      boxGeo(0.08, 0.40, 0.08, -0.40, 0.18, 0.0),
      boxGeo(0.08, 0.40, 0.08, 0.40, 0.18, 0.0),
    ], this.mats.panelFrame);
    const board = meshOf(new THREE.PlaneGeometry(0.88, 1.30), this.mats.sign, { cast: false });
    board.position.set(0, 0.78, 0.044);
    const neonGeos = [
      boxGeo(0.92, 0.025, 0.02, 0, 1.50, 0.055),
      boxGeo(0.025, 1.34, 0.02, -0.45, 0.78, 0.055),
      boxGeo(0.025, 1.34, 0.02, 0.45, 0.78, 0.055),
    ];
    group.add(frame, board, mergedMesh(neonGeos, this.mats.panelNeon, { cast: false }));
    group.position.set(x, 0, z);
    group.rotation.y = Math.PI / 2;
    return this.addProp({
      label: opts.label || 'neon_billboard', points: opts.points || 75, hp: opts.hp || 2, group,
      colliderHalf: new THREE.Vector3(0.53, 0.76, 0.16), colliderY: 0.76,
      debrisColor: 0xff3f9e, altColor: 0x1b1e27, flashColor: '#ff9dda',
    });
  }

  addCardboard(x, z, opts = {}) {
    const group = new THREE.Group();
    const geos = [
      boxGeo(0.75, 0.48, 0.58, 0, 0.25, 0),
      boxGeo(0.58, 0.40, 0.46, -0.10, 0.68, 0.05, 0.05),
      boxGeo(0.42, 0.30, 0.40, 0.23, 0.47, -0.18, -0.05),
    ];
    group.add(mergedMesh(geos, this.mats.cardboard));
    const tape = meshOf(new THREE.BoxGeometry(0.40, 0.025, 0.60), this.mats.tape, { cast: false });
    tape.position.set(0, 0.50, 0);
    group.add(tape);
    group.position.set(x, 0, z);
    group.rotation.y = -0.2;
    return this.addProp({
      label: opts.label || 'cardboard', points: opts.points || 30, hp: opts.hp || 1, group,
      colliderHalf: new THREE.Vector3(0.54, 0.42, 0.42), colliderY: 0.42,
      debrisColor: 0x8a5a38, altColor: 0x5a3a24, flashColor: '#e0b17d',
    });
  }

  addTireStack(x, z, opts = {}) {
    const group = new THREE.Group();
    const geos = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.TorusGeometry(0.32, 0.105, 7, 16);
      g.rotateX(Math.PI / 2);
      g.translate(0, 0.12 + i * 0.17, 0);
      geos.push(g);
    }
    group.add(mergedMesh(geos, this.mats.tire));
    group.position.set(x, 0, z);
    group.rotation.y = 0.5;
    return this.addProp({
      label: opts.label || 'tires', points: opts.points || 50, hp: opts.hp || 2, group,
      colliderHalf: new THREE.Vector3(0.40, 0.30, 0.40), colliderY: 0.30,
      debrisColor: 0x202028, altColor: 0x30343d, flashColor: '#bfa4ff',
    });
  }

  addConePair(x, z, rotY = 0, opts = {}) {
    const group = new THREE.Group();
    const orange = [];
    const white = [];
    for (const [dx, dz, lean] of [[-0.14, -0.10, -0.04], [0.20, 0.12, 0.05]]) {
      const cone = new THREE.ConeGeometry(0.20, 0.52, 10);
      if (lean) cone.rotateZ(lean);
      cone.translate(dx, 0.28, dz);
      orange.push(cone);
      const base = new THREE.BoxGeometry(0.42, 0.045, 0.42);
      base.translate(dx, 0.025, dz);
      orange.push(base);
      const band = new THREE.CylinderGeometry(0.10, 0.16, 0.075, 10);
      band.translate(dx, 0.25, dz);
      white.push(band);
    }
    group.add(mergedMesh(orange, this.mats.cone), mergedMesh(white, this.mats.coneBand, { cast: false }));
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    return this.addProp({
      label: opts.label || 'traffic_cone', points: opts.points || 30, hp: opts.hp || 1, group,
      colliderHalf: new THREE.Vector3(0.42, 0.26, 0.42), colliderY: 0.26,
      debrisColor: 0xe76525, altColor: 0xcfc9bd, flashColor: '#ffb06a',
    });
  }

  addDumpster(x, z, rotY = 0, opts = {}) {
    const group = new THREE.Group();
    const body = meshOf(new THREE.BoxGeometry(1.38, 0.92, 0.96), this.mats.dumpster);
    body.position.y = 0.48;
    const lid = meshOf(new THREE.BoxGeometry(1.44, 0.10, 1.04), this.mats.dumpsterDark);
    lid.position.set(0, 0.98, -0.02);
    lid.rotation.x = -0.10;
    const lip = meshOf(new THREE.BoxGeometry(1.02, 0.08, 0.03), this.mats.panelNeon, { cast: false });
    lip.position.set(0, 0.55, 0.49);
    const side = meshOf(new THREE.BoxGeometry(0.03, 0.46, 0.72), this.mats.dumpsterDark);
    side.position.set(-0.69, 0.42, 0);
    const side2 = side.clone();
    side2.position.x = 0.69;
    const wheels = [];
    for (const sx of [-0.56, 0.56]) {
      const w = new THREE.CylinderGeometry(0.09, 0.09, 0.07, 10);
      w.rotateZ(Math.PI / 2);
      w.translate(sx, 0.10, -0.30);
      wheels.push(w);
    }
    group.add(body, lid, lip, side, side2, mergedMesh(wheels, this.mats.tire));
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    return this.addProp({
      label: opts.label || 'dumpster', points: opts.points || 90, hp: opts.hp || 3, group,
      colliderHalf: new THREE.Vector3(0.72, 0.50, 0.52), colliderY: 0.50,
      debrisColor: 0x3f7c6a, altColor: 0x1a2421, flashColor: '#91ffd8',
    });
  }

  addVending(x, z, rotY = 0, opts = {}) {
    const group = new THREE.Group();
    const body = meshOf(new THREE.BoxGeometry(0.92, 1.86, 0.58), this.mats.vending);
    body.position.y = 0.95;
    const top = meshOf(new THREE.BoxGeometry(0.98, 0.07, 0.64), this.mats.metalDark);
    top.position.y = 1.90;
    const screen = meshOf(new THREE.PlaneGeometry(0.68, 0.42), this.mats.vendingSign, { cast: false });
    screen.position.set(0, 1.54, 0.295);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.03), this.mats.vendingGlass);
    glass.position.set(0, 0.94, 0.293);
    const shelf = meshOf(new THREE.BoxGeometry(0.74, 0.03, 0.02), this.mats.panelNeon, { cast: false });
    shelf.position.set(0, 1.20, 0.305);
    const shelf2 = shelf.clone();
    shelf2.position.y = 0.68;
    const buttons = [];
    for (let i = 0; i < 3; i++) {
      const b = new THREE.BoxGeometry(0.055, 0.055, 0.02);
      b.translate(-0.15 + i * 0.15, 1.02, 0.31);
      buttons.push(b);
    }
    const lowerPanel = meshOf(new THREE.BoxGeometry(0.82, 0.34, 0.02), this.mats.dumpsterDark);
    lowerPanel.position.set(0, 0.30, 0.30);
    const edgeL = meshOf(new THREE.BoxGeometry(0.035, 1.80, 0.035), this.mats.panelNeon, { cast: false });
    edgeL.position.set(-0.44, 0.95, 0.29);
    const edgeR = edgeL.clone();
    edgeR.position.x = 0.44;
    group.add(body, top, screen, glass, shelf, shelf2, lowerPanel, edgeL, edgeR, mergedMesh(buttons, this.mats.panelNeon, { cast: false }));
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    return this.addProp({
      label: opts.label || 'vending', points: opts.points || 85, hp: opts.hp || 3, group,
      colliderHalf: new THREE.Vector3(0.52, 0.96, 0.34), colliderY: 0.96,
      debrisColor: 0x2ce7ff, altColor: 0x1a1e2b, flashColor: '#a8f7ff',
    });
  }

  addNewsBox(x, z, rotY = 0, opts = {}) {
    const group = new THREE.Group();
    const body = meshOf(new THREE.BoxGeometry(0.46, 0.64, 0.38), this.mats.newsbox);
    body.position.y = 0.32;
    const stand = meshOf(new THREE.BoxGeometry(0.34, 0.08, 0.28), this.mats.metalDark);
    stand.position.y = 0.04;
    const window = meshOf(new THREE.PlaneGeometry(0.34, 0.26), this.mats.vendingGlass, { cast: false });
    window.position.set(0, 0.46, 0.191);
    const headline = meshOf(new THREE.PlaneGeometry(0.30, 0.13), this.mats.vendingSign, { cast: false });
    headline.position.set(0, 0.46, 0.196);
    const coin = meshOf(new THREE.BoxGeometry(0.10, 0.14, 0.03), this.mats.panelNeon, { cast: false });
    coin.position.set(0.14, 0.23, 0.20);
    group.add(body, stand, window, headline, coin);
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    return this.addProp({
      label: opts.label || 'news_box', points: opts.points || 40, hp: opts.hp || 1, group,
      colliderHalf: new THREE.Vector3(0.27, 0.34, 0.24), colliderY: 0.34,
      debrisColor: 0x4e7ca0, altColor: 0x27415a, flashColor: '#9ecfff',
    });
  }

  addBarricade(x, z, rotY = 0, opts = {}) {
    const group = new THREE.Group();
    const orange = [];
    const white = [];
    for (let i = 0; i < 3; i++) {
      orange.push(boxGeo(1.52, 0.15, 0.10, 0, 0.30 + i * 0.28, 0));
    }
    for (let i = 0; i < 8; i++) {
      const g = new THREE.BoxGeometry(0.025, 0.14, 0.012);
      g.rotateZ(-0.55);
      g.translate(-0.62 + i * 0.19, 0.42, 0.058);
      white.push(g);
    }
    for (const sx of [-0.62, 0.62]) {
      orange.push(boxGeo(0.09, 1.01, 0.42, sx, 0.50, 0.04));
    }
    const lamp = meshOf(new THREE.SphereGeometry(0.055, 8, 6), this.mats.barrelBand, { cast: false });
    lamp.position.set(0.66, 1.04, 0);
    group.add(mergedMesh(orange, this.mats.barricade), mergedMesh(white, this.mats.barricadeWhite, { cast: false }), lamp);
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    return this.addProp({
      label: opts.label || 'barricade', points: opts.points || 95, hp: opts.hp || 2, group,
      colliderHalf: new THREE.Vector3(0.82, 0.52, 0.24), colliderY: 0.52,
      debrisColor: 0xe76525, altColor: 0xd7d3c8, flashColor: '#ffb06a',
    });
  }

  addCrateStack(x, z, rotY = 0, opts = {}) {
    const group = new THREE.Group();
    const crateBody = meshOf(new THREE.BoxGeometry(0.80, 0.62, 0.64), this.mats.crate);
    crateBody.position.y = 0.31;
    const crateTop = meshOf(new THREE.BoxGeometry(0.62, 0.52, 0.50), this.mats.crate);
    crateTop.position.set(0.08, 0.88, -0.05);
    const stripe = meshOf(new THREE.BoxGeometry(0.64, 0.10, 0.52), this.mats.cratePink, { cast: false });
    stripe.position.set(0.08, 1.10, -0.05);
    const stripe2 = meshOf(new THREE.BoxGeometry(0.82, 0.07, 0.66), this.mats.crateCyan, { cast: false });
    stripe2.position.set(0, 0.42, 0);
    const clamp = meshOf(new THREE.BoxGeometry(0.05, 0.62, 0.66), this.mats.metalDark);
    clamp.position.set(-0.40, 0.31, 0);
    group.add(crateBody, crateTop, stripe, stripe2, clamp);
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    return this.addProp({
      label: opts.label || 'crate_stack', points: opts.points || 100, hp: opts.hp || 3, group,
      colliderHalf: new THREE.Vector3(0.44, 0.60, 0.35), colliderY: 0.60,
      debrisColor: 0x2ce7ff, altColor: 0x17131d, flashColor: '#8ff6ff',
    });
  }

  addTrashBin(x, z, rotY = 0, opts = {}) {
    const group = new THREE.Group();
    const body = meshOf(new THREE.CylinderGeometry(0.28, 0.32, 0.78, 12, 1), this.mats.trash);
    body.position.y = 0.40;
    const lid = meshOf(new THREE.CylinderGeometry(0.32, 0.30, 0.06, 12, 1), this.mats.metalDark);
    lid.position.y = 0.81;
    const ring = meshOf(new THREE.TorusGeometry(0.315, 0.018, 4, 16), this.mats.crateCyan, { cast: false });
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.66;
    const handle = meshOf(new THREE.TorusGeometry(0.12, 0.012, 4, 12, Math.PI), this.mats.metalDark);
    handle.position.set(0, 0.85, 0);
    group.add(body, lid, ring, handle);
    group.position.set(x, 0, z);
    group.rotation.y = rotY;
    return this.addProp({
      label: opts.label || 'trash_bin', points: opts.points || 45, hp: opts.hp || 1, group,
      colliderHalf: new THREE.Vector3(0.32, 0.43, 0.32), colliderY: 0.43,
      debrisColor: 0x9aa3ad, altColor: 0x3b414b, flashColor: '#cfefff',
    });
  }

  attachColliders(controller) {
    this.controller = controller;
    for (const prop of this.props) {
      if (!prop.broken && prop.colliderHandle == null) this.attachOne(prop);
    }
  }

  attachOne(prop) {
    if (!this.controller) return;
    prop.colliderHandle = this.controller.addCollider({
      motion: 'static',
      shape: {
        kind: 'box',
        halfExtents: prop.colliderHalf.clone(),
        position: new THREE.Vector3(
          prop.position.x,
          prop.colliderY,
          prop.position.z,
        ),
      },
    });
  }

  detachOne(prop) {
    if (!this.controller || prop.colliderHandle == null) return;
    try { this.controller.removeCollider(prop.colliderHandle); } catch (err) { /* already gone */ }
    prop.colliderHandle = null;
  }

  query() {
    return this.props.filter((p) => !p.broken);
  }

  damage(prop, amount = 1) {
    if (!prop || prop.broken) return false;
    prop.hp -= amount;
    prop.hitPulse = 0.16;
    this.spawnHit(prop, amount);
    if (prop.hp <= 0) this.breakProp(prop);
    return true;
  }

  breakProp(prop) {
    if (prop.broken) return;
    prop.broken = true;
    prop.hp = 0;
    this.detachOne(prop);
    prop.group.visible = false;
    this.spawnBreak(prop);
    this.onBreak?.(prop);
  }

  getDebrisMat(color) {
    if (!this.debrisMats.has(color)) {
      const isNeon = color === 0x2ce7ff || color === 0xff3f9e || color === 0xffb45c;
      const mat = isNeon
        ? new THREE.MeshBasicMaterial({ color, toneMapped: false })
        : new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0.16 });
      this.debrisMats.set(color, mat);
    }
    return this.debrisMats.get(color);
  }

  spawnChunks(prop, count, power, life, size) {
    for (let i = 0; i < count; i++) {
      const pick = prop.altColor != null && Math.random() < 0.44 ? prop.altColor : prop.debrisColor;
      const mat = this.getDebrisMat(pick);
      const mesh = new THREE.Mesh(CHUNK_GEO, mat);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.position.set(
        prop.position.x + (Math.random() - 0.5) * 0.7,
        prop.colliderY + Math.random() * 0.5,
        prop.position.z + (Math.random() - 0.5) * 0.7,
      );
      const s = size * (0.5 + Math.random() * 0.8);
      mesh.scale.set(s, s * (0.5 + Math.random()), s);
      this.debrisRoot.add(mesh);
      const a = Math.random() * Math.PI * 2;
      this.debris.push({
        mesh,
        vel: new THREE.Vector3(Math.cos(a) * power * (0.4 + Math.random()), 1.2 + Math.random() * 2.2, Math.sin(a) * power * (0.4 + Math.random())),
        spin: new THREE.Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        base: mesh.scale.clone(),
        t: 0,
        life: life * (0.8 + Math.random() * 0.35),
      });
    }
  }

  spawnFlash(prop, color, size, life) {
    const mat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: new THREE.Color(color),
      transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(prop.position.x, prop.colliderY + 0.28, prop.position.z);
    sprite.scale.setScalar(size);
    this.debrisRoot.add(sprite);
    this.flashes.push({ sprite, t: 0, life });
  }

  spawnRing(prop) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(prop.flashColor),
      transparent: true, opacity: 0.48, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.26, 24), mat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(prop.position.x, 0.065, prop.position.z);
    this.debrisRoot.add(ring);
    this.rings.push({ ring, t: 0, life: 0.30 });
  }

  spawnHit(prop, amount) {
    this.spawnChunks(prop, amount >= 2 ? 8 : 5, 2.0, 0.32, 0.10);
    this.spawnFlash(prop, prop.flashColor, 0.9, 0.18);
  }

  spawnBreak(prop) {
    this.spawnChunks(prop, 16, 3.8, 1.1, 0.22);
    this.spawnFlash(prop, prop.flashColor, 1.55, 0.45);
    this.spawnRing(prop);
  }

  update(dt) {
    for (const prop of this.props) {
      if (prop.hitPulse > 0) {
        prop.hitPulse = Math.max(0, prop.hitPulse - dt);
        const k = 1 + Math.sin((prop.hitPulse / 0.16) * Math.PI) * 0.07;
        prop.group.scale.setScalar(k);
        if (prop.hitPulse === 0) prop.group.scale.setScalar(1);
      }
    }

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.t += dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.vel.y -= 9.5 * dt;
      d.mesh.rotation.x += d.spin.x * dt;
      d.mesh.rotation.y += d.spin.y * dt;
      d.mesh.rotation.z += d.spin.z * dt;
      const k = Math.max(0.06, 1 - d.t / d.life);
      d.mesh.scale.copy(d.base).multiplyScalar(k);
      if (d.t >= d.life) {
        this.debrisRoot.remove(d.mesh);
        this.debris.splice(i, 1);
      }
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += dt;
      const p = Math.min(1, f.t / f.life);
      f.sprite.material.opacity = 0.9 * (1 - p);
      f.sprite.scale.multiplyScalar(1 + dt * 7);
      if (p >= 1) {
        this.debrisRoot.remove(f.sprite);
        f.sprite.material.dispose();
        this.flashes.splice(i, 1);
      }
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      const p = Math.min(1, r.t / r.life);
      r.ring.scale.setScalar(1 + p * 2.6);
      r.ring.material.opacity = 0.48 * (1 - p);
      if (p >= 1) {
        this.debrisRoot.remove(r.ring);
        r.ring.geometry.dispose();
        r.ring.material.dispose();
        this.rings.splice(i, 1);
      }
    }
  }

  reset() {
    for (const d of this.debris) this.debrisRoot.remove(d.mesh);
    this.debris.length = 0;
    for (const f of this.flashes) {
      this.debrisRoot.remove(f.sprite);
      f.sprite.material.dispose();
    }
    this.flashes.length = 0;
    for (const r of this.rings) {
      this.debrisRoot.remove(r.ring);
      r.ring.geometry.dispose();
      r.ring.material.dispose();
    }
    this.rings.length = 0;

    for (const prop of this.props) {
      prop.broken = false;
      prop.hp = prop.maxHp;
      prop.hitPulse = 0;
      prop.group.scale.setScalar(1);
      prop.group.visible = true;
      this.detachOne(prop);
      this.attachOne(prop);
    }
  }
}
