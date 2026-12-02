import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { playerController } from 'three-player-controller';
import { createRunner } from './CharacterFactory.js';
import cyborgUrl from '../../assets/models/cyborg-neon.glb?url';

/* ------------------------------------------------------------------
   Player wrapper around three-player-controller.
   Adds shield / damage / respawn and the cast animation hook.
------------------------------------------------------------------- */

export class PlayerSystem {
  constructor({ scene, camera, controls, city, spawn = new THREE.Vector3(0, 2.4, -282), onVehicleChange }) {
    this.scene = scene;
    this.camera = camera;
    this.controls = controls;
    this.city = city;
    this.spawn = spawn.clone();
    this.homeSpawn = spawn.clone();
    this.controller = null;
    this.model = null;
    this.shield = 100;
    this.maxShield = 100;
    this.lastHit = -99;
    this.invulnerable = 0;
    this.onVehicleChange = onVehicleChange;
    this.onDamage = null;
    this.onDeath = null;
    this.elapsed = 0;
    this.dead = false;
    this.crouching = false;
    this.baseSpeed = 230;
    this.baseRunSpeed = 640;
    this.baseCamLookHeight = 0.56;
    this.crouchSpeed = 120;
    this.crouchCamLookHeight = 0.40;
    this.crouchRest = null;
    this.crouchBones = null;
  }

  async init() {
    let model;
    let animations;
    try {
      const gltf = await new GLTFLoader().loadAsync(cyborgUrl);
      model = gltf.scene;
      animations = gltf.animations || [];
      const junk = [];
      model.traverse((o) => {
        if (o.name === 'Icosphere') junk.push(o);
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of mats) {
            if (!m) continue;
            m.envMapIntensity = 1.5;
            if (m.color) m.color.multiplyScalar(1.14);
            if (typeof m.roughness === 'number') m.roughness = Math.min(m.roughness, 0.46);
            if (m.map) m.map.anisotropy = 8;
            if (m.normalMap) m.normalMap.anisotropy = 8;
            m.needsUpdate = true;
          }
        }
      });
      for (const o of junk) o.parent?.remove(o);
      console.info('[NEON VICE] hero model clips:', animations.map((a) => `${a.name} ${a.duration.toFixed(2)}s`).join(', '));
    } catch (err) {
      console.warn('[NEON VICE] hero GLB failed, falling back to procedural runner', err);
      const fallback = createRunner();
      model = fallback.model;
      animations = fallback.animations;
    }
    this.model = model;
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this._captureCrouchRest();

    this.controller = new playerController();
    await this.controller.init({
      scene: this.scene,
      camera: this.camera,
      controls: this.controls,
      playerModelConfig: {
        model,
        animations,
        scale: 0.01,
        idleAnim: 'idle',
        walkAnim: 'walk',
        backwardAnim: 'walk',
        leftWalkAnim: 'walk',
        rightWalkAnim: 'walk',
        runAnim: 'run',
        jumpAnim: 'jump',
        headBoneName: 'Head',
        rotateY: 0,
        speed: 230,
        runSpeed: 640,
        jumpHeight: 820,
        acceleration: 30,
        deceleration: 35,
        gravity: -2600,
      },
      initPos: this.spawn,
      minCamDistance: 420,
      maxCamDistance: 720,
      camLookAtHeightRatio: 0.56,
      enableSpringCamera: false,
      enableZoom: true,
      thirdMouseMode: 1,
      mouseSensitivity: 5.5,
      enableOverShoulderView: false,
      followPlayerDirection: false,
      keyMap: {
        forward: ['KeyW', 'ArrowUp'],
        backward: ['KeyS', 'ArrowDown'],
        left: ['KeyA', 'ArrowLeft'],
        right: ['KeyD', 'ArrowRight'],
        sprint: ['ShiftLeft', 'ShiftRight'],
        jump: ['Space'],
        toggleView: ['KeyV'],
        toggleFly: null,
        toggleVehicle: ['KeyE'],
      },
      colliders: [
        { motion: 'static', shape: { kind: 'mesh', source: this.city.asphalt } },
        ...this.city.colliders,
      ],
    });

    this.controller.onVehicleEnter = (v) => this.onVehicleChange?.(v, true);
    this.controller.onVehicleExit = (v) => this.onVehicleChange?.(v, false);
    this.controller.onGroundChange = (g) => { this._onGround = g; };
    // The controller reads pointer-lock mousemove itself; MapControls is only
    // used as the camera rig. Disabling its own pointer handlers avoids the
    // "setPointerCapture" exception when clicking while pointer-locked.
    try {
      this.controller.controls.enabled = false;
    } catch (e) { /* noop */ }

    // First-person camera anchor: a stable point on the capsule rather than
    // the animated Head bone. The run/idle animations move the head several
    // centimetres every step, which reads as camera bob and can cause motion
    // sickness. The anchor keeps the eye height fixed while still inheriting
    // the capsule's yaw and ground movement.
    this.firstPersonAnchor = new THREE.Object3D();
    this.firstPersonAnchor.name = 'fp-camera-anchor';
    this.firstPersonAnchor.position.set(0, -0.05, 0.22);
    this.controller.playerCapsule.add(this.firstPersonAnchor);
    this.controller.playerModelHead = this.firstPersonAnchor;
    this.controller.playerModelConfig.firstPersonCameraOffset = [0, 0, 0];

    try {
      this.controller.registerAnimation('cast', 'cast', { loop: false, timeScale: 1.05 });
    } catch (e) {
      console.warn('cast animation unavailable', e);
    }
  }

  _captureCrouchRest() {
    const names = ['Hips', 'Spine', 'Spine01', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg', 'Head'];
    const bones = new Map();
    for (const name of names) {
      const bone = this.model?.getObjectByName(name);
      if (bone?.isBone) {
        bones.set(name, {
          quaternion: bone.quaternion.clone(),
          position: bone.position.clone(),
        });
      }
    }
    this.crouchBones = bones;
    this.crouchRest = bones.size >= 6;
    console.info('[NEON VICE] crouch skeleton:', this.crouchRest ? [...bones.keys()].join(', ') : 'unavailable');
  }

  _applyCrouchPose() {
    if (!this.crouching || !this.crouchRest || !this.crouchBones) return;
    const hips = this.model.getObjectByName('Hips');
    const pose = {
      hipsY: -14,
      upperX: 0.82,
      lowerX: -0.35,
      spineX: 0.32,
      headX: -0.10,
    };
    for (const [name, rest] of this.crouchBones) {
      const bone = this.model.getObjectByName(name);
      if (!bone) continue;
      bone.quaternion.copy(rest.quaternion);
      bone.position.copy(rest.position);
    }
    if (hips) hips.position.y += pose.hipsY;
    for (const name of ['LeftUpLeg', 'RightUpLeg']) {
      this.model.getObjectByName(name)?.rotateX(pose.upperX);
    }
    for (const name of ['LeftLeg', 'RightLeg']) {
      this.model.getObjectByName(name)?.rotateX(pose.lowerX);
    }
    for (const name of ['Spine', 'Spine01']) {
      this.model.getObjectByName(name)?.rotateX(pose.spineX);
    }
    this.model.getObjectByName('Head')?.rotateX(pose.headX);
  }

  _restoreCrouchPose() {
    if (!this.crouchRest || !this.crouchBones) return;
    for (const [name, rest] of this.crouchBones) {
      const bone = this.model?.getObjectByName(name);
      if (!bone) continue;
      bone.quaternion.copy(rest.quaternion);
      bone.position.copy(rest.position);
    }
  }

  setCrouch(on) {
    const next = !!on && !this.dead && !this.isDriving;
    if (this.crouching === next) return false;
    this.crouching = next;
    if (next) {
      this._applyCrouchPose();
      this.controller?.setPlayerSpeed(this.crouchSpeed);
      this.controller?.setPlayerRunSpeed(this.crouchSpeed);
      this.controller?.setCamLookAtHeightRatio(this.crouchCamLookHeight);
    } else {
      this._restoreCrouchPose();
      this.controller?.setPlayerSpeed(this.baseSpeed);
      this.controller?.setPlayerRunSpeed(this.baseRunSpeed);
      this.controller?.setCamLookAtHeightRatio(this.baseCamLookHeight);
    }
    return true;
  }

  toggleCrouch() {
    return this.setCrouch(!this.crouching);
  }

  get moveState() {
    if (this.dead) return 'down';
    if (this.isDriving) return 'drive';
    if (this.crouching) return 'crouch';
    if (!this.onGround) return 'air';
    const input = this.controller?.input;
    const moving = !!(input?.fwd || input?.bkd || input?.lft || input?.rgt);
    if (moving && input?.shift) return 'sprint';
    return moving ? 'move' : 'idle';
  }

  playCastAnim() {
    try {
      this.controller?.playAnimation('cast', { fade: 0.12 });
    } catch (e) { /* noop */ }
  }

  update(dt, elapsed) {
    this.elapsed = elapsed;
    if (!this.controller) return;
    this.controller.update(dt);
    if (this.crouching) this._applyCrouchPose();
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (!this.dead && elapsed - this.lastHit > 3.2 && this.shield < this.maxShield) {
      this.shield = Math.min(this.maxShield, this.shield + dt * 9);
    }
  }

  get position() {
    if (this.isDriving) {
      const v = this.vehicle;
      if (v?.vehicleGroup) return v.vehicleGroup.getWorldPosition(new THREE.Vector3());
    }
    return this.controller?.getPosition() ?? this.spawn;
  }

  get isDriving() {
    return this.controller?.getControllerMode?.() === 1;
  }

  get vehicle() {
    return this.controller?.getActiveVehicle?.() ?? null;
  }

  get onGround() {
    return this._onGround ?? true;
  }

  get nearVehicle() {
    return !!this.controller?.isNearVehicle;
  }

  get speedKmh() {
    const v = this.vehicle;
    if (!v) return 0;
    const vel = v.chassisBody?.linvel?.();
    return vel ? Math.hypot(vel.x, vel.z) * 3.6 : 0;
  }

  damage(amount, pos) {
    if (this.dead || this.invulnerable > 0) return;
    this.lastHit = this.elapsed;
    this.shield = Math.max(0, this.shield - amount);
    this.onDamage?.(amount, pos);
    if (this.shield <= 0) this.die();
  }

  die() {
    if (this.dead) return;
    this.setCrouch(false);
    this.dead = true;
    this.onDeath?.();
  }

  revive() {
    this.setCrouch(false);
    this.dead = false;
    this.shield = this.maxShield;
    this.lastHit = this.elapsed;
    this.controller?.reset(this.spawn.clone());
  }

  repairVehicle() {
    this.controller?.resetVehicle?.();
  }

  setInputEnabled(enabled) {
    this.controller?.setBindKeyboardEvents(enabled);
    if (!enabled) {
      // release any held movement so the character settles
      this.controller?.setInput({ moveX: 0, moveY: 0, jump: false, shift: false });
    }
  }

  setPointerActive(active) {
    if (!this.controller) return;
    if (active) {
      this.controller.controls.domElement.requestPointerLock?.();
    } else {
      this.controller.cam?.releasePointerLock?.();
    }
  }

  getAimPoint(range) {
    const origin = this.position.clone();
    origin.y = 0;
    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, 1);
    fwd.normalize();
    // W2: abilities use their configured range directly. The old 0.92 camera
    // fudge made a "30 m" pulse top out at 27.6 m and hid the range change.
    return origin.addScaledVector(fwd, Math.max(3, range));
  }
}
