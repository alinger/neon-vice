import * as THREE from 'three';
import { makeGlowSprite, NEON } from '../world/Neon.js';

const glowTex = typeof document !== 'undefined' ? makeGlowSprite('#ffb45c', 96) : null;
const whiteGlowTex = typeof document !== 'undefined' ? makeGlowSprite('#ffffff', 128) : null;

/* ------------------------------------------------------------------
   Procedural 80s sports cars. The drivable ones are handed to
   three-player-controller's vehicle physics; ambient traffic is a
   cheaper kinematic version so the avenue feels alive.
------------------------------------------------------------------- */

function paintMaterial(color) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.46),
    metalness: 0.55,
    roughness: 0.34,
    envMapIntensity: 0.35,
  });
}

function buildWheels(root, list) {
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.28, 12);
  rimGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0b0a10, roughness: 0.85, metalness: 0.2 });
  for (const w of list) {
    const group = new THREE.Group();
    group.name = w.name;
    group.position.set(w.x, 0.36, w.z);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    group.add(tire);
    const rim = new THREE.Mesh(rimGeo, new THREE.MeshStandardMaterial({
      color: 0x2a2836, metalness: 0.9, roughness: 0.25, emissive: 0x1a1020, emissiveIntensity: 0.4,
    }));
    group.add(rim);
    const hub = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 4, 16), new THREE.MeshBasicMaterial({
      color: new THREE.Color(NEON.cyan).multiplyScalar(1.6), toneMapped: false,
    }));
    hub.rotation.y = Math.PI / 2;
    hub.position.x = 0.14;
    group.add(hub);
    root.add(group);
  }
}

export function createCar(color = NEON.magenta) {
  const root = new THREE.Group();
  root.name = 'procedural-car';
  const paint = paintMaterial(color);
  const dark = new THREE.MeshStandardMaterial({ color: 0x121018, metalness: 0.6, roughness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0a1420, metalness: 0.9, roughness: 0.12, emissive: 0x0a1a26, emissiveIntensity: 0.4 });

  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.3, 4.1), dark);
  skirt.position.y = 0.34;
  skirt.castShadow = true;
  root.add(skirt);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.46, 4.25), paint);
  body.position.y = 0.58;
  body.castShadow = body.receiveShadow = true;
  root.add(body);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.24, 1.05), paint);
  nose.position.set(0, 0.85, 1.55);
  nose.rotation.x = -0.06;
  nose.castShadow = true;
  root.add(nose);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.46, 1.85), paint);
  cabin.position.set(0, 1.0, -0.18);
  cabin.castShadow = true;
  root.add(cabin);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.36, 1.5), glass);
  windshield.position.set(0, 1.07, -0.14);
  windshield.rotation.x = -0.05;
  root.add(windshield);

  // roof stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 1.9), new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(1.4), toneMapped: false,
  }));
  stripe.position.set(0, 1.245, -0.18);
  root.add(stripe);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.07, 0.32), paint);
  spoiler.position.set(0, 1.0, -2.02);
  root.add(spoiler);
  for (const sx of [-0.6, 0.6]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.34, 0.07), dark);
    strut.position.set(sx, 0.83, -2.02);
    root.add(strut);
  }

  // lights
  const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.92, 0.75).multiplyScalar(1.7), toneMapped: false });
  const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.08, 0.16).multiplyScalar(1.6), toneMapped: false });
  for (const sx of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.06), headMat);
    hl.position.set(sx, 0.72, 2.1);
    root.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.06), tailMat);
    tl.position.set(sx, 0.76, -2.12);
    root.add(tl);
  }
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.05), tailMat);
  tailBar.position.set(0, 0.76, -2.13);
  root.add(tailBar);

  // neon underglow
  const under = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 5.0),
    new THREE.MeshBasicMaterial({
      map: whiteGlowTex, color: new THREE.Color(color).multiplyScalar(1.2), transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }),
  );
  under.rotation.x = -Math.PI / 2;
  under.position.y = 0.04;
  root.add(under);

  buildWheels(root, [
    { name: 'Wheel_FL', x: -0.95, z: 1.36 },
    { name: 'Wheel_FR', x: 0.95, z: 1.36 },
    { name: 'Wheel_RL', x: -0.95, z: -1.36 },
    { name: 'Wheel_RR', x: 0.95, z: -1.36 },
  ]);

  return root;
}

function createTrafficCar(color) {
  const root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x111018, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.44, 4.0), paint);
  body.position.y = 0.56;
  body.castShadow = true;
  root.add(body);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 1.7), new THREE.MeshStandardMaterial({ color: 0x0a121c, metalness: 0.7, roughness: 0.2 }));
  cabin.position.set(0, 0.98, -0.15);
  root.add(cabin);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.09, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.1, 0.14).multiplyScalar(2.2), toneMapped: false }));
  tail.position.set(0, 0.7, -2.03);
  root.add(tail);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.04), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.9, 0.7).multiplyScalar(2.4), toneMapped: false }));
  head.position.set(0, 0.7, 2.03);
  root.add(head);
  if (glowTex) {
    const g = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex, color: new THREE.Color(1, 0.55, 0.25).multiplyScalar(1.2), transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    g.position.set(0, 0.55, 2.2);
    g.scale.set(2.4, 1.2, 1);
    root.add(g);
  }
  return root;
}

export class WorldVehicles {
  constructor({ scene, player, city, onEvent }) {
    this.scene = scene;
    this.player = player;
    this.city = city;
    this.onEvent = onEvent || (() => {});
    this.vehicles = [];
    this.traffic = [];
    this.time = 0;
    this.headlight = new THREE.SpotLight(0xffe2b0, 0, 45, Math.PI / 4.2, 0.45, 1.4);
    this.headlight.castShadow = false;
    scene.add(this.headlight);
    scene.add(this.headlight.target);
    this.trafficGroup = new THREE.Group();
    scene.add(this.trafficGroup);
  }

  async init() {
    for (const spot of this.city.carSpots) {
      const model = createCar(spot.color);
      const instance = await this.player.controller.loadVehicleModel({
        model,
        position: new THREE.Vector3(spot.x, 0.15, spot.z),
        scale: 1,
        wheelsNames: ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'],
        modelRotation: -Math.PI / 2,
        driverSeatPosition: new THREE.Vector3(-0.62, 1.0, 0.35),
        driverSeatRotation: 0,
        followVehicleDirection: true,
        vehicleDirectionFollowSpeed: 3.2,
        chassis: {
          density: 1.15,
          linearDamping: 0.06,
          angularDamping: 0.5,
          clearance: 0.16,
          sizeScale: { x: 0.9, y: 0.72, z: 0.94 },
        },
        suspension: {
          restLength: 0.34, maxTravel: 0.32, stiffness: 20, compression: 2.2, relaxation: 2.6,
          maxForce: 7000, frictionSlip: 9, sideFrictionStiffness: 1, rollInfluence: 0.12,
        },
        steering: { maxSteerAngle: Math.PI / 5.4, steerTime: 0.38, steerReturnTimeSlow: 0.55, steerReturnTimeFast: 0.35, highSpeedSteerScale: 0.34 },
        grip: { maxG: 1.35, sideFrictionIdle: 1, sideFrictionFrontMin: 0.55, sideFrictionRearMin: 0.42, handbrakeRearFriction: 0.3, handbrakeRearDriveScale: 0.62, handbrakeReleaseTime: 0.15, wheelbaseRatio: 0.55 },
        power: { maxSpeed: 138, acceleration: 7.5, deceleration: 5.5 },
        debug: { showPhysicsBox: false, showWheelRays: false, showWheelTravel: false, showWheelSpheres: false },
      });
      if (instance) {
        // Park the car along the lane: the procedural body faces +Z before
        // the library's -90° model rotation, so add ry + 90° to the chassis.
        const heading = (spot.ry ?? 0) + Math.PI / 2;
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
        instance.chassisBody?.setRotation?.({ x: q.x, y: q.y, z: q.z, w: q.w });
        instance.chassisBody?.setAngvel?.({ x: 0, y: 0, z: 0 });
        instance.vehicleGroup.quaternion.copy(q);
        instance.vehicleGroup.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.vehicles.push({ instance, spot, color: spot.color, heading });
        // one warm glow sprite under each parked car
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTex, color: new THREE.Color(spot.color).multiplyScalar(0.6), transparent: true, opacity: 0.32,
          blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
        }));
        glow.scale.set(4.4, 2.1, 1);
        glow.position.set(spot.x, 0.25, spot.z);
        this.scene.add(glow);
      }
    }

    // ambient traffic
    const colors = [0x6a5a86, 0x2a4a66, 0x77634a, 0x4d3550, 0x2f4b45];
    const routes = this.city.trafficRoutes;
    for (let i = 0; i < 9; i++) {
      const route = routes[i % routes.length];
      const car = createTrafficCar(colors[i % colors.length]);
      this.trafficGroup.add(car);
      const span = Math.abs(route.to - route.from);
      this.traffic.push({
        car, route,
        t: ((i % 3) / 3 + i * 0.07) % 1,
        speed: route.speed,
        current: route.speed,
      });
    }
  }

  reset() {
    for (const { instance, spot, heading } of this.vehicles) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
      const body = instance.chassisBody;
      body?.setTranslation?.({ x: spot.x, y: 0.96, z: spot.z }, true);
      body?.setRotation?.({ x: q.x, y: q.y, z: q.z, w: q.w });
      body?.setLinvel?.({ x: 0, y: 0, z: 0 });
      body?.setAngvel?.({ x: 0, y: 0, z: 0 });
      instance.vehicleGroup?.position.set(spot.x, 0.96, spot.z);
      instance.vehicleGroup?.quaternion.copy(q);
    }
    this.headlight.intensity = 0;
  }

  update(dt, t, playerPos) {
    this.time = t;
    for (const item of this.traffic) {
      const r = item.route;
      const dir = Math.sign(r.to - r.from) || 1;
      const span = Math.abs(r.to - r.from);
      const desired = this.trafficSpeed(item, playerPos);
      item.current += (desired - item.current) * Math.min(1, dt * 3);
      item.t += (item.current * dt / span);
      if (item.t > 1) item.t -= 1;
      if (item.t < 0) item.t += 1;
      const along = r.from + item.t * (r.to - r.from);
      if (r.axis === 'z') {
        item.car.position.set(r.lane, 0.1, along);
        item.car.rotation.y = dir > 0 ? 0 : Math.PI;
      } else {
        item.car.position.set(along, 0.1, r.lane + (r.offset || 0));
        item.car.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    }

    // active vehicle headlight follow
    const v = this.player.vehicle;
    if (v && this.player.isDriving) {
      const car = v.vehicleGroup;
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(car.quaternion);
      this.headlight.position.copy(car.position).addScaledVector(fwd, 2.2);
      this.headlight.position.y += 0.8;
      this.headlight.target.position.copy(car.position).addScaledVector(fwd, 26);
      this.headlight.target.position.y += 0.2;
      this.headlight.intensity = 32;
    } else {
      this.headlight.intensity = 0;
    }
  }

  trafficSpeed(item, playerPos) {
    const r = item.route;
    const dir = Math.sign(r.to - r.from) || 1;
    const ahead = new THREE.Vector3();
    if (r.axis === 'z') ahead.set(r.lane, 0, item.car.position.z + dir * 9);
    else ahead.set(item.car.position.x + dir * 9, 0, r.lane + (r.offset || 0));
    const d = ahead.distanceTo(playerPos);
    if (d < 9) return 1.5;
    return item.speed;
  }

  get count() { return this.vehicles.length; }
  getVehiclePosition(i) { return this.vehicles[i]?.instance?.vehicleGroup?.position; }
}
