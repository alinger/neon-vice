import * as THREE from 'three';

/* Fast line-of-sight against the city's static box colliders. Buildings in
   Neon Vice are axis-aligned boxes, so an AABB slab test is enough; we never
   raycast the merged render meshes. */

function colliderToBox(collider) {
  const shape = collider?.shape;
  if (!collider || collider.motion !== 'static') return null;
  if (!shape || shape.kind !== 'box' || !shape.halfExtents || !shape.position) return null;
  const min = new THREE.Vector3().copy(shape.position).sub(shape.halfExtents);
  const max = new THREE.Vector3().copy(shape.position).add(shape.halfExtents);
  return new THREE.Box3(min, max);
}

export class LineOfSight {
  constructor(colliders = []) {
    this.boxes = [];
    this.rebuild(colliders);
  }

  rebuild(colliders = []) {
    this.boxes.length = 0;
    for (const collider of colliders) {
      const box = colliderToBox(collider);
      if (box) this.boxes.push(box);
    }
    return this;
  }

  get boxCount() { return this.boxes.length; }

  /**
   * Distance from `from` to the first blocked point along `from -> to`.
   * Returns Infinity when the segment is clear.
   * @param {THREE.Vector3} from
   * @param {THREE.Vector3} to
   * @param {number} padding expands every box, useful for projectile radii
   */
  segmentHitDistance(from, to, padding = 0) {
    if (!from || !to) return Infinity;
    const deltaX = to.x - from.x;
    const deltaY = to.y - from.y;
    const deltaZ = to.z - from.z;
    const length = Math.hypot(deltaX, deltaY, deltaZ);
    if (length < 1e-6) return Infinity;

    let best = Infinity;
    for (const box of this.boxes) {
      let tMin = 0;
      let tMax = 1;
      let blocked = false;

      for (const axis of ['x', 'y', 'z']) {
        const origin = from[axis];
        const direction = to[axis] - origin;
        const min = box.min[axis] - padding;
        const max = box.max[axis] + padding;
        if (Math.abs(direction) < 1e-8) {
          if (origin < min || origin > max) { blocked = true; break; }
          continue;
        }
        let t1 = (min - origin) / direction;
        let t2 = (max - origin) / direction;
        if (t1 > t2) { const swap = t1; t1 = t2; t2 = swap; }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) { blocked = true; break; }
      }

      if (!blocked && tMin <= 1 && tMax >= 0) {
        const hitDistance = tMin * length;
        if (hitDistance < best) best = hitDistance;
      }
    }
    return best;
  }

  segmentBlocked(from, to, padding = 0) {
    return this.segmentHitDistance(from, to, padding) < Infinity;
  }

  pointInside(point, padding = 0) {
    if (!point) return false;
    for (const box of this.boxes) {
      if (box.clone().expandByScalar(padding).containsPoint(point)) return true;
    }
    return false;
  }
}
