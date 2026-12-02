import * as THREE from 'three';
import { makeSignTexture, neonMaterial, NEON } from '../world/Neon.js';
import { HACK, HACK_STATES, TERMINAL_SECURITY, DEFAULT_TERMINAL_SECURITY } from './GameConfig.js';

/* ------------------------------------------------------------------
   Six district access nodes. Tall light columns for readability at
   distance, rotating rings for motion, and a label facing the camera.
------------------------------------------------------------------- */

export class TerminalSystem {
  constructor({ scene, districts, onEvent }) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'terminals';
    scene.add(this.group);
    this.onEvent = onEvent || (() => {});
    this.terminals = [];
    this.effects = [];
    this.time = 0;

    for (const d of districts) this.buildTerminal(d);
  }

  buildTerminal(d) {
    const [x, z] = d.pos;
    const color = new THREE.Color(d.color);
    const security = TERMINAL_SECURITY[d.id] || DEFAULT_TERMINAL_SECURITY;
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    this.group.add(group);

    const metal = new THREE.MeshStandardMaterial({ color: 0x1c1828, roughness: 0.35, metalness: 0.8 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.55, 32), metal);
    base.position.y = 0.27;
    base.receiveShadow = base.castShadow = true;
    group.add(base);

    const trim = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.09, 6, 48), neonMaterial(d.color, 2.4));
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.56;
    group.add(trim);

    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 3.4, 10), metal);
    column.position.y = 2.0;
    column.castShadow = true;
    group.add(column);

    // three vertical struts
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 4.4, 6), metal);
      strut.position.set(Math.cos(a) * 2.4, 2.3, Math.sin(a) * 2.4);
      strut.rotation.z = Math.cos(a) * 0.18;
      strut.rotation.x = -Math.sin(a) * 0.18;
      strut.castShadow = true;
      group.add(strut);
    }

    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), new THREE.MeshStandardMaterial({
      color: 0x0a0614, emissive: d.color, emissiveIntensity: 2.2, roughness: 0.2, metalness: 0.9,
    }));
    core.position.y = 4.4;
    group.add(core);
    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.06, 6, 32), neonMaterial(d.color, 2.8));
    coreRing.position.y = 4.4;
    coreRing.rotation.x = Math.PI / 2;
    group.add(coreRing);

    const rings = [];
    const ringDefs = [
      { y: 5.6, r: 2.3, speed: 0.7, tilt: 0.1 },
      { y: 6.4, r: 1.9, speed: -1.0, tilt: 0.35 },
      { y: 7.2, r: 1.5, speed: 1.4, tilt: -0.25 },
    ];
    for (const rd of ringDefs) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rd.r, 0.055, 5, 40), neonMaterial(d.color, 2.2));
      ring.position.y = rd.y;
      ring.rotation.x = Math.PI / 2 + rd.tilt;
      group.add(ring);
      rings.push({ mesh: ring, speed: rd.speed });
    }

    // antenna
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 5.4, 6), metal);
    antenna.position.y = 9.3;
    group.add(antenna);

    const beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(d.color).multiplyScalar(1.2),
      transparent: true, opacity: 0.10, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.8, 46, 16, 1, true), beamMat);
    beam.position.y = 28;
    group.add(beam);

    const labelTex = makeSignTexture(d.name, { sub: d.tag, color: '#' + color.getHexString() });
    const labelMat = new THREE.SpriteMaterial({
      map: labelTex, transparent: true, depthWrite: false, toneMapped: false,
      color: new THREE.Color(1.6, 1.6, 1.6),
    });
    const label = new THREE.Sprite(labelMat);
    label.scale.set(11, 4.4, 1);
    label.position.y = 11.2;
    group.add(label);

    const markerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(d.color).multiplyScalar(3), wireframe: true,
      transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), markerMat);
    marker.position.y = 13.2;
    group.add(marker);
    const markerRing = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.05, 4, 24), neonMaterial(d.color, 2.6));
    markerRing.position.y = 13.2;
    markerRing.rotation.x = Math.PI / 2;
    group.add(markerRing);

    // ground pin for the minimap / hacking radius
    const pin = new THREE.Mesh(new THREE.RingGeometry(4.4, 4.7, 48), new THREE.MeshBasicMaterial({
      color: new THREE.Color(d.color).multiplyScalar(2), transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    }));
    pin.rotation.x = -Math.PI / 2;
    pin.position.y = 0.08;
    group.add(pin);

    // Jam ring: only visible while an alert drone is inside the safe radius.
    // This is one additive mesh per node, not a dynamic point light.
    const jamMat = new THREE.MeshBasicMaterial({
      color: 0xff3555, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const jamRing = new THREE.Mesh(
      new THREE.RingGeometry(security.safeRadius - 0.4, security.safeRadius, 64),
      jamMat,
    );
    jamRing.rotation.x = -Math.PI / 2;
    jamRing.position.y = 0.1;
    group.add(jamRing);

    // W3: one pre-built local mint ground disc per node. It is invisible
    // until the node is captured, then stays at a low opacity. This is a
    // single additive mesh, not a point light, so six nodes stay cheap.
    const mintMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(NEON.mint).multiplyScalar(1.1),
      transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const mintDisc = new THREE.Mesh(new THREE.CircleGeometry(20, 64), mintMat);
    mintDisc.rotation.x = -Math.PI / 2;
    mintDisc.position.y = 0.045;
    mintDisc.renderOrder = 1;
    group.add(mintDisc);

    this.terminals.push({
      id: d.id, name: d.name, tag: d.tag, color: d.color, position: new THREE.Vector3(x, 0, z),
      group, core, coreRing, rings, beam, beamMat, marker, markerRing, label, trim,
      jamRing, jamMat, mintDisc, mintMat,
      security,
      hacked: false, progress: 0, pulse: Math.random() * 10,
      colliderHalf: new THREE.Vector3(3.2, 1.2, 3.2),

      hackDuration: security.hack,
      safeRadius: security.safeRadius,
      secLabel: security.label,
      hackIntegrity: HACK.integrityMax,
      interruptUntil: 0,
      lastInterruptKind: null,
      mustRelease: false,
      lastInRangeAt: -99,
      jamCount: 0,
      hackState: HACK_STATES.IDLE,
    });
  }

  update(dt, t, timeScale = 1) {
    this.time = t;
    for (const term of this.terminals) {
      const speed = term.hacked ? 0.15 : 1;
      for (const r of term.rings) r.mesh.rotation.z += dt * r.speed * speed;
      term.core.rotation.y += dt * (term.hacked ? 0.2 : 0.9);
      term.core.rotation.x += dt * 0.35;
      term.coreRing.rotation.z -= dt * (term.hacked ? 0.3 : 1.6);
      term.marker.rotation.y += dt * 0.9;
      term.marker.rotation.x += dt * 0.4;
      term.marker.position.y = 13.2 + Math.sin(t * 1.6 + term.pulse) * 0.35;
      term.markerRing.rotation.z += dt * 0.8;

      if (!term.hacked) {
        const flicker = 0.14 + Math.sin(t * 2.2 + term.pulse) * 0.04;
        term.beamMat.opacity = flicker;
        term.beam.scale.set(1 + Math.sin(t * 3 + term.pulse) * 0.02, 1, 1);
        const jammed = term.hackState === HACK_STATES.JAMMED;
        const jamPulse = 0.09 + Math.sin(t * 6.5 + term.pulse) * 0.035;
        term.jamMat.opacity = jammed ? Math.max(0, jamPulse) : Math.max(0, term.jamMat.opacity - dt * 0.5);
      } else {
        term.beamMat.opacity = Math.max(0, term.beamMat.opacity - dt * 0.4);
        term.marker.visible = false;
        term.markerRing.visible = false;
        term.jamMat.opacity = 0;
      }
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.t += dt;
      e.update?.(e.t);
      if (e.t >= e.duration) { e.dispose(); this.effects.splice(i, 1); }
    }
  }

  nearest(pos, maxDist = Infinity) {
    let best = null, bestD = maxDist;
    for (const term of this.terminals) {
      if (term.hacked) continue;
      const d = Math.hypot(term.position.x - pos.x, term.position.z - pos.z);
      if (d < bestD) { bestD = d; best = term; }
    }
    return best;
  }

  hack(term, dt, duration = term.hackDuration) {
    if (!term || term.hacked || term.mustRelease) return false;
    if (term.hackIntegrity <= 0) term.hackIntegrity = HACK.integrityMax;
    const seconds = Math.max(0.6, Number.isFinite(duration) ? duration : HACK.defaultDuration);
    term.progress = Math.min(1, term.progress + dt / seconds);
    if (term.progress >= 1) {
      this.complete(term);
      return true;
    }
    return false;
  }

  interrupt(term, now) {
    if (!term || term.hacked) return null;
    term.hackIntegrity = Math.max(0, term.hackIntegrity - HACK.hitLoss);
    term.progress = Math.max(0, term.progress - HACK.progressRegress);
    const overload = term.hackIntegrity <= 0;
    term.lastInterruptKind = overload ? 'overload' : 'interrupted';
    term.interruptUntil = now + (overload ? HACK.overloadLock : HACK.interruptLock);
    if (overload) {
      term.progress = 0;
      term.mustRelease = true;
      term.hackState = HACK_STATES.OVERLOAD;
    } else {
      term.hackState = HACK_STATES.INTERRUPTED;
    }
    return overload ? 'overload' : 'interrupted';
  }

  decayProgress(term, dt, now) {
    if (!term || term.hacked || term.progress <= 0 || term.mustRelease) return;
    if (now - term.lastInRangeAt < HACK.decayDelay) return;
    term.progress = Math.max(0, term.progress - HACK.decay * dt);
    if (term.progress <= 0) {
      term.hackIntegrity = HACK.integrityMax;
      term.lastInterruptKind = null;
      term.hackState = HACK_STATES.IDLE;
    }
  }

  releaseHack() {
    for (const term of this.terminals) {
      if (term.mustRelease) {
        term.mustRelease = false;
        if (term.progress <= 0) term.hackIntegrity = HACK.integrityMax;
      }
    }
  }

  resetProgress() {
    for (const term of this.terminals) {
      if (term.hacked) continue;
      term.progress = 0;
      term.hackIntegrity = HACK.integrityMax;
      term.interruptUntil = 0;
      term.lastInterruptKind = null;
      term.mustRelease = false;
      term.lastInRangeAt = -99;
      term.jamCount = 0;
      term.hackState = HACK_STATES.IDLE;
    }
  }

  complete(term) {
    if (term.hacked) return;
    term.hacked = true;
    term.progress = 1;
    term.hackState = HACK_STATES.COMPLETE;
    term.mustRelease = false;
    term.jamCount = 0;
    term.jamMat.opacity = 0;
    term.marker.visible = false;
    term.markerRing.visible = false;
    term.mintMat.opacity = 0.06;
    const mint = new THREE.Color(NEON.mint);
    term.core.material.emissive.setHex(NEON.mint);
    term.core.material.emissiveIntensity = 2.4;
    term.coreRing.material.color.copy(mint).multiplyScalar(1.5);
    term.trim.material.color.copy(mint).multiplyScalar(1.4);
    for (const r of term.rings) r.mesh.material.color.copy(mint).multiplyScalar(1.2);
    term.beamMat.color.copy(mint).multiplyScalar(1.0);
    term.label.material.color.setRGB(0.8, 1.5, 1.2);

    // expanding victory rings
    const g = new THREE.Group();
    this.group.add(g);
    g.position.copy(term.position);
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.12, 6, 40),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(NEON.mint).multiplyScalar(1.3), transparent: true,
          opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
        }),
      );
      m.rotation.x = Math.PI / 2;
      m.position.y = 2 + i * 1.6;
      g.add(m);
      rings.push(m);
    }
    this.effects.push({
      group: g, t: 0, duration: 1.25,
      update: (t) => {
        rings.forEach((m, i) => {
          const p = Math.min(1, t / 0.8);
          m.scale.setScalar(1 + (p + i * 0.1) * 5.2);
          m.material.opacity = 0.38 * (1 - p);
        });
      },
      dispose: () => { g.removeFromParent(); rings.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); },
    });
  }

  progressTerm(termId) {
    return this.terminals.find((t) => t.id === termId)?.progress ?? 0;
  }

  get hackedCount() { return this.terminals.filter((t) => t.hacked).length; }
  get allHacked() { return this.terminals.every((t) => t.hacked); }

  reset() {
    for (const term of this.terminals) {
      const security = term.security || DEFAULT_TERMINAL_SECURITY;
      term.hackDuration = security.hack;
      term.safeRadius = security.safeRadius;
      term.secLabel = security.label;
      term.hacked = false;
      term.progress = 0;
      term.hackIntegrity = HACK.integrityMax;
      term.interruptUntil = 0;
      term.lastInterruptKind = null;
      term.mustRelease = false;
      term.lastInRangeAt = -99;
      term.jamCount = 0;
      term.hackState = HACK_STATES.IDLE;
      term.jamMat.opacity = 0;
      term.mintMat.opacity = 0;
      term.jamRing.visible = true;
      term.marker.visible = true;
      term.markerRing.visible = true;
      term.beamMat.opacity = 0.10;
      term.beamMat.color.setHex(term.color).multiplyScalar(1.6);
      term.core.material.emissive.setHex(term.color);
      term.core.material.emissiveIntensity = 2.2;
      term.coreRing.material.color.setHex(term.color).multiplyScalar(2.4);
      term.trim.material.color.setHex(term.color).multiplyScalar(1.8);
      for (const r of term.rings) r.mesh.material.color.setHex(term.color).multiplyScalar(1.6);
      term.label.material.color.setRGB(1.6, 1.6, 1.6);
    }
  }
}
