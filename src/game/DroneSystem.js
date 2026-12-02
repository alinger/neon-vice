import * as THREE from 'three';
import { makeGlowSprite, NEON } from '../world/Neon.js';
import { COMBAT } from './GameConfig.js';

/* ------------------------------------------------------------------
   Rogue patrol drones. They orbit each access node, paint a scan cone
   on the ground, and lob slow plasma orbs at the player.
------------------------------------------------------------------- */

const glowTex = typeof document !== 'undefined' ? makeGlowSprite('#ff5a7a', 96) : null;

function makeDrone(color) {
  const group = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x181522, roughness: 0.35, metalness: 0.85 });
  const accent = new THREE.MeshStandardMaterial({
    color: 0x0b0612, emissive: color, emissiveIntensity: 2.2, roughness: 0.3, metalness: 0.7,
  });

  const body = new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), metal);
  body.scale.set(1, 0.72, 1.2);
  body.castShadow = true;
  group.add(body);

  const shell = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.055, 5, 20), accent);
  shell.rotation.x = Math.PI / 2;
  group.add(shell);
  body.material.emissive = new THREE.Color(0x2ce7ff);
  body.material.emissiveIntensity = 0;

  const eyeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.16, 0.25).multiplyScalar(3), toneMapped: false });
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), eyeMat);
  eye.position.z = 0.68;
  group.add(eye);
  if (glowTex) {
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: new THREE.Color(1, 0.2, 0.3).multiplyScalar(1.5),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    glow.scale.set(1.4, 1.4, 1);
    glow.position.z = 0.7;
    group.add(glow);
  }

  const rotors = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.12), metal);
    arm.position.set(Math.cos(a) * 0.55, 0.02, Math.sin(a) * 0.55);
    arm.rotation.y = -a;
    group.add(arm);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.035, 12), accent.clone());
    rotor.position.set(Math.cos(a) * 0.95, 0.12, Math.sin(a) * 0.95);
    rotor.material.emissiveIntensity = 2.8;
    group.add(rotor);
    rotors.push(rotor);
  }

  // under-slung scanner cone
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xff3555, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(3.4, 10, 14, 1, true), coneMat);
  cone.position.y = -5;
  group.add(cone);

  return { group, body, shell, eyeMat, rotors, cone, accent, metal };
}

export class DroneSystem {
  constructor({ scene, terminals, player, los, onDisable, onEvent }) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'drones';
    scene.add(this.group);
    this.player = player;
    this.los = los || null;
    this.onDisable = onDisable || (() => {});
    this.onEvent = onEvent || (() => {});
    this.drones = [];
    this.projectiles = [];
    this.effects = [];
    this.time = 0;

    for (const term of terminals) {
      const count = term.security?.drones ?? 2;
      for (let i = 0; i < count; i++) {
        const drone = this.spawn(term, i);
        this.drones.push(drone);
      }
    }
  }

  spawn(term, index) {
    const color = term.color;
    const security = term.security || {};
    const count = security.drones ?? 2;
    const orbit = security.orbit || [10.0, 11.2];
    const radius = orbit[index] ?? (10 + index * 1.2);
    const altitude = security.altitude ?? 3.8;
    const speed = security.speed ?? 0.24;
    const hp = security.hp ?? 2;
    const model = makeDrone(color);
    model.group.position.copy(term.position);
    model.group.position.y = altitude;
    this.group.add(model.group);
    const drone = {
      ...model,
      terminal: term,
      index,
      baseAngle: (index / count) * Math.PI * 2 + 0.5,
      angle: (index / count) * Math.PI * 2 + 0.5,
      orbitDir: index % 2 === 0 ? 1 : -1,
      radius,
      altitude,
      speed,
      hp,
      maxHp: hp,
      state: 'patrol',
      fireTimer: 1.2 + Math.random() * 1.6,
      disabledTimer: 0,
      disabledBy: null,
      flash: 0,
      alert: false,
      alertUntil: 0,
      losTimer: 0,
      losClear: false,
      position: new THREE.Vector3(),
      bobSeed: Math.random() * 10,
    };
    drone.position.copy(model.group.position);
    return drone;
  }

  update(dt, t, active = true) {
    this.time = t;
    const playerPos = this.player.position;
    const playerChest = playerPos.clone();
    playerChest.y -= 0.55;

    for (const d of this.drones) {
      const g = d.group;
      d.flash = Math.max(0, d.flash - dt);
      d.body.material.emissiveIntensity = d.flash > 0 ? 3.2 : 0;

      if (d.state === 'dormant') {
        // The node is ours: park low, kill the scan cone and eye, and spin
        // the rotors down without ever running the patrol/fire branch again.
        d.alert = false;
        d.alertUntil = 0;
        d.losClear = false;
        d.cone.material.opacity = 0;
        d.eyeMat.color.setRGB(0.10, 0.03, 0.05);
        d.accent.emissiveIntensity = 0.35;
        g.position.y = Math.max(1.2, g.position.y - dt * Math.max(0.5, (d.altitude - 1.2) / 2));
        for (const r of d.rotors) r.rotation.y += dt * 2.2;
        d.position.copy(g.position);
        continue;
      }

      if (d.state === 'disabled') {
        d.disabledTimer -= dt;
        g.rotation.z += dt * 3.2;
        g.rotation.y += dt * 0.4;
        g.position.y += (1.2 - g.position.y) * Math.min(1, dt * 3);
        d.cone.material.opacity = 0;
        d.eyeMat.color.setRGB(0.1, 0.03, 0.05);
        for (const r of d.rotors) r.rotation.y += dt * 0.8;
        if (Math.random() < dt * 2) this.spawnSparks(g.position, 3);
        if (d.disabledTimer <= 0) this.reviveDrone(d);
        d.position.copy(g.position);
        continue;
      }

      // orbit
      d.angle += dt * (d.speed ?? 0.24) * (d.orbitDir ?? (d.index === 0 ? 1 : -1));
      const cx = d.terminal.position.x + Math.cos(d.baseAngle + d.angle) * d.radius;
      const cz = d.terminal.position.z + Math.sin(d.baseAngle + d.angle) * d.radius;
      const bob = Math.sin(t * 1.6 + d.bobSeed) * 0.22;
      const tx = cx;
      const tz = cz;
      g.position.x += (tx - g.position.x) * Math.min(1, dt * 1.6);
      g.position.z += (tz - g.position.z) * Math.min(1, dt * 1.6);
      g.position.y += ((d.altitude + bob) - g.position.y) * Math.min(1, dt * 2.2);
      d.position.copy(g.position);

      const dist = Math.hypot(playerPos.x - g.position.x, playerPos.z - g.position.z);
      const alertByRange = dist < COMBAT.droneAlertRange;
      const alertByMemory = d.alertUntil > this.time;
      d.alert = active && !this.player.dead && (alertByRange || alertByMemory);

      if (d.alert) {
        const look = new THREE.Vector3(playerPos.x, g.position.y - 0.4, playerPos.z);
        g.lookAt(look);
        d.cone.material.opacity = 0.055 + Math.sin(t * 5) * 0.015;
        d.eyeMat.color.setRGB(2.6, 0.12, 0.28);
        d.fireTimer -= dt;
        const inFireRange = dist < COMBAT.droneFireRange;
        if (inFireRange) {
          // LOS is the expensive part: cache it at 0.15 s per drone.
          d.losTimer -= dt;
          if (d.losTimer <= 0) {
            d.losTimer = COMBAT.droneLosCache;
            d.losClear = !this.los || !this.los.segmentBlocked(g.position, playerChest, COMBAT.losPadding);
          }
        }
        if (d.fireTimer <= 0 && inFireRange && d.losClear) {
          this.fire(d, playerChest);
          d.fireTimer = 2.0 + Math.random() * 1.2;
        }
      } else {
        d.cone.material.opacity = 0;
        d.eyeMat.color.setRGB(1.2, 0.06, 0.1);
        d.fireTimer = Math.min(d.fireTimer, 2.0);
      }

      for (const r of d.rotors) r.rotation.y += dt * 22;
      d.shell.rotation.z += dt * 0.7;

      // disabled drones lose their beam colour
      if (d.state === 'reviving') {
        g.position.y += (d.altitude - g.position.y) * Math.min(1, dt * 2);
        if (Math.abs(g.position.y - d.altitude) < 0.2) d.state = 'patrol';
      }
    }

    this.updateProjectiles(dt, playerChest, playerPos);
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.t += dt;
      e.update?.(e.t, dt);
      if (e.t >= e.duration) { e.dispose(); this.effects.splice(i, 1); }
    }
  }

  fire(d, target) {
    const origin = d.group.position.clone();
    origin.z += 0.6;
    const dir = target.clone().sub(origin).normalize();
    const speed = 26;
    const vel = dir.multiplyScalar(speed);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.18, 0.28).multiplyScalar(3.2), toneMapped: false }),
    );
    const holder = new THREE.Group();
    holder.position.copy(origin);
    holder.add(core);
    if (glowTex) {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: new THREE.Color(1, 0.2, 0.35).multiplyScalar(1.6),
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }));
      glow.scale.set(1.6, 1.6, 1);
      holder.add(glow);
    }
    this.group.add(holder);
    this.projectiles.push({ group: holder, vel, life: 4.5, radius: 0.22, owner: d });
    this.onEvent({ type: 'droneShot', position: origin.clone() });
  }

  updateProjectiles(dt, chest, playerPos) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      const prev = p.group.position.clone();
      p.group.position.addScaledVector(p.vel, dt);
      const next = p.group.position.clone();
      const travel = prev.distanceTo(next);
      if (this.los && travel > 0.001) {
        const wallDistance = this.los.segmentHitDistance(prev, next, 0.08);
        if (wallDistance < travel) {
          const hitPoint = prev.clone().addScaledVector(next.clone().sub(prev), Math.max(0, wallDistance / travel));
          this.spawnHit(hitPoint, 0xff4a6a, true);
          this.removeProjectile(i);
          continue;
        }
      }
      const dist = p.group.position.distanceTo(chest);
      if (dist < 1.15) {
        this.player.damage(13, p.group.position.clone());
        this.spawnHit(p.group.position, 0xff4a6a);
        this.removeProjectile(i);
        continue;
      }
      if (p.group.position.y < 0.15 || p.life <= 0) {
        this.spawnHit(p.group.position, 0xff4a6a, true);
        this.removeProjectile(i);
      }
    }
  }

  removeProjectile(i) {
    const p = this.projectiles[i];
    p.group.removeFromParent();
    p.group.traverse((o) => {
      if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); }
      if (o.isSprite) o.material.dispose();
    });
    this.projectiles.splice(i, 1);
  }

  query() {
    return this.drones.filter((d) => d.state !== 'disabled' && d.state !== 'dormant');
  }

  alertCountNear(position, radius) {
    if (!position) return 0;
    const radiusSq = radius * radius;
    let count = 0;
    for (const d of this.drones) {
      if (d.state === 'disabled' || d.state === 'dormant' || !d.alert) continue;
      const dx = d.position.x - position.x;
      const dz = d.position.z - position.z;
      if (dx * dx + dz * dz <= radiusSq) count += 1;
    }
    return count;
  }

  damage(drone, amount, source) {
    if (!drone || drone.state === 'disabled' || drone.state === 'dormant') return;
    // Getting shot is a louder stimulus than the 42 m patrol radius: the
    // drone remembers the player for six seconds and shortens its trigger.
    drone.alert = true;
    drone.alertUntil = this.time + COMBAT.droneAlertMemory;
    drone.fireTimer = Math.min(drone.fireTimer, COMBAT.droneFireRetry);
    if (amount >= 99) {
      this.disable(drone, source);
      return;
    }
    drone.hp -= amount;
    drone.flash = 0.18;
    this.spawnHit(drone.position, 0x5af7ff);
    if (drone.hp <= 0) this.disable(drone, source);
  }

  disable(drone, source) {
    if (drone.state === 'disabled' || drone.state === 'dormant') return;
    drone.state = 'disabled';
    drone.disabledTimer = 13.5;
    drone.disabledBy = 'weapon';
    drone.hp = 0;
    drone.cone.material.opacity = 0;
    this.spawnSparks(drone.position, 26);
    this.onDisable(drone, source);
  }

  /* W7: the junction box EMP is a route tool, not a kill. It disables
     drones inside the blast, but deliberately skips onDisable so score,
     dronesDown and CHAIN remain untouched. */
  emp(position, radius = 10, duration = 4) {
    if (!position) return 0;
    const r2 = radius * radius;
    let affected = 0;
    for (const d of this.drones) {
      if (d.state === 'disabled' || d.state === 'dormant') continue;
      const dx = d.position.x - position.x;
      const dz = d.position.z - position.z;
      if (dx * dx + dz * dz > r2) continue;
      d.state = 'disabled';
      d.disabledTimer = duration;
      d.disabledBy = 'emp';
      d.alert = false;
      d.alertUntil = 0;
      d.losClear = false;
      d.fireTimer = 999;
      d.cone.material.opacity = 0;
      d.eyeMat.color.setRGB(0.1, 0.03, 0.05);
      d.accent.emissiveIntensity = 0.35;
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        if (this.projectiles[i].owner === d) this.removeProjectile(i);
      }
      this.spawnSparks(d.position, 12);
      affected += 1;
    }
    this.spawnEmpWave(position, radius);
    return affected;
  }

  /* W7: ground-plane read of the EMP radius. The shockwave sells the hit;
     the thin edge ring marks the actual 10m boundary without adding a
     permanent world outline. Both live on the drone effect budget. */
  spawnEmpWave(position, radius) {
    const y = 0.07;
    const shockGeo = new THREE.RingGeometry(0.94, 1.0, 96);
    const shockMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x6ff6ff).multiplyScalar(1.7),
      transparent: true, opacity: 0.82, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const shock = new THREE.Mesh(shockGeo, shockMat);
    shock.rotation.x = -Math.PI / 2;
    shock.position.set(position.x, y, position.z);
    this.group.add(shock);
    this.effects.push({
      group: shock, t: 0, duration: 0.62,
      update: (t) => {
        const p = Math.min(1, t / 0.62);
        shock.scale.setScalar(1 + p * (radius - 1));
        shockMat.opacity = 0.82 * (1 - p);
      },
      dispose: () => { shock.removeFromParent(); shockGeo.dispose(); shockMat.dispose(); },
    });

    const edgeGeo = new THREE.RingGeometry(Math.max(0.1, radius - 0.10), radius, 128);
    const edgeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x2ce7ff).multiplyScalar(1.15),
      transparent: true, opacity: 0.22, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const edge = new THREE.Mesh(edgeGeo, edgeMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(position.x, y, position.z);
    this.group.add(edge);
    this.effects.push({
      group: edge, t: 0, duration: 1.25,
      update: (t) => { edgeMat.opacity = 0.22 * Math.max(0, 1 - t / 1.25); },
      dispose: () => { edge.removeFromParent(); edgeGeo.dispose(); edgeMat.dispose(); },
    });
  }

  /* W3: a captured node puts its whole patrol to sleep. This must also
     clear a disabled drone (no revive later) and remove in-flight shots. */
  suppressTerminal(termId) {
    let count = 0;
    for (const d of this.drones) {
      if (d.terminal?.id !== termId) continue;
      d.state = 'dormant';
      d.disabledTimer = 0;
      d.disabledBy = null;
      d.alert = false;
      d.alertUntil = 0;
      d.losClear = false;
      d.fireTimer = 999;
      d.cone.material.opacity = 0;
      d.eyeMat.color.setRGB(0.10, 0.03, 0.05);
      d.accent.emissiveIntensity = 0.35;
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        if (this.projectiles[i].owner === d) this.removeProjectile(i);
      }
      count += 1;
    }
    return count;
  }

  reviveDrone(drone) {
    drone.state = 'reviving';
    drone.hp = drone.maxHp;
    drone.disabledTimer = 0;
    drone.disabledBy = null;
    drone.fireTimer = 2.0;
    drone.group.rotation.set(0, 0, 0);
    drone.eyeMat.color.setRGB(1.2, 0.06, 0.1);
    drone.accent.emissiveIntensity = 2.2;
  }

  spawnHit(pos, color, small = false) {
    const mat = new THREE.SpriteMaterial({
      map: glowTex, color: new THREE.Color(color).multiplyScalar(2),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const s = new THREE.Sprite(mat);
    s.position.copy(pos);
    s.scale.set(1.2, 1.2, 1);
    this.group.add(s);
    const start = s.scale.x;
    this.effects.push({
      group: s, t: 0, duration: small ? 0.3 : 0.5,
      update: (t) => {
        s.scale.setScalar(start * (1 + t * 5));
        s.material.opacity = Math.max(0, 1 - t / (small ? 0.3 : 0.5));
      },
      dispose: () => { s.removeFromParent(); mat.dispose(); },
    });
  }

  spawnSparks(pos, count = 8) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 0.4;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 0.4;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 0.4;
      vel.push(new THREE.Vector3((Math.random() - 0.5) * 4, Math.random() * 4, (Math.random() - 0.5) * 4));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(1, 0.7, 0.25).multiplyScalar(2.4), size: 0.1,
      transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const points = new THREE.Points(geo, mat);
    points.position.copy(pos);
    this.group.add(points);
    const posAttr = geo.attributes.position;
    this.effects.push({
      group: points, t: 0, duration: 0.55,
      update: (t, dt) => {
        for (let i = 0; i < count; i++) {
          vel[i].y -= 9 * dt;
          posAttr.setXYZ(i,
            posAttr.getX(i) + vel[i].x * dt,
            posAttr.getY(i) + vel[i].y * dt,
            posAttr.getZ(i) + vel[i].z * dt);
        }
        posAttr.needsUpdate = true;
        mat.opacity = 1 - t / 0.55;
      },
      dispose: () => { points.removeFromParent(); geo.dispose(); mat.dispose(); },
    });
  }

  reset() {
    for (const d of this.drones) {
      d.state = 'patrol';
      d.hp = d.maxHp;
      d.disabledTimer = 0;
      d.disabledBy = null;
      d.flash = 0;
      d.alert = false;
      d.alertUntil = 0;
      d.losTimer = 0;
      d.losClear = false;
      d.fireTimer = 1.2 + Math.random() * 1.6;
      d.cone.material.opacity = 0;
      d.eyeMat.color.setRGB(1.2, 0.06, 0.1);
      d.accent.emissiveIntensity = 2.2;
      d.group.rotation.set(0, 0, 0);
      d.group.position.copy(d.terminal.position);
      d.group.position.y = d.altitude;
      d.position.copy(d.group.position);
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) this.removeProjectile(i);
    this.projectiles.length = 0;
    for (const e of this.effects) e.dispose?.();
    this.effects.length = 0;
  }
}
