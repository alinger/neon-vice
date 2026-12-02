import * as THREE from 'three';
import { NEON } from '../world/Neon.js';
import { COMBAT } from './GameConfig.js';

/* ------------------------------------------------------------------
   Linear ability casting, adapted from the LinearAbiltyCastingThreeJS
   idea: arm an ability, aim along the ground, click to release. Two
   line casts (pulse / ion blade) and one zone cast (static field).
   The targeting indicators are SDF shaders drawn in metres, not
   stretched sprites, so the arrow keeps its proportions at any range.
------------------------------------------------------------------- */

const ABILITIES = {
  pulse: {
    ID: 'pulse', name: '脉冲波', en: 'PULSE WAVE', key: 'Q', keyCode: 'KeyQ',
    color: NEON.cyan, accent: NEON.mint, cost: 22, cooldown: 4.4, range: COMBAT.pulseRange, minRange: 3, width: 5.4,
    desc: '沿瞄准方向推出一道电磁冲击波',
  },
  field: {
    id: 'field', name: '静电域', en: 'STATIC FIELD', key: 'R', keyCode: 'KeyR',
    color: NEON.violet, accent: NEON.magenta, cost: 34, cooldown: 8.5, range: COMBAT.fieldRange, minRange: 2, radius: COMBAT.fieldRadius,
    desc: '在目标区域展开静电场，瘫痪范围内无人机',
  },
  lance: {
    id: 'lance', name: '离子切割', en: 'ION BLADE', key: 'F', keyCode: 'KeyF',
    color: NEON.magenta, accent: NEON.amber, cost: 28, cooldown: 6.5, range: COMBAT.lanceRange, minRange: 3, width: 2.6,
    desc: '沿瞄准线拉起一道高能离子刃',
  },
};

const arrowVert = /* glsl */`
  varying vec2 vUv;
  void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
`;

const arrowFrag = /* glsl */`
  varying vec2 vUv;
  uniform vec2 uSize;
  uniform float uTime;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uValid;

  float sdBox(vec2 p, vec2 b){
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
  }
  float sdTriangle(vec2 p, vec2 p0, vec2 p1, vec2 p2){
    vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
    vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
    vec2 q0 = v0 - e0 * clamp(dot(v0,e0)/dot(e0,e0), 0.0, 1.0);
    vec2 q1 = v1 - e1 * clamp(dot(v1,e1)/dot(e1,e1), 0.0, 1.0);
    vec2 q2 = v2 - e2 * clamp(dot(v2,e2)/dot(e2,e2), 0.0, 1.0);
    float s = sign(e0.x*e2.y - e0.y*e2.x);
    vec2 d = min(min(vec2(dot(q0,q0), s*(v0.x*e0.y-v0.y*e0.x)),
                     vec2(dot(q1,q1), s*(v1.x*e1.y-v1.y*e1.x))),
                     vec2(dot(q2,q2), s*(v2.x*e2.y-v2.y*e2.x)));
    return -sqrt(d.x) * sign(d.y);
  }

  void main(){
    float L = uSize.y;
    vec2 p = vec2((vUv.x - 0.5) * uSize.x, vUv.y * L);

    float dShaft = sdBox(p - vec2(0.0, (1.5 + L - 3.2) * 0.5), vec2(0.52, (L - 4.7) * 0.5));
    float dHead = sdTriangle(p, vec2(0.0, L - 0.4), vec2(-2.5, L - 3.6), vec2(2.5, L - 3.6));
    float d = min(dShaft, dHead);

    float edge = smoothstep(0.07, 0.0, abs(d));
    float fill = smoothstep(0.0, -0.9, d);
    float glow = exp(-abs(d) * 3.2);

    // chevrons marching toward the tip
    float chev = sin((p.y * 1.25 - abs(p.x) * 1.9) - uTime * 9.0);
    chev = smoothstep(0.55, 0.9, chev) * fill * 0.55;

    // ring at the caster and a cap at the far end
    float ring = smoothstep(0.08, 0.0, abs(length(p) - 1.15));
    float cap = smoothstep(0.06, 0.0, abs(length(p) - L + 0.15));

    vec3 col = mix(uColor, uAccent, smoothstep(2.0, L * 0.72, p.y));
    float alpha = edge * 1.25 + fill * 0.16 + glow * 0.30 + chev + ring * 0.75 + cap * 0.8;
    alpha *= uValid;

    // desaturate and pulse red when the target is out of range
    if (uValid < 0.5) col = vec3(1.0, 0.22, 0.30);
    gl_FragColor = vec4(col * (1.6 + edge * 2.2), alpha * 0.9);
  }
`;

const zoneFrag = /* glsl */`
  varying vec2 vUv;
  uniform float uRadius;
  uniform float uTime;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  uniform float uValid;

  void main(){
    vec2 p = (vUv - 0.5) * 2.0 * uRadius;
    float r = length(p);
    float ang = atan(p.y, p.x);

    float rim = smoothstep(0.20, 0.0, abs(r - uRadius));
    float outer = smoothstep(0.55, 0.0, abs(r - uRadius + 0.45)) * 0.35;
    float inner = smoothstep(0.05, 0.0, abs(r - 1.1)) * 0.7;

    float contours = smoothstep(0.10, 0.0, abs(mod(r - uTime * 1.6, 2.6) - 1.3)) * 0.20;
    float spokes = smoothstep(0.03, 0.0, abs(sin(ang * 4.0 + uTime * 0.8))) * 0.12 * smoothstep(1.0, 3.0, r);
    float cross = smoothstep(0.04, 0.0, abs(p.x)) + smoothstep(0.04, 0.0, abs(p.y));
    cross *= smoothstep(uRadius, uRadius * 0.55, r) * 0.5;

    vec3 col = mix(uColor, uAccent, smoothstep(0.0, uRadius, r));
    if (uValid < 0.5) col = vec3(1.0, 0.2, 0.28);
    float alpha = rim * 1.4 + outer + inner + contours + spokes + cross;
    alpha *= uValid * 0.85;
    gl_FragColor = vec4(col * 2.0, alpha);
  }
`;

const swordFrag = /* glsl */`
  varying vec2 vUv;
  uniform float uTime;
  uniform float uFade;
  uniform vec3 uColor;
  uniform vec3 uAccent;
  void main(){
    float core = smoothstep(0.5, 0.0, abs(vUv.y - 0.28)) * 0.9;
    float beam = smoothstep(0.98, 0.55, abs(vUv.y - 0.5)) * 0.35;
    float tipFade = smoothstep(1.0, 0.72, vUv.y);
    float scan = smoothstep(0.4, 0.9, sin(vUv.x * 60.0 - uTime * 30.0)) * 0.35;
    vec3 col = mix(uColor, uAccent, vUv.y);
    float a = (core + beam + scan) * tipFade * uFade;
    gl_FragColor = vec4(col * (2.4 + core), a * 1.2);
  }
`;

function makeWaveTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.28)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.28)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 128);
  const h = g.createLinearGradient(0, 0, 256, 0);
  h.addColorStop(0, 'rgba(0,0,0,0)');
  h.addColorStop(0.2, 'rgba(0,0,0,1)');
  h.addColorStop(0.8, 'rgba(0,0,0,1)');
  h.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = h;
  g.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class AbilitySystem {
  constructor({ scene, player, camera, effectsGroup, los, onEvent, onDroneHit, onPropHit }) {
    this.scene = scene;
    this.player = player;
    this.camera = camera;
    this.group = effectsGroup;
    this.los = los || null;
    this.onEvent = onEvent || (() => {});
    this.onDroneHit = onDroneHit || (() => {});
    this.onPropHit = onPropHit || (() => {});

    this.abilities = ABILITIES;
    this.cooldowns = { pulse: 0, field: 0, lance: 0 };
    this.energy = 100;
    this.maxEnergy = 100;
    this.lastEnergyUse = -10;
    this.armed = null;
    this.time = 0;
    this.aimPoint = new THREE.Vector3(0, 0, 0);
    this.aimDir = new THREE.Vector3(0, 0, 1);
    this.aimDistance = 0;
    this.valid = true;
    this.blocked = false;
    this.effects = [];
    this.shake = 0;
    this.flash = 0;

    this.waveTex = makeWaveTexture();
    this.buildIndicators();
  }

  buildIndicators() {
    const arrowGeo = new THREE.PlaneGeometry(1, 1);
    arrowGeo.rotateX(-Math.PI / 2);
    this.arrowMat = new THREE.ShaderMaterial({
      vertexShader: arrowVert, fragmentShader: arrowFrag,
      uniforms: {
        uSize: { value: new THREE.Vector2(5.4, 20) },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(NEON.cyan) },
        uAccent: { value: new THREE.Color(NEON.mint) },
        uValid: { value: 1 },
      },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.arrow = new THREE.Mesh(arrowGeo, this.arrowMat);
    this.arrow.frustumCulled = false;
    this.arrow.renderOrder = 8;
    this.group.add(this.arrow);

    const zoneGeo = new THREE.PlaneGeometry(1, 1);
    zoneGeo.rotateX(-Math.PI / 2);
    this.zoneMat = new THREE.ShaderMaterial({
      vertexShader: arrowVert, fragmentShader: zoneFrag,
      uniforms: {
        uRadius: { value: 7 },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(NEON.violet) },
        uAccent: { value: new THREE.Color(NEON.magenta) },
        uValid: { value: 1 },
      },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.zone = new THREE.Mesh(zoneGeo, this.zoneMat);
    this.zone.frustumCulled = false;
    this.zone.renderOrder = 8;
    this.group.add(this.zone);

    this.arrow.visible = false;
    this.zone.visible = false;
  }

  arm(id) {
    if (this.player.dead || this.player.isDriving) return;
    const a = this.abilities[id];
    if (!a) return;
    if (this.armed === id) { this.cancel(); return; }
    this.armed = id;
    if (id === 'field') {
      this.zoneMat.uniforms.uRadius.value = a.radius;
      this.zone.scale.setScalar(a.radius * 2);
      this.zone.visible = true;
      this.arrow.visible = false;
    } else {
      this.arrowMat.uniforms.uSize.value.set(a.width, a.range);
      this.arrow.visible = true;
      this.zone.visible = false;
      this.arrowMat.uniforms.uColor.value.setHex(a.color);
      this.arrowMat.uniforms.uAccent.value.setHex(a.accent);
    }
    // Evaluate immediately so the indicator does not wait for the next frame
    // (important on low-FPS software renderers and at the exact key press).
    this.updateAim();
    this.onEvent({ type: 'arm', id });
  }

  cancel() {
    if (!this.armed) return;
    this.armed = null;
    this.arrow.visible = false;
    this.zone.visible = false;
    this.onEvent({ type: 'cancel' });
  }

  toggle(id) {
    if (this.armed === id) this.cancel();
    else this.arm(id);
  }

  canCast(id) {
    const a = this.abilities[id];
    if (!a) return false;
    return this.cooldowns[id] <= 0 && this.energy >= a.cost;
  }

  addEnergy(amount) {
    if (!Number.isFinite(amount)) return this.energy;
    this.energy = Math.min(this.maxEnergy, Math.max(0, this.energy + amount));
    return this.energy;
  }

  tryCast() {
    if (!this.armed || this.player.dead) return false;
    const id = this.armed;
    const a = this.abilities[id];
    if (!this.canCast(id)) {
      this.onEvent({ type: 'denied', id, reason: this.cooldowns[id] > 0 ? 'cooldown' : 'energy' });
      return false;
    }
    if (!this.valid) {
      this.onEvent({ type: 'denied', id, reason: this.blocked && id === 'field' ? 'blocked' : 'range' });
      return false;
    }
    this.cooldowns[id] = a.cooldown;
    this.energy = Math.max(0, this.energy - a.cost);
    this.lastEnergyUse = this.time;
    this.player.playCastAnim();
    this.shake = Math.max(this.shake, id === 'field' ? 0.35 : 0.6);
    this.flash = Math.max(this.flash, 0.35);

    if (id === 'pulse') this.castPulse(a);
    else if (id === 'field') this.castField(a);
    else this.castLance(a);

    this.onEvent({ type: 'cast', id, point: this.aimPoint.clone(), dir: this.aimDir.clone() });
    this.cancel();
    return true;
  }

  updateAim() {
    if (!this.armed) return;
    const a = this.abilities[this.armed];
    const origin = this.player.position.clone();
    origin.y = 0;
    const point = this.player.getAimPoint(a.range);
    const d = point.clone().sub(origin);
    d.y = 0;
    const desired = d.length();
    if (d.lengthSq() < 0.001) d.set(0, 0, 1);
    const dir = d.normalize();

    // Aim at chest height for the wall test, then report the truncated
    // ground distance. This keeps the ability from skipping a building
    // through its ground-level seam.
    let wallDistance = Infinity;
    if (this.los) {
      const rayStart = origin.clone();
      rayStart.y = 1.4;
      const rayEnd = point.clone();
      rayEnd.y = 1.4;
      const hit = this.los.segmentHitDistance(rayStart, rayEnd, COMBAT.losPadding);
      if (Number.isFinite(hit)) wallDistance = Math.max(0, hit - 0.2);
    }
    this.blocked = wallDistance < desired;
    const distance = this.blocked ? wallDistance : desired;
    this.aimDistance = Math.max(0, distance);
    this.aimDir.copy(dir);
    this.aimPoint.copy(origin).addScaledVector(dir, this.aimDistance);
    this.aimPoint.y = 0;
    this.valid = this.aimDistance >= a.minRange && desired <= a.range + 0.5 &&
      this.canCast(this.armed) && !(this.armed === 'field' && this.blocked);

    const yaw = Math.atan2(this.aimDir.x, this.aimDir.z);
    if (this.armed === 'field') {
      this.zone.position.set(this.aimPoint.x, 0.09, this.aimPoint.z);
      this.zoneMat.uniforms.uValid.value = this.valid ? 1 : 0.35;
    } else {
      this.arrow.position.set(origin.x, 0.08, origin.z);
      this.arrow.rotation.set(0, yaw + Math.PI, 0, 'YXZ');
      this.arrow.scale.set(a.width, Math.max(2, this.aimDistance + 0.4), 1);
      this.arrowMat.uniforms.uSize.value.set(a.width, Math.max(2, this.aimDistance + 0.4));
      this.arrowMat.uniforms.uValid.value = this.valid ? 1 : 0.5;
    }
  }

  update(dt, time) {
    this.time = time;
    for (const k in this.cooldowns) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    if (time - this.lastEnergyUse > 0.7) this.energy = Math.min(this.maxEnergy, this.energy + dt * 12);
    this.updateAim();

    if (this.arrow.visible) this.arrowMat.uniforms.uTime.value = time;
    if (this.zone.visible) this.zoneMat.uniforms.uTime.value = time;
    this.shake = Math.max(0, this.shake - dt * 3);
    this.flash = Math.max(0, this.flash - dt * 4);

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.t += dt;
      e.update?.(dt, e.t);
      if (e.t >= e.duration) {
        e.dispose();
        this.effects.splice(i, 1);
      }
    }
  }

  /* ----------------------------- effects ----------------------------- */

  /** LOS from the player's chest to a target centre; cover blocks ability
      damage even when the target happens to sit inside the cone/width. */
  hasLineTo(target) {
    if (!this.los || !target) return true;
    const from = this.player.position.clone();
    from.y = 1.4;
    const to = target.position.clone();
    if (Number.isFinite(target.colliderY)) to.y = target.colliderY;
    const distance = from.distanceTo(to);
    const hit = this.los.segmentHitDistance(from, to, COMBAT.losPadding);
    return !(hit < distance - 0.2);
  }

  castPulse(a) {
    const start = this.player.position.clone();
    start.y = 0;
    const dir = this.aimDir.clone();
    const len = Math.max(1.5, this.aimDistance - 1.2);
    const origin = start.clone().addScaledVector(dir, 1.2);
    const group = new THREE.Group();
    this.group.add(group);

    // energy wall
    const wallMat = new THREE.MeshBasicMaterial({
      map: this.waveTex, color: new THREE.Color(a.color).multiplyScalar(3.0),
      transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 6.4), wallMat);
    wall.position.copy(origin).setY(3.1);
    const look = wall.position.clone().add(dir);
    wall.lookAt(look);
    group.add(wall);

    // secondary trailing wall
    const wall2 = wall.clone();
    wall2.material = wallMat.clone();
    wall2.material.opacity = 0.35;
    wall2.scale.set(0.8, 1.5, 1);
    group.add(wall2);

    // ground streak
    const streakMat = new THREE.MeshBasicMaterial({
      map: this.waveTex, color: new THREE.Color(a.accent).multiplyScalar(2.4),
      transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const streak = new THREE.Mesh(new THREE.PlaneGeometry(7, 14), streakMat);
    streak.rotation.x = -Math.PI / 2;
    streak.position.copy(origin).addScaledVector(dir, len * 0.5).setY(0.1);
    streak.rotation.z = -Math.atan2(dir.x, dir.z);
    // Scale the fixed 14 m strip to the truncated cast length so the ground
    // trail stops at cover instead of visibly continuing through it.
    streak.scale.y = Math.max(0.5, len / 14);
    group.add(streak);

    // sparks
    const count = 90;
    const pos = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(
        (Math.random() - 0.5) * 7,
        Math.random() * 4 + 0.2,
        (Math.random() - 0.5) * 3,
      );
      vel.push(v);
      pos[i * 3] = (Math.random() - 0.5) * 7;
      pos[i * 3 + 1] = 0.2 + Math.random() * 2.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 2;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: new THREE.Color(a.accent).multiplyScalar(2.5), size: 0.16, transparent: true,
      opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.position.copy(origin).setY(0.1);
    group.add(sparks);

    // targets crossed by the wave
    const targets = [];
    const drones = this.onEvent({ type: 'queryDrones' }) || [];
    for (const d of drones) {
      const rel = d.position.clone().sub(origin);
      rel.y = 0;
      const along = rel.dot(dir);
      const lateral = Math.abs(rel.x * -dir.z + rel.z * dir.x);
      if (along > 0 && along < len && lateral < a.width * 0.5 + 1.2 && this.hasLineTo(d)) {
        targets.push({ drone: d, at: along / len });
      }
    }
    const hitSet = new Set();
    const props = this.onEvent({ type: 'queryDestructibles' }) || [];
    for (const p of props) {
      const rel = p.position.clone().sub(origin);
      rel.y = 0;
      const along = rel.dot(dir);
      const lateral = Math.abs(rel.x * -dir.z + rel.z * dir.x);
      if (along > 0 && along < len && lateral < a.width * 0.5 + 1.0 && this.hasLineTo(p)) {
        targets.push({ prop: p, at: along / len });
      }
    }

    this.effects.push({
      group, t: 0, duration: 0.72,
      update: (dt, t) => {
        const p = Math.min(1, t / 0.55);
        const eased = 1 - Math.pow(1 - p, 2.2);
        const front = origin.clone().addScaledVector(dir, eased * len);
        wall.position.copy(front).setY(3.1);
        wall2.position.copy(front).addScaledVector(dir, -1.4).setY(3.0);
        wall.material.opacity = 0.9 * (1 - p * 0.55);
        wall2.material.opacity = 0.35 * (1 - p * 0.7);
        streak.position.copy(origin).addScaledVector(dir, eased * len * 0.5).setY(0.1);
        streak.material.opacity = 0.55 * (1 - p);
        const sp = sparkGeo.attributes.position;
        for (let i = 0; i < count; i++) {
          sp.setXYZ(i,
            sp.getX(i) + vel[i].x * dt,
            sp.getY(i) + vel[i].y * dt - 6 * dt * dt,
            sp.getZ(i) + vel[i].z * dt);
        }
        sp.needsUpdate = true;
        sparks.position.copy(front).setY(0.1);
        sparkMat.opacity = 0.9 * (1 - p * 0.6);
        for (const target of targets) {
          if (target.prop) {
            if (!hitSet.has(target.prop) && p >= target.at) {
              hitSet.add(target.prop);
              this.onPropHit(target.prop, 1, 'pulse');
            }
            continue;
          }
          if (!hitSet.has(target.drone) && p >= target.at) {
            hitSet.add(target.drone);
            this.onDroneHit(target.drone, 1, 'pulse');
          }
        }
      },
      dispose: () => {
        group.removeFromParent();
        wall.geometry.dispose(); wall2.geometry.dispose(); streak.geometry.dispose();
        wallMat.dispose(); wall2.material.dispose(); streakMat.dispose();
        sparkGeo.dispose(); sparkMat.dispose();
      },
    });
  }

  castField(a) {
    const center = this.aimPoint.clone();
    center.y = 0;
    const group = new THREE.Group();
    this.group.add(group);

    const discMat = new THREE.ShaderMaterial({
      vertexShader: arrowVert, fragmentShader: zoneFrag,
      uniforms: {
        uRadius: { value: a.radius }, uTime: { value: 0 },
        uColor: { value: new THREE.Color(a.color) }, uAccent: { value: new THREE.Color(a.accent) }, uValid: { value: 1 },
      },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(a.radius * 2, a.radius * 2), discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(center.x, 0.1, center.z);
    group.add(disc);

    const cageMat = new THREE.MeshBasicMaterial({
      map: this.waveTex, color: new THREE.Color(a.accent).multiplyScalar(1.8),
      transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(a.radius, a.radius, 7.4, 36, 1, true), cageMat);
    cage.position.set(center.x, 3.7, center.z);
    group.add(cage);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(a.radius, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(a.color).multiplyScalar(1.2), wireframe: true,
        transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
      }),
    );
    dome.position.set(center.x, 0.1, center.z);
    group.add(dome);

    const drones = this.onEvent({ type: 'queryDrones' }) || [];
    for (const d of drones) {
      const flat = d.position.clone(); flat.y = 0;
      if (flat.distanceTo(center) <= a.radius + 0.5 && this.hasLineTo(d)) this.onDroneHit(d, 99, 'field');
    }
    const props = this.onEvent({ type: 'queryDestructibles' }) || [];
    for (const p of props) {
      const flat = p.position.clone(); flat.y = 0;
      if (flat.distanceTo(center) <= a.radius + 0.3 && this.hasLineTo(p)) this.onPropHit(p, 99, 'field');
    }

    this.effects.push({
      group, t: 0, duration: 2.8,
      update: (dt, t) => {
        discMat.uniforms.uTime.value = t;
        const inP = Math.min(1, t / 0.35);
        const outP = Math.max(0, (t - 2.1) / 0.7);
        cage.scale.setScalar(0.2 + inP * 0.8 + outP * 0.15);
        cage.material.opacity = 0.5 * (1 - outP);
        dome.scale.setScalar(0.2 + inP * 0.8);
        dome.rotation.y += dt * 0.4;
        dome.material.opacity = 0.18 * (1 - outP);
        discMat.uniforms.uValid.value = 1 - outP;
      },
      dispose: () => {
        group.removeFromParent();
        disc.geometry.dispose(); discMat.dispose();
        cage.geometry.dispose(); cageMat.dispose();
        dome.geometry.dispose(); dome.material.dispose();
      },
    });
  }

  castLance(a) {
    const start = this.player.position.clone();
    start.y = 0;
    const dir = this.aimDir.clone();
    const len = Math.max(2, this.aimDistance);
    const group = new THREE.Group();
    this.group.add(group);

    const mat = new THREE.ShaderMaterial({
      vertexShader: arrowVert, fragmentShader: swordFrag,
      uniforms: {
        uTime: { value: this.time },
        uFade: { value: 1 },
        uColor: { value: new THREE.Color(a.color) },
        uAccent: { value: new THREE.Color(a.accent) },
      },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    });
    const blade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    blade.scale.set(len, 9.5, 1);
    const yaw = Math.atan2(dir.x, dir.z);
    blade.position.copy(start).addScaledVector(dir, len / 2).setY(4.75);
    blade.rotation.y = yaw - Math.PI / 2;
    group.add(blade);

    const groundMat = new THREE.MeshBasicMaterial({
      map: this.waveTex, color: new THREE.Color(a.accent).multiplyScalar(2.2),
      transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1.4, len), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.rotation.z = -yaw;
    ground.position.copy(start).addScaledVector(dir, len / 2).setY(0.1);
    group.add(ground);

    const burst = new THREE.Mesh(
      new THREE.TorusGeometry(1.6, 0.12, 6, 28),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(a.accent).multiplyScalar(3), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
    );
    burst.position.copy(start).addScaledVector(dir, len);
    burst.rotation.x = Math.PI / 2;
    group.add(burst);

    const drones = this.onEvent({ type: 'queryDrones' }) || [];
    for (const d of drones) {
      const rel = d.position.clone().sub(start);
      rel.y = 0;
      const along = rel.dot(dir);
      const lateral = Math.abs(rel.x * -dir.z + rel.z * dir.x);
      if (along > 1 && along < len && lateral < a.width * 0.5 + 1.0 && this.hasLineTo(d)) this.onDroneHit(d, 2, 'lance');
    }
    const props = this.onEvent({ type: 'queryDestructibles' }) || [];
    for (const p of props) {
      const rel = p.position.clone().sub(start);
      rel.y = 0;
      const along = rel.dot(dir);
      const lateral = Math.abs(rel.x * -dir.z + rel.z * dir.x);
      if (along > 1 && along < len && lateral < a.width * 0.5 + 0.8 && this.hasLineTo(p)) this.onPropHit(p, 2, 'lance');
    }

    this.effects.push({
      group, t: 0, duration: 0.42,
      update: (dt, t) => {
        mat.uniforms.uTime.value = this.time;
        const p = t / 0.42;
        mat.uniforms.uFade.value = 1 - p;
        groundMat.opacity = 0.5 * (1 - p);
        burst.scale.setScalar(1 + p * 2.4);
        burst.material.opacity = 0.9 * (1 - p);
      },
      dispose: () => {
        group.removeFromParent();
        blade.geometry.dispose(); mat.dispose(); ground.geometry.dispose(); groundMat.dispose();
        burst.geometry.dispose(); burst.material.dispose();
      },
    });
  }

  /** small screen-shake offset applied to the HUD, and a cast flash */
  getScreenState() {
    return { shake: this.shake, flash: this.flash };
  }
}
