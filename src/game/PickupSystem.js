import * as THREE from 'three';
import { makeGlowSprite, NEON } from '../world/Neon.js';

const glow = typeof document !== 'undefined' ? makeGlowSprite('#5af7ff', 96) : null;

/* ------------------------------------------------------------------
   Floating "neon chips" — optional collectibles, one per district
   plus a few tucked around the coast.
------------------------------------------------------------------- */

export class PickupSystem {
  constructor({ scene, points, onCollect }) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'pickups';
    scene.add(this.group);
    this.onCollect = onCollect || (() => {});
    this.items = [];
    this.effects = [];

    const mat = new THREE.MeshStandardMaterial({
      color: 0x071018, emissive: NEON.cyan, emissiveIntensity: 2.6, roughness: 0.2, metalness: 0.85,
    });
    const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.mint).multiplyScalar(2.6), toneMapped: false });

    points.forEach((p, i) => {
      const g = new THREE.Group();
      g.position.set(p.x, 1.35, p.z);
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), mat);
      shard.scale.set(0.7, 1.35, 0.7);
      shard.castShadow = true;
      g.add(shard);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.045, 5, 24), ringMat);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      if (glow) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glow, color: new THREE.Color(NEON.cyan).multiplyScalar(1.4), transparent: true,
          blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
        }));
        s.scale.set(1.8, 1.8, 1);
        g.add(s);
      }
      this.group.add(g);
      this.items.push({ group: g, shard, ring, baseY: 1.35, seed: i * 1.7, collected: false, position: g.position });
    });
  }

  update(dt, t, playerPos) {
    for (const item of this.items) {
      if (item.collected) continue;
      item.group.rotation.y += dt * 1.2;
      item.group.position.y = item.baseY + Math.sin(t * 1.8 + item.seed) * 0.25;
      item.ring.rotation.z += dt * 2.3;
      const d = Math.hypot(item.group.position.x - playerPos.x, item.group.position.z - playerPos.z);
      if (d < 2.2 && Math.abs(item.group.position.y - playerPos.y) < 3) this.collect(item);
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.t += dt;
      e.update?.(e.t);
      if (e.t >= e.duration) { e.dispose(); this.effects.splice(i, 1); }
    }
  }

  collect(item) {
    if (item.collected) return;
    item.collected = true;
    item.group.visible = false;
    this.onCollect(item);
    const pos = item.group.position.clone();
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(NEON.mint).multiplyScalar(3), transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.08, 6, 32), ringMat);
    ring.position.copy(pos);
    ring.rotation.x = Math.PI / 2;
    this.group.add(ring);
    this.effects.push({
      group: ring, t: 0, duration: 0.5,
      update: (t) => {
        ring.scale.setScalar(1 + t * 5);
        ringMat.opacity = 1 - t / 0.5;
      },
      dispose: () => { ring.removeFromParent(); ring.geometry.dispose(); ringMat.dispose(); },
    });
  }

  get collectedCount() { return this.items.filter((i) => i.collected).length; }
  get total() { return this.items.length; }

  reset() {
    for (const item of this.items) {
      item.collected = false;
      item.group.visible = true;
    }
  }
}
