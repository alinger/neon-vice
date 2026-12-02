import * as THREE from 'three';
import { makeGlowSprite } from '../world/Neon.js';
import { COMBAT } from './GameConfig.js';

/* ------------------------------------------------------------------
   NEON-9: the sidearm the player starts with.
   Hitscan pistol with a visible model in the right hand area, tracer,
   muzzle flash and impact glow. It can damage drones and breakables;
   abilities remain on Q / R / F and still own the left click when armed.
------------------------------------------------------------------- */

const MAX_AMMO = 18;

function makeGunModel() {
  const group = new THREE.Group();
  group.name = 'neon-9-pistol';
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1b2030, roughness: 0.28, metalness: 0.78, emissive: 0x0a2c36, emissiveIntensity: 0.7 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x09090f, roughness: 0.62, metalness: 0.4 });
  const neonMat = new THREE.MeshBasicMaterial({ color: 0x2ce7ff, toneMapped: false });

  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.058, 0.23), bodyMat);
  slide.position.set(0, 0.026, 0.02);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.018, 0.22), darkMat);
  top.position.set(0, 0.061, 0.02);
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.13), neonMat);
  barrel.position.set(0, 0.047, 0.105);
  const sideStrip = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.034, 0.19), neonMat);
  sideStrip.position.set(-0.030, 0.020, 0.015);
  const sideStrip2 = sideStrip.clone();
  sideStrip2.position.x = 0.030;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.115, 0.062), bodyMat);
  grip.position.set(0, -0.045, -0.065);
  grip.rotation.x = -0.18;
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 5, 12, Math.PI), darkMat);
  guard.rotation.y = Math.PI / 2;
  guard.rotation.z = Math.PI / 2;
  guard.position.set(0, -0.025, 0.01);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.020, 0.035), neonMat);
  sight.position.set(0, 0.078, -0.08);
  const magazine = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.036, 0.10), neonMat);
  magazine.position.set(0, -0.100, -0.060);
  const gripNeon = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.040), new THREE.MeshBasicMaterial({ color: 0xff3f9e, toneMapped: false }));
  gripNeon.position.set(0, -0.092, -0.070);

  for (const m of [slide, top, grip, guard, sight, magazine, gripNeon]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  group.add(slide, top, barrel, sideStrip, sideStrip2, grip, guard, sight, magazine, gripNeon);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.047, 0.175);
  group.add(muzzle);
  return { group, muzzle };
}

export class WeaponSystem {
  constructor({ player, camera, drones, destructibles, effectsGroup, los, onShot, onDroneHit, onPropHit }) {
    this.player = player;
    this.camera = camera;
    this.drones = drones;
    this.destructibles = destructibles;
    this.effectsGroup = effectsGroup;
    this.los = los || null;
    this.onShot = onShot || (() => {});
    this.onDroneHit = onDroneHit || (() => {});
    this.onPropHit = onPropHit || (() => {});

    this.owned = true;
    this.ammo = MAX_AMMO;
    this.maxAmmo = MAX_AMMO;
    this.maxRange = COMBAT.weaponRange;
    this.cooldown = 0;
    this.reloading = 0;
    this.reloadDuration = 1.15;
    this.fireInterval = 0.26;
    this.visible = true;
    this.effects = [];

    this.tmpOrigin = new THREE.Vector3();
    this.tmpDir = new THREE.Vector3();
    this.tmpRel = new THREE.Vector3();
    this.tmpCenter = new THREE.Vector3();
    this.glowTex = makeGlowSprite('#9dfaff', 64);

    const model = player.model;
    const parent = model?.parent;
    const built = makeGunModel();
    this.gunGroup = built.group;
    this.muzzle = built.muzzle;
    // The player rig is authored in centimetres (hand world scale ~0.01);
    // the gun is attached to the capsule in metres so it stays readable.
    this.gunGroup.position.set(-0.37, -0.48, 0.05);
    this.gunGroup.rotation.y = -0.55;
    this.gunGroup.scale.setScalar(1.5);
    this.basePos = this.gunGroup.position.clone();
    this.baseRotY = this.gunGroup.rotation.y;
    this.recoil = 0;
    if (parent) parent.add(this.gunGroup);

    this.muzzleFlash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glowTex,
      color: new THREE.Color('#d8fbff'),
      transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    this.muzzleFlash.position.copy(this.muzzle.position);
    this.muzzleFlash.scale.setScalar(0.16);
    this.gunGroup.add(this.muzzleFlash);

    this.muzzleLight = 0;
    this.lastShotHit = null;
  }

  get muzzleWorld() {
    const p = new THREE.Vector3();
    this.muzzle.getWorldPosition(p);
    return p;
  }

  acquire() {
    const origin = this.camera.getWorldPosition(this.tmpOrigin);
    const dir = this.camera.getWorldDirection(this.tmpDir).normalize();
    let best = null;

    const consider = (type, target, center, radius) => {
      const rel = center.clone().sub(origin);
      const along = rel.dot(dir);
      if (along < 1.2 || along > this.maxRange) return;
      const perpSq = rel.lengthSq() - along * along;
      if (perpSq > radius * radius) return;
      // A candidate behind a building is not a candidate: the pistol must
      // respect the same cover the drone fire does.
      if (this.los) {
        const wall = this.los.segmentHitDistance(origin, center, COMBAT.losPadding);
        if (wall < along - 0.15) return;
      }
      if (!best || along < best.along) {
        best = { type, target, along, point: origin.clone().addScaledVector(dir, along) };
      }
    };

    for (const d of this.drones?.query?.() || []) {
      consider('drone', d, d.position, 0.85);
    }
    for (const p of this.destructibles?.query?.() || []) {
      const center = p.position.clone();
      center.y = p.colliderY;
      const radius = Math.max(p.colliderHalf.x, p.colliderHalf.z) + 0.32;
      consider('prop', p, center, radius);
    }
    return best;
  }

  fire() {
    if (!this.owned || this.player.dead || this.player.isDriving) return false;
    if (this.reloading > 0 || this.cooldown > 0) return false;
    if (this.ammo <= 0) {
      this.startReload();
      return false;
    }
    this.ammo -= 1;
    this.cooldown = this.fireInterval;
    this.muzzleLight = 0.06;
    this.muzzleFlash.material.opacity = 0.95;
    this.recoil = 0.9;

    const target = this.acquire();
    const start = this.muzzleWorld;
    const maxEnd = start.clone().addScaledVector(this.tmpDir, this.maxRange);
    let wallDistance = Infinity;
    if (this.los) wallDistance = this.los.segmentHitDistance(start, maxEnd, 0.08);
    let end = maxEnd;
    let targetVisible = target;
    let wallHit = false;

    if (target) {
      const targetDistance = start.distanceTo(target.point);
      if (wallDistance < targetDistance - 0.05) {
        targetVisible = null;
        wallHit = true;
        end = start.clone().addScaledVector(this.tmpDir, Math.max(0.05, wallDistance - 0.02));
      } else {
        end = target.point.clone();
      }
    } else if (wallDistance < this.maxRange) {
      wallHit = true;
      end = start.clone().addScaledVector(this.tmpDir, Math.max(0.05, wallDistance - 0.02));
    }

    this.spawnTracer(start, end, !!targetVisible);
    if (wallHit) this.spawnImpact(end, '#9dfaff');
    if (targetVisible?.type === 'drone') {
      this.onDroneHit(targetVisible.target, 1, 'gun');
      this.spawnImpact(end, '#9dfaff');
    } else if (targetVisible?.type === 'prop') {
      this.onPropHit(targetVisible.target, 1, 'gun');
      this.spawnImpact(end, '#ffd9a8');
    }
    this.lastShotHit = targetVisible || (wallHit ? { type: 'wall', point: end.clone() } : null);
    this.onShot(targetVisible);
    if (this.ammo <= 0) this.startReload();
    return true;
  }

  startReload() {
    if (this.reloading > 0 || this.ammo >= this.maxAmmo) return;
    this.reloading = this.reloadDuration;
  }

  spawnTracer(a, b, hit) {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    const mat = new THREE.LineBasicMaterial({
      color: 0x9dfaff, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const line = new THREE.Line(geo, mat);
    this.effectsGroup.add(line);
    this.effects.push({ type: 'tracer', line, t: 0, life: 0.18 });
  }

  spawnImpact(pos, color) {
    const mat = new THREE.SpriteMaterial({
      map: this.glowTex, color: new THREE.Color(color),
      transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(pos);
    sprite.scale.setScalar(0.34);
    this.effectsGroup.add(sprite);
    this.effects.push({ type: 'impact', sprite, t: 0, life: 0.24 });
  }

  update(dt, active = true) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.recoil = Math.max(0, this.recoil - dt * 8);
    this.gunGroup.position.copy(this.basePos);
    this.gunGroup.position.z -= this.recoil * 0.045;
    this.gunGroup.rotation.y = this.baseRotY;
    this.gunGroup.rotation.x = this.recoil * 0.075;
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        this.reloading = 0;
        this.ammo = this.maxAmmo;
        this.onReloadDone?.();
      }
    }
    this.muzzleLight = Math.max(0, this.muzzleLight - dt);
    if (this.muzzleLight > 0) {
      this.muzzleFlash.material.opacity = 0.9 * (this.muzzleLight / 0.06);
      this.muzzleFlash.scale.setScalar(0.16 + this.muzzleLight * 3.2);
    } else {
      this.muzzleFlash.material.opacity = 0;
    }

    const show = this.visible && active && this.owned && !this.player.dead && !this.player.isDriving;
    this.gunGroup.visible = show;

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.t += dt;
      const p = Math.min(1, e.t / e.life);
      if (e.type === 'tracer') {
        e.line.material.opacity = 0.9 * (1 - p);
        e.line.scale.z = 1;
      } else {
        e.sprite.material.opacity = 0.85 * (1 - p);
        e.sprite.scale.multiplyScalar(1 + dt * 8);
      }
      if (p >= 1) {
        if (e.type === 'tracer') {
          this.effectsGroup.remove(e.line);
          e.line.geometry.dispose();
          e.line.material.dispose();
        } else {
          this.effectsGroup.remove(e.sprite);
          e.sprite.material.dispose();
        }
        this.effects.splice(i, 1);
      }
    }
  }

  clearEffects() {
    for (const e of this.effects) {
      if (e.type === 'tracer') {
        this.effectsGroup.remove(e.line);
        e.line.geometry.dispose();
        e.line.material.dispose();
      } else {
        this.effectsGroup.remove(e.sprite);
        e.sprite.material.dispose();
      }
    }
    this.effects.length = 0;
  }

  reset() {
    this.clearEffects();
    this.ammo = this.maxAmmo;
    this.cooldown = 0;
    this.reloading = 0;
    this.muzzleLight = 0;
    this.recoil = 0;
    this.gunGroup.position.copy(this.basePos);
    this.gunGroup.rotation.x = 0;
    this.gunGroup.rotation.y = this.baseRotY;
    this.lastShotHit = null;
    this.gunGroup.visible = true;
  }
}
