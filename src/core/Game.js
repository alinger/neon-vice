import * as THREE from 'three';
import { MapControls } from 'three/examples/jsm/controls/MapControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { buildCity } from '../world/City.js';
import { PlayerSystem } from '../game/PlayerSystem.js';
import { TerminalSystem } from '../game/TerminalSystem.js';
import { DroneSystem } from '../game/DroneSystem.js';
import { PickupSystem } from '../game/PickupSystem.js';
import { WorldVehicles } from '../game/WorldVehicles.js';
import { AbilitySystem } from '../game/AbilitySystem.js';
import { WeaponSystem } from '../game/WeaponSystem.js';
import { DestructibleSystem } from '../world/Destructibles.js';
import { PedestrianSystem } from '../world/Pedestrians.js';
import { HUD, fmtTime, fmtScore } from '../ui/HUD.js';
import {
  abilityName, districtName, propName, securityLabel, t,
} from '../ui/i18n.js';
import * as gamepix from '../platform/gamepix.js';
import { GameAudio } from '../audio/Audio.js';
import { HACK, HACK_STATES } from '../game/GameConfig.js';
import { LineOfSight } from '../game/LineOfSight.js';

/* A cheap studio environment for PBR reflections: sunset strip + neon
   smear at the horizon. It is prefiltered by PMREM and used by car paint,
   glass and wet asphalt without loading an HDR file. */
function makeEnvironmentTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, c.height);
  sky.addColorStop(0, '#08051a');
  sky.addColorStop(0.32, '#2a1244');
  sky.addColorStop(0.48, '#8c3a62');
  sky.addColorStop(0.56, '#ff8c62');
  sky.addColorStop(0.66, '#2a1428');
  sky.addColorStop(1, '#0a0712');
  g.fillStyle = sky;
  g.fillRect(0, 0, c.width, c.height);

  const sun = g.createRadialGradient(300, 260, 4, 300, 260, 150);
  sun.addColorStop(0, 'rgba(255,245,200,1)');
  sun.addColorStop(0.22, 'rgba(255,190,120,0.9)');
  sun.addColorStop(1, 'rgba(255,120,80,0)');
  g.fillStyle = sun;
  g.fillRect(120, 80, 360, 360);

  for (let i = 0; i < 22; i++) {
    const x = Math.random() * c.width;
    const y = 270 + Math.random() * 45;
    const w = 6 + Math.random() * 40;
    const h = 1 + Math.random() * 4;
    g.fillStyle = ['rgba(44,231,255,0.5)', 'rgba(255,63,158,0.45)', 'rgba(255,180,92,0.5)'][i % 3];
    g.fillRect(x, y, w, h);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const BEST_KEY = 'neon-vice-best-v1';
const HACK_RADIUS = HACK.radius;

export class Game {
  constructor() {
    this.status = 'loading';
    this.elapsed = 0;
    this.score = 0;
    this.hacked = 0;
    this.chips = 0;
    this.dronesDown = 0;
    this.deaths = 0;
    this.nextHackBonus = 0;
    this.hackHeld = false;
    this.hackTerminal = null;
    this.hackCompleted = false;
    this.hackState = HACK_STATES.IDLE;
    this.hackJamCount = 0;
    this.lastHackInterruptToast = -99;
    this.testMode = false;
    this.los = null;
    this.lastHackSound = 0;
    this.lastDroneToast = -99;
    this.lastPropToast = -99;
    this.propsBroken = 0;
    this.empFeedback = { timer: 0, radius: 0, affected: 0 };
    this.deathTimer = 0;
    this.winAt = null;
    this.combo = 0;
    this.comboTimer = 0;
    this.comboBest = 0;
    this.pointerActive = false;
    this.lastFrame = 0;
    this.hudAccum = 0;
    this.introTimers = [];
    this.gamepixStarted = false;
    this.gamepixPaused = false;
    this.gamepixResumePlaying = false;
  }

  async init() {
    const canvas = document.getElementById('viewport');
    this.canvas = canvas;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.3;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0616);
    this.scene.fog = new THREE.FogExp2(0x1c0f2e, 0.0032);

    const envTex = makeEnvironmentTexture();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromEquirectangular(envTex).texture;
    this.scene.environmentIntensity = 0.42;
    envTex.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.1, 1600);
    this.camera.position.set(0, 5, -214);

    this.controls = new MapControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(0, 1.5, -200);

    this.hud = new HUD({
      onStart: () => this.startRun(),
      onResume: () => this.resume(),
      onRestart: () => this.restartRun(),
      onFreeRoam: () => this.freeRoam(),
      onQuit: () => this.quitToTitle(),
      onToggleMute: () => this.toggleMute(),
      onToggleLang: () => {
        if (this.status === 'playing' || this.status === 'paused' || this.status === 'won') {
          this.updateHud();
        }
      },
    });
    const setProgress = (pct, text) => {
      this.hud.setLoadProgress(pct, text);
      gamepix.loading(Math.round(pct * 100));
    };
    this.setProgress = setProgress;
    setProgress(0.05, t('load.boot'));
    this.hud.setMuteLabel(false);
    gamepix.onPause(() => this.onGamePixPause());
    gamepix.onResume(() => this.onGamePixResume());
    gamepix.onSoundOff(() => this.onGamePixSoundOff());
    gamepix.onSoundOn(() => this.onGamePixSoundOn());

    this.audio = new GameAudio();
    this.player = null;
    this.effectsGroup = new THREE.Group();
    this.effectsGroup.name = 'effects';
    this.scene.add(this.effectsGroup);

    await this.nextFrame();
    this.setProgress(0.12, t('load.city'));
    await this.nextFrame();

    this.city = buildCity(this.scene, this.renderer);
    this.los = new LineOfSight(this.city.colliders);
    this.setProgress(0.34, t('load.roads'));
    await this.nextFrame();

    this.destructibles = new DestructibleSystem({
      scene: this.scene,
      city: this.city,
      onBreak: (prop) => this.handlePropBreak(prop),
    });
    this.pedestrians = new PedestrianSystem({ scene: this.scene, city: this.city });
    this.setProgress(0.44, t('load.models'));
    await this.nextFrame();
    try {
      await this.pedestrians.init();
    } catch (err) {
      console.warn('Street crowd could not be loaded', err);
    }
    this.setProgress(0.52, t('load.crowd'));
    await this.nextFrame();

    this.player = new PlayerSystem({
      scene: this.scene,
      camera: this.camera,
      controls: this.controls,
      city: this.city,
      spawn: new THREE.Vector3(-12.6, 2.2, -204),
      onVehicleChange: (v, entering) => this.handleVehicleChange(v, entering),
    });
    this.player.onDamage = (amount, pos) => this.handlePlayerDamage(amount, pos);
    this.player.onDeath = () => this.handleDeath();
    this.setProgress(0.56, t('load.player'));
    await this.nextFrame();
    await this.player.init();
    this.destructibles.attachColliders(this.player.controller);
    // keep the splash screen clean: the live world stays alive behind the
    // title panel, but the avatar is revealed when the run actually starts.
    this.player.model.visible = false;
    // The player controller owns this MapControls instance for look input.
    // Do not dispose it here: that removes the pointer-lock/mouse-look handlers.

    // soft key light travelling with the player so the avatar reads against the sunset
    this.playerFill = new THREE.PointLight(0xffd2e2, 88, 9, 2);
    this.scene.add(this.playerFill);
    this.playerRim = new THREE.PointLight(0x2ce7ff, 44, 8, 2);
    this.scene.add(this.playerRim);
    this.playerFill.visible = false;
    this.playerRim.visible = false;

    this.terminals = new TerminalSystem({ scene: this.scene, districts: this.city.districts });
    for (const term of this.terminals.terminals) {
      this.player.controller.addCollider({
        motion: 'static',
        shape: {
          kind: 'box',
          halfExtents: term.colliderHalf,
          position: new THREE.Vector3(term.position.x, term.colliderHalf.y, term.position.z),
        },
      });
    }
    this.hud.previewMinimap(this.city);
    this.setProgress(0.58, t('load.drones'));
    await this.nextFrame();

    this.drones = new DroneSystem({
      scene: this.scene,
      terminals: this.terminals.terminals,
      player: this.player,
      los: this.los,
      onDisable: (drone, source) => this.handleDroneDown(drone, source),
      onEvent: (e) => { if (e.type === 'droneShot') this.audio.droneShot(); },
    });
    this.pickups = new PickupSystem({
      scene: this.scene,
      points: this.city.chips,
      onCollect: () => this.handleChip(),
    });
    this.setProgress(0.7, t('load.chips'));
    await this.nextFrame();

    this.abilities = new AbilitySystem({
      scene: this.scene,
      player: this.player,
      camera: this.camera,
      effectsGroup: this.effectsGroup,
      los: this.los,
      onEvent: (e) => this.handleAbilityEvent(e),
      onDroneHit: (drone, amount, source) => this.drones.damage(drone, amount, source),
      onPropHit: (prop, amount, source) => this.destructibles.damage(prop, amount, source),
    });

    this.weapon = new WeaponSystem({
      player: this.player,
      camera: this.camera,
      drones: this.drones,
      destructibles: this.destructibles,
      effectsGroup: this.effectsGroup,
      los: this.los,
      onShot: () => {
        this.audio.gunShot();
        this.abilities.shake = Math.max(this.abilities.shake, 0.24);
      },
      onDroneHit: (drone, amount, source) => this.drones.damage(drone, amount, source),
      onPropHit: (prop, amount, source) => this.destructibles.damage(prop, amount, source),
    });
    this.weapon.onReloadDone = () => this.audio.reloadGun();
    this.setProgress(0.8, t('load.vehicles'));
    await this.nextFrame();

    this.vehicles = new WorldVehicles({ scene: this.scene, player: this.player, city: this.city });
    await this.vehicles.init();
    this.setProgress(0.9, t('load.audio'));
    await this.nextFrame();

    this.composer = new EffectComposer(this.renderer);
    this.composer.setSize(window.innerWidth, window.innerHeight);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.36, // strength
      0.55, // radius
      0.86, // threshold
    );
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.player.setInputEnabled(false);
    this.player.setPointerActive(false);
    this.setProgress(1, t('load.ready'));
    await this.nextFrame();
    await gamepix.loaded();
    this.hud.finishLoading();
    this.status = 'title';
    this.hud.showTitle(this.loadBest());

    this.bindInput();
    this.clock = new THREE.Clock();
    this.lastDamageAngle = 0;
    this.threatCount = 0;
    this.threatHold = 0;
    this.renderer.setAnimationLoop(() => this.loop());

    window.game = this;
    window.__ready = true;
    window.__diag = () => this.diagnostics();
    this.setupTestHarness();
  }

  onGamePixPause() {
    if (this.gamepixPaused) return;
    this.gamepixPaused = true;
    this.gamepixResumePlaying = this.status === 'playing';
    if (this.gamepixResumePlaying) {
      this.status = 'paused';
      this.hackHeld = false;
      this.hackState = HACK_STATES.IDLE;
      this.terminals?.releaseHack();
      this.abilities?.cancel();
      this.player?.setInputEnabled(false);
      this.player?.setPointerActive(false);
      // Keep the pause menu hidden — ads / Player overlays handle the UI.
    }
    this.audio?.pauseDuck(true);
  }

  onGamePixResume() {
    if (!this.gamepixPaused) return;
    this.gamepixPaused = false;
    this.audio?.pauseDuck(false);
    const userPauseVisible = this.hud?.screenPause
      && !this.hud.screenPause.classList.contains('hidden');
    if (this.gamepixResumePlaying && this.status === 'paused' && !userPauseVisible) {
      this.status = 'playing';
      this.player?.setInputEnabled(true);
      this.requestPointer();
    }
    this.gamepixResumePlaying = false;
  }

  onGamePixSoundOff() {
    this.audio?.setPlatformMuted(true);
  }

  onGamePixSoundOn() {
    // Restore only if the player has not muted in-game.
    this.audio?.setPlatformMuted(false);
  }

  nextFrame() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve, 0));
    });
  }

  bindInput() {
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // While pointer-locked, don't let OrbitControls/MapControls handle
    // pointerdown (it calls setPointerCapture and throws InvalidStateError in
    // some browsers). Look input is already handled by the controller.
    this.canvas.addEventListener('pointerdown', (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.onMouseDown(e);
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, true);

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      this.pointerActive = locked;
      if (!locked && this.status === 'playing' && !this.player?.dead) {
        this.pause();
      }
    });
    document.addEventListener('pointerlockerror', () => { this.pointerActive = false; });

    window.addEventListener('resize', () => this.onResize());
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(document.documentElement);
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.status === 'playing') this.pause();
    });
    window.addEventListener('blur', () => {
      if (this.status === 'playing') this.pause();
    });
  }

  onKeyDown(e) {
    if (e.code === 'KeyM') { this.toggleMute(); return; }

    if (this.status !== 'playing') return;
    if (e.repeat) {
      if (e.code === 'KeyH') e.preventDefault();
      return;
    }

    if (e.code === 'KeyH') {
      this.hackHeld = true;
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyC') {
      e.preventDefault();
      if (this.player.dead) return;
      if (this.player.isDriving) {
        this.hud.toast(t('toast.noCrouchDrive'), 'warn');
        return;
      }
      this.player.toggleCrouch();
      this.audio.ui();
      return;
    }
    if (e.code === 'Escape') {
      if (this.abilities.armed) this.abilities.cancel();
      this.pause();
      return;
    }
    if (e.code === 'KeyQ' || e.code === 'KeyR' || e.code === 'KeyF') {
      if (this.player.dead) return;
      if (this.player.isDriving) {
        this.hud.toast(t('toast.noAbilityDrive'), 'warn');
        return;
      }
      const id = e.code === 'KeyQ' ? 'pulse' : e.code === 'KeyR' ? 'field' : 'lance';
      this.abilities.toggle(id);
      this.audio.ui();
      return;
    }
    if (e.code === 'KeyX') {
      if (this.player.dead || this.player.isDriving) return;
      if (this.weapon.ammo < this.weapon.maxAmmo) {
        this.weapon.startReload();
        this.audio.ui();
      }
      return;
    }
    if (e.code === 'Space') {
      if (!this.player.isDriving && this.player.crouching) this.player.setCrouch(false);
      if (this.player.isDriving) e.preventDefault();
    }
  }

  onKeyUp(e) {
    if (e.code === 'KeyH') {
      this.hackHeld = false;
      this.terminals?.releaseHack();
    }
  }

  onMouseDown(e) {
    if (this.status !== 'playing') return;
    if (e.button === 2) {
      this.abilities.cancel();
      return;
    }
    if (e.button !== 0) return;
    if (!this.pointerActive && !this.player.isDriving) this.requestPointer();
    if (this.abilities.armed) {
      this.abilities.tryCast();
    } else if (!this.player.isDriving && !this.player.dead) {
      this.weapon.fire();
    }
  }

  requestPointer() {
    try {
      const p = this.canvas.requestPointerLock?.();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (err) { /* pointer lock unavailable */ }
  }

  onResize() {
    const w = document.documentElement.clientWidth || window.innerWidth;
    const h = document.documentElement.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  /* ----------------------------- flow ----------------------------- */

  startRun() {
    this.beginRun();
  }

  queueIntro() {
    this.clearIntro();
    const lines = [
      [700, 'toast.intro1', 'info'],
      [2600, 'toast.intro2', 'info'],
      [4600, 'toast.intro3', 'warn'],
      [6500, 'toast.intro4', 'good'],
    ];
    for (const [delay, key, kind] of lines) {
      this.introTimers.push(setTimeout(() => {
        if (this.status === 'playing') this.hud.toast(t(key), kind);
      }, delay));
    }
  }

  clearIntro() {
    this.introTimers.forEach(clearTimeout);
    this.introTimers.length = 0;
  }

  pause() {
    if (this.status !== 'playing') return;
    if (this.gamepixPaused) return;
    this.status = 'paused';
    this.hackHeld = false;
    this.hackState = HACK_STATES.IDLE;
    this.terminals?.releaseHack();
    this.abilities.cancel();
    this.player.setInputEnabled(false);
    this.player.setPointerActive(false);
    this.audio.pauseDuck(true);
    this.hud.showPaused({
      hacked: this.hacked,
      score: this.score,
      time: this.elapsed,
    });
  }

  resume() {
    if (this.status !== 'paused') return;
    if (this.gamepixPaused) return;
    this.status = 'playing';
    this.player.setInputEnabled(true);
    this.audio.pauseDuck(false);
    this.hud.hidePaused();
    this.requestPointer();
  }

  restartRun() {
    this.beginRun();
  }

  beginRun() {
    this.clearIntro();
    this.exitVehicleForReset();
    this.hud.hidePaused();
    this.hud.hideWin();
    this.hud.setDeath(false);
    this.terminals.reset();
    this.drones.reset();
    this.pickups.reset();
    this.vehicles.reset();
    this.resetAbilities();
    this.weapon.reset();
    this.player.spawn.copy(this.player.homeSpawn ?? this.player.spawn);
    this.player.revive();
    this.destructibles.reset();
    this.pedestrians?.reset();
    this.player.setInputEnabled(true);
    this.player.model.visible = true;
    this.playerFill.visible = true;
    this.playerRim.visible = true;
    this.player.invulnerable = 1.5;
    this.player.dead = false;
    this.status = 'playing';
    this.elapsed = 0;
    this.score = 0;
    this.hacked = 0;
    this.chips = 0;
    this.dronesDown = 0;
    this.deaths = 0;
    this.nextHackBonus = 0;
    this.propsBroken = 0;
    this.empFeedback = { timer: 0, radius: 0, affected: 0 };
    this.threatCount = 0;
    this.threatHold = 0;
    this.lastDamageAngle = 0;
    this.hackHeld = false;
    this.hackTerminal = null;
    this.hackCompleted = false;
    this.hackState = HACK_STATES.IDLE;
    this.hackJamCount = 0;
    this.lastHackInterruptToast = -99;
    this.deathTimer = 0;
    this.winAt = null;
    this.combo = 0;
    this.comboTimer = 0;
    this.comboBest = 0;
    this.lastDroneToast = -99;
    this.lastPropToast = -99;
    this.hud.showPlaying();
    this.audio.unlock();
    this.audio.startMusic();
    this.audio.pauseDuck(false);
    this.requestPointer();
    if (!this.gamepixStarted) {
      this.gamepixStarted = true;
      gamepix.gameStart();
    }
    this.queueIntro();
  }

  freeRoam() {
    this.status = 'playing';
    this.winAt = null;
    this.deathTimer = 0;
    this.hackHeld = false;
    this.hackState = HACK_STATES.IDLE;
    this.empFeedback = { timer: 0, radius: 0, affected: 0 };
    this.threatCount = 0;
    this.threatHold = 0;
    this.lastDamageAngle = 0;
    this.terminals?.releaseHack();
    this.hud.hideWin();
    this.player.setInputEnabled(true);
    this.player.spawn.copy(this.player.homeSpawn ?? this.player.spawn);
    this.player.revive();
    this.destructibles.reset();
    this.pedestrians?.reset();
    this.weapon.reset();
    this.player.model.visible = true;
    this.playerFill.visible = true;
    this.playerRim.visible = true;
    this.player.invulnerable = 2;
    this.audio.pauseDuck(false);
    this.requestPointer();
    this.hud.toast(t('toast.freeRoam'), 'good');
  }

  quitToTitle() {
    this.clearIntro();
    this.exitVehicleForReset();
    this.status = 'title';
    this.player.setInputEnabled(false);
    this.player.setPointerActive(false);
    this.player.model.visible = false;
    this.playerFill.visible = false;
    this.playerRim.visible = false;
    this.hackHeld = false;
    this.hackState = HACK_STATES.IDLE;
    this.terminals?.releaseHack();
    this.abilities.cancel();
    this.weapon.clearEffects();
    this.weapon.gunGroup.visible = false;
    this.audio.stopMusic();
    this.audio.stopEngine();
    this.audio.pauseDuck(false);
    this.hud.setDeath(false);
    this.hud.showTitle(this.loadBest());
    void gamepix.interstitial();
  }

  exitVehicleForReset() {
    try {
      if (this.player?.isDriving) this.player.controller.vehicle?.exit?.();
    } catch (err) { /* noop */ }
    this.audio.stopEngine();
  }

  resetAbilities() {
    this.abilities.cancel();
    for (const k of Object.keys(this.abilities.cooldowns)) this.abilities.cooldowns[k] = 0;
    this.abilities.energy = this.abilities.maxEnergy;
    for (const e of this.abilities.effects) e.dispose();
    this.abilities.effects.length = 0;
    this.abilities.shake = 0;
  }

  toggleMute() {
    this.audio.setMuted(!this.audio.muted);
    this.hud.setMuteLabel(this.audio.muted);
  }

  /* ----------------------------- events ----------------------------- */

  handleVehicleChange(v, entering) {
    this.abilities?.cancel();
    const cam = this.player?.controller?.cam;
    if (cam) {
      const s = this.player.controller.playerModelConfig?.scale || 0.01;
      if (entering) {
        this.walkCamMax = cam.maxDist;
        this.walkCamMin = cam.minDist;
        cam.maxDist = Math.max(cam.maxDist || 900, 1400 * s);
        cam.minDist = Math.max(cam.minDist || 480, 620 * s);
      } else {
        if (this.walkCamMax) cam.maxDist = this.walkCamMax;
        if (this.walkCamMin) cam.minDist = this.walkCamMin;
      }
    }
    if (entering) {
      this.player?.setCrouch(false);
      this.audio.startEngine();
      this.hud.toast(t('toast.vehicleIn'), 'good');
    } else {
      this.audio.stopEngine();
      this.hud.toast(t('toast.vehicleOut'));
    }
  }

  handleAbilityEvent(e) {
    if (e.type === 'queryDrones') return this.drones.query();
    if (e.type === 'queryDestructibles') return this.destructibles.query();
    if (e.type === 'arm') {
      this.audio.ui();
      this.hud.toast(t('toast.armed', { name: abilityName(e.id) }), 'info');
    } else if (e.type === 'cancel') {
      // silent
    } else if (e.type === 'denied') {
      this.audio.denied();
      if (e.reason === 'cooldown') this.hud.toast(t('toast.cooldown', { name: abilityName(e.id) }), 'warn');
      else if (e.reason === 'energy') this.hud.toast(t('toast.noEnergy'), 'warn');
      else if (e.reason === 'blocked') this.hud.toast(t('toast.blocked'), 'warn');
      else this.hud.toast(t('toast.badRange'), 'warn');
    } else if (e.type === 'cast') {
      this.hud.flashCast();
      if (e.id === 'pulse') this.audio.castPulse();
      else if (e.id === 'field') this.audio.castField();
      else this.audio.castLance();
    }
  }

  damageDirection(pos) {
    if (!pos || !this.player) return 0;
    const forward = this.camera.getWorldDirection(new THREE.Vector3());
    forward.y = 0;
    if (forward.lengthSq() < 1e-6) return 0;
    forward.normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const toSource = new THREE.Vector3().subVectors(pos, this.player.position);
    toSource.y = 0;
    if (toSource.lengthSq() < 1e-6) return 0;
    toSource.normalize();
    // 0 deg = incoming from the view centre, +90 deg = from the right edge.
    const angle = THREE.MathUtils.radToDeg(Math.atan2(toSource.dot(right), toSource.dot(forward)));
    this.lastDamageAngle = Math.max(-180, Math.min(180, angle));
    return this.lastDamageAngle;
  }

  handlePlayerDamage(amount, pos) {
    this.hud.damage(this.damageDirection(pos));
    this.audio.hit();
    if (this.player.shield < 30) this.hud.toast(t('toast.shieldLow'), 'warn');

    const term = this.hackTerminal;
    if (!term || term.hacked) return;
    if (!this.hackHeld && term.progress <= 0) return;
    const result = this.terminals.interrupt(term, this.elapsed);
    if (!result) return;

    this.audio.hackFail?.();
    if (this.abilities) this.abilities.shake = Math.max(this.abilities.shake, 0.32);
    if (this.elapsed - this.lastHackInterruptToast > 0.35) {
      this.lastHackInterruptToast = this.elapsed;
      if (result === 'overload') {
        this.hud.toast(t('toast.overload'), 'warn');
      } else {
        this.hud.toast(t('toast.channelHit', { n: Math.round(term.hackIntegrity) }), 'warn');
      }
    }
  }

  handleDroneDown(drone, source) {
    this.dronesDown += 1;
    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    this.comboTimer = 4.5;
    this.comboBest = Math.max(this.comboBest, this.combo);
    const chain = Math.min(this.combo, 4);
    const bonus = 180 + (chain - 1) * 60;
    this.score += bonus;
    this.audio.hit();
    if (this.combo > 1 || this.elapsed - this.lastDroneToast > 7) {
      this.lastDroneToast = this.elapsed;
      const label = this.combo > 1 ? `CHAIN ×${this.combo} · ` : '';
      this.hud.toast(t('toast.droneDown', { label, bonus }), 'good');
    }
  }

  handlePropBreak(prop) {
    this.propsBroken += 1;
    if (prop.emp) {
      this.audio.smash();
      this.abilities.shake = Math.max(this.abilities.shake, 0.45);
      const radius = Number(prop.emp.radius) || 10;
      const duration = Number(prop.emp.duration) || 4;
      const affected = this.drones.emp(prop.position, radius, duration);
      this.empFeedback = { timer: duration, radius, affected };
      const targets = affected > 0 ? t('toast.empHit', { n: affected }) : t('toast.empNone');
      this.hud.toast(t('toast.emp', { radius, duration, targets }), 'good');
      return;
    }
    this.score += prop.points;
    this.audio.smash();
    this.abilities.shake = Math.max(this.abilities.shake, 0.28);
    if (this.elapsed - this.lastPropToast > 0.9) {
      this.lastPropToast = this.elapsed;
      this.hud.toast(t('toast.propBreak', { name: propName(prop.label), points: prop.points }), 'good');
    }
  }

  handleChip() {
    this.chips = this.pickups.collectedCount;
    this.score += 120;
    this.nextHackBonus = Math.min(1.5, Math.round((this.nextHackBonus + 0.15) * 100) / 100);
    this.abilities.addEnergy(15);
    this.audio.pickup();
    this.hud.toast(t('toast.chip', {
      chips: this.chips,
      total: this.pickups.total,
      bonus: this.nextHackBonus.toFixed(1),
    }), 'good');
  }

  handleTerminalComplete(term) {
    term.hackState = HACK_STATES.COMPLETE;
    this.hackState = HACK_STATES.COMPLETE;
    this.hackJamCount = 0;
    this.hacked = this.terminals.hackedCount;
    this.nextHackBonus = 0;
    this.score += 1200;
    // W3: capture and sleep the node's patrol in the same frame.
    const dormant = this.drones.suppressTerminal(term.id);
    this.audio.complete();
    this.hud.toast(t('toast.nodeDone', {
      name: districtName(term.id),
      dormant,
    }), 'good');
    if (this.terminals.allHacked && !this.winAt) {
      this.winAt = this.elapsed + 2.4;
      setTimeout(() => {
        if (this.status === 'playing' && this.terminals.allHacked) this.win();
      }, 2400);
    }
  }

  handleDeath() {
    this.deaths += 1;
    this.abilities.cancel();
    this.exitVehicleForReset();
    this.player.setInputEnabled(false);
    this.hud.setDeath(true);
    this.deathTimer = 2.2;
    this.score = Math.max(0, this.score - 250);
    this.combo = 0;
    this.comboTimer = 0;
    this.hackHeld = false;
    this.hackState = HACK_STATES.IDLE;
    this.hackJamCount = 0;
    this.terminals.resetProgress();
    this.audio.hit();
    this.hud.toast(t('toast.dead'), 'warn');
    gamepix.sadMoment('signal_lost');
  }

  respawn() {
    this.player.dead = false;
    this.player.spawn.copy(this.player.homeSpawn ?? this.player.spawn);
    this.player.revive();
    this.player.invulnerable = 2.4;
    this.player.setInputEnabled(true);
    this.hud.setDeath(false);
    this.hud.toast(t('toast.respawn'), 'good');
    this.requestPointer();
  }

  rankConditions() {
    return {
      time: {
        met: this.elapsed <= 240,
        value: this.elapsed,
        target: 240,
        display: `${fmtTime(this.elapsed)} / 04:00`,
      },
      chips: {
        met: this.chips >= 10,
        value: this.chips,
        target: 10,
        display: `${this.chips} / 10`,
      },
      deaths: {
        met: this.deaths === 0,
        value: this.deaths,
        target: 0,
        display: `${this.deaths} / 0`,
      },
    };
  }

  rankFor(conditions = this.rankConditions()) {
    if (conditions.time.met && conditions.chips.met && conditions.deaths.met) return 'S';
    return this.elapsed <= 360 ? 'A' : 'B';
  }

  rankStatus() {
    if (this.elapsed > 360) {
      return { tone: 'lost', text: t('rank.abFailed') };
    }
    if (this.deaths > 0) {
      return { tone: 'lost', text: t('rank.deaths') };
    }
    if (this.elapsed > 240) {
      return { tone: 'lost', text: t('rank.timeOut') };
    }
    if (this.chips < 10) {
      return {
        tone: 'gap',
        text: t('rank.needChips', { n: 10 - this.chips, time: fmtTime(240 - this.elapsed) }),
      };
    }
    return {
      tone: 'lead',
      text: t('rank.ready', { time: fmtTime(240 - this.elapsed), chips: this.chips }),
    };
  }

  win() {
    if (this.status !== 'playing') return;
    this.status = 'won';
    this.exitVehicleForReset();
    this.player.setInputEnabled(false);
    this.player.setPointerActive(false);
    this.audio.stopMusic();
    this.audio.complete();

    const conditions = this.rankConditions();
    const rank = this.rankFor(conditions);
    const state = {
      rank,
      time: this.elapsed,
      score: this.score,
      chips: this.chips,
      totalChips: this.pickups.total,
      drones: this.dronesDown,
      hacked: this.terminals.hackedCount,
      deaths: this.deaths,
      conditions,
      version: 2,
    };
    this.saveBest(state);
    this.hud.showWin(state);
    gamepix.happyMoment('city_secured');
    void gamepix.interstitial();
  }

  loadBest() {
    try {
      const raw = localStorage.getItem(BEST_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) { return null; }
  }

  saveBest(state) {
    const prev = this.loadBest();
    const rankValue = (rank) => ({ S: 3, A: 2, B: 1 }[rank] || 0);
    const prevRank = prev?.rank || 'B';
    const better = !prev
      || rankValue(state.rank) > rankValue(prevRank)
      || (rankValue(state.rank) === rankValue(prevRank) && state.time < (prev.time ?? Infinity))
      || (rankValue(state.rank) === rankValue(prevRank) && state.time === prev.time && state.score > (prev.score || 0));
    if (better) {
      try { localStorage.setItem(BEST_KEY, JSON.stringify(state)); } catch (err) { /* noop */ }
    }
  }

  /* ----------------------------- loop ----------------------------- */

  loop() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.lastFrame = dt;
    const t = this.clock.elapsedTime;

    if (this.status === 'playing') this.elapsed += dt;
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.combo = 0;
    }
    if (this.status === 'playing' && this.empFeedback.timer > 0) {
      this.empFeedback.timer = Math.max(0, this.empFeedback.timer - dt);
      if (this.empFeedback.timer === 0) this.empFeedback.affected = 0;
    }

    // player always updates so the title screen keeps a live idle + camera
    this.player.update(dt, this.elapsed);
    this.updateCameraFov(dt);
    this.destructibles?.update(this.status === 'playing' ? dt : Math.min(dt, 0.033));
    if (this.playerFill) {
      const p = this.player.position;
      const toCam = this.camera.position.clone().sub(p).setY(0).normalize();
      this.playerFill.position.set(p.x + toCam.x * 1.7, p.y + 2.5, p.z + toCam.z * 1.7);
      this.playerRim.position.set(p.x - toCam.x * 1.9, p.y + 2.2, p.z - toCam.z * 1.9);
    }

    if (this.status === 'playing') {
      this.city.update(dt, t, this.player.position);
      this.pedestrians.update(dt, t, this.player.position, this.camera);
      this.terminals.update(dt, t);
      this.drones.update(dt, t, true);
      this.pickups.update(dt, t, this.player.position);
      this.abilities.update(dt, t);
      this.weapon.update(dt, true);
      this.updateHacking(dt);
      this.updateInteraction();
      this.vehicles.update(dt, t, this.player.position);
      this.updateDriving(dt);
      if (this.winAt && this.elapsed >= this.winAt) this.win();

      if (this.deathTimer > 0) {
        this.deathTimer -= dt;
        if (this.deathTimer <= 0) this.respawn();
      }
    } else {
      const slow = Math.min(dt, 0.033);
      this.city.update(slow, t, this.player.position);
      this.pedestrians.update(slow, t, this.player.position, this.camera);
      this.terminals.update(slow, t * 0.85);
      this.drones.update(slow, t * 0.9, false);
      this.abilities.update(slow, t);
      this.weapon.update(slow, this.status === 'paused');
      this.vehicles.update(slow, t, this.player.position);
    }

    this.hudAccum += dt;
    if (this.status === 'playing' || this.status === 'won' || this.status === 'paused') {
      if (this.hudAccum > 0.033) {
        this.hudAccum = 0;
        this.updateHud();
      }
    }

    this.composer.render();
  }

  hackDurationFor(term) {
    const base = Number.isFinite(term?.hackDuration) ? term.hackDuration : 2.8;
    return Math.max(1.2, base - this.nextHackBonus);
  }

  updateHacking(dt) {
    if (this.player.dead) {
      this.hackState = HACK_STATES.IDLE;
      return;
    }
    const pos = this.player.position;
    const term = this.player.isDriving ? null : this.terminals.nearest(pos, HACK_RADIUS);
    this.hackTerminal = term;

    // Refresh jam counts for every incomplete node so the world ring and the
    // HUD agree even before the player is inside the 5.6 m interaction radius.
    for (const t of this.terminals.terminals) {
      if (t.hacked) {
        t.jamCount = 0;
        continue;
      }
      t.jamCount = this.drones.alertCountNear(t.position, t.safeRadius);
    }

    if (term) {
      term.lastInRangeAt = this.elapsed;
      this.hackJamCount = term.jamCount;
    } else {
      this.hackJamCount = 0;
    }

    // Any node the player has left behind loses progress after a grace period.
    for (const t of this.terminals.terminals) {
      if (t !== term) this.terminals.decayProgress(t, dt, this.elapsed);
    }

    if (!term) {
      this.hackState = HACK_STATES.IDLE;
      return;
    }

    if (term.mustRelease) {
      term.hackState = HACK_STATES.OVERLOAD;
      this.hackState = term.hackState;
      return;
    }

    if (this.elapsed < term.interruptUntil) {
      term.hackState = term.lastInterruptKind === 'overload'
        ? HACK_STATES.OVERLOAD
        : HACK_STATES.INTERRUPTED;
      this.hackState = term.hackState;
      return;
    }

    if (term.jamCount > 0) {
      term.hackState = HACK_STATES.JAMMED;
      this.hackState = term.hackState;
      return;
    }

    if (this.hackHeld && !this.player.isDriving) {
      term.hackState = HACK_STATES.CHANNEL;
      this.hackState = term.hackState;
      const was = term.progress;
      const done = this.terminals.hack(term, dt, this.hackDurationFor(term));
      if (term.progress > was && Math.random() < dt * 6) this.audio.hack();
      if (done) {
        this.handleTerminalComplete(term);
        this.hackHeld = false;
        this.terminals.releaseHack();
      }
    } else {
      term.hackState = HACK_STATES.IDLE;
      this.hackState = HACK_STATES.IDLE;
    }
  }

  updateInteraction() {
    if (this.player.isDriving || this.status !== 'playing') return;
    // prompt content is prepared in updateHud(); nothing stateful here
  }

  updateDriving(dt) {
    if (this.player.isDriving) {
      this.audio.updateEngine(Math.abs(this.player.speedKmh), 1);
    }
  }

  updateCameraFov(dt) {
    if (!this.camera || !this.player) return;
    const state = this.player.moveState;
    const target = state === 'sprint' ? 62
      : state === 'air' ? 60
        : state === 'crouch' ? 50
          : state === 'drive' ? 58 : 54;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 7);
    const fov = this.camera.fov + (target - this.camera.fov) * k;
    if (Math.abs(fov - this.camera.fov) > 0.001) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  updateHud() {
    const pos = this.player.position;
    const nearest = this.terminals.nearest(pos, Infinity);
    const list = this.terminals.terminals;

    let interaction = null;
    if (!this.player.dead) {
      if (this.hackTerminal && !this.player.isDriving) {
        const term = this.hackTerminal;
        const tState = term.hackState || HACK_STATES.IDLE;
        const remaining = Math.max(0, term.interruptUntil - this.elapsed);
        const name = districtName(term.id);
        let title = t('ix.holdHack');
        let sub = t('ix.termSub', { name, tag: term.tag });
        if (tState === HACK_STATES.JAMMED) {
          title = t('ix.jam', { n: term.jamCount });
          sub = t('ix.jamSub', { name, r: Math.round(term.safeRadius) });
        } else if (tState === HACK_STATES.CHANNEL) {
          title = t('ix.channel', { pct: Math.round(term.progress * 100) });
          sub = t('ix.channelSub', { name });
        } else if (tState === HACK_STATES.INTERRUPTED) {
          title = t('ix.hit', { n: Math.round(term.hackIntegrity) });
          sub = t('ix.hitSub', { s: remaining.toFixed(1) });
        } else if (tState === HACK_STATES.OVERLOAD) {
          title = term.mustRelease
            ? t('ix.overloadRelease')
            : t('ix.overloadWait', { s: remaining.toFixed(1) });
          sub = t('ix.overloadSub', { name });
        } else if (term.progress > 0) {
          title = t('ix.continue');
          sub = t('ix.continueSub', { name, pct: Math.round(term.progress * 100) });
        }
        interaction = {
          key: 'H',
          title,
          sub,
          progress: term.progress,
          state: tState,
          jamCount: term.jamCount,
          integrity: term.hackIntegrity,
          interruptRemaining: remaining,
        };
      } else if (this.player.nearVehicle && !this.player.isDriving) {
        interaction = {
          key: 'E',
          title: t('interaction.enterVehicle'),
          sub: t('interaction.enterVehicleSub'),
          progress: 0,
        };
      }
    }

    const alertCount = this.drones.alertCountNear(pos, 14);
    const jammed = !!(this.hackTerminal && this.hackTerminal.hackState === HACK_STATES.JAMMED);
    const threatActive = this.status === 'playing' && (alertCount > 0 || jammed);
    if (threatActive) {
      this.threatCount = alertCount;
      this.threatHold = 0.5;
    } else {
      this.threatHold = Math.max(0, this.threatHold - (this.lastFrame || 0.016));
    }

    let objective = { text: t('obj.default'), tone: 'lead' };
    const nearestDist = nearest
      ? Math.round(Math.hypot(nearest.position.x - pos.x, nearest.position.z - pos.z))
      : 0;
    const nearestLabel = nearest ? districtName(nearest.id) : '';
    if (this.status === 'won') {
      objective = { text: t('obj.won'), tone: 'done' };
    } else if (this.player.dead) {
      objective = { text: t('obj.dead'), tone: 'hot' };
    } else if (this.player.isDriving) {
      objective = nearest
        ? { text: t('obj.driveTo', { name: nearestLabel, dist: nearestDist }), tone: 'lead' }
        : { text: t('obj.returnCoast'), tone: 'done' };
    } else if (this.hackTerminal) {
      const term = this.hackTerminal;
      const termLabel = districtName(term.id);
      const tState = term.hackState || HACK_STATES.IDLE;
      const remaining = Math.max(0, term.interruptUntil - this.elapsed);
      const pct = Math.round(term.progress * 100);
      if (tState === HACK_STATES.JAMMED) {
        objective = { text: t('obj.clearDrones', { n: term.jamCount }), tone: 'hot' };
      } else if (tState === HACK_STATES.CHANNEL) {
        objective = { text: t('obj.hacking', { name: termLabel, pct }), tone: 'warn' };
      } else if (tState === HACK_STATES.INTERRUPTED) {
        objective = { text: t('obj.hold', { s: remaining.toFixed(1) }), tone: 'warn' };
      } else if (tState === HACK_STATES.OVERLOAD) {
        objective = {
          text: term.mustRelease ? t('obj.releaseH') : t('obj.overloadWait'),
          tone: 'hot',
        };
      } else if (term.progress > 0) {
        objective = { text: t('obj.continueHack', { name: termLabel, pct }), tone: 'warn' };
      } else {
        objective = { text: t('obj.holdH', { name: termLabel }), tone: 'lead' };
      }
    } else if (nearest) {
      objective = { text: t('obj.goTo', { name: nearestLabel, dist: nearestDist }), tone: 'lead' };
    } else if (this.terminals.hackedCount >= list.length) {
      objective = { text: t('obj.settling'), tone: 'done' };
    }

    this.hud.update({
      player: {
        x: pos.x,
        z: pos.z,
        shield: this.player.shield,
        dead: this.player.dead,
        combo: this.combo,
        comboRatio: this.comboTimer / 4.5,
        driving: this.player.isDriving,
        speedKmh: this.player.speedKmh,
        moveState: this.player.moveState,
        heading: this.playerHeadHeading(),
      },
      abilities: {
        energy: this.abilities.energy,
        abilities: this.abilities.abilities,
        cooldowns: this.abilities.cooldowns,
        armed: this.abilities.armed,
        valid: this.abilities.valid,
        shake: this.abilities.shake,
      },
      gun: {
        owned: this.weapon.owned,
        ammo: this.weapon.ammo,
        maxAmmo: this.weapon.maxAmmo,
        reloading: this.weapon.reloading,
      },
      terminals: {
        hacked: this.terminals.hackedCount,
        list,
        nearestName: nearest
          ? `${districtName(nearest.id)} · ${Math.round(Math.hypot(nearest.position.x - pos.x, nearest.position.z - pos.z))}m`
          : t('nodes.done'),
      },
      chips: {
        collected: this.pickups.collectedCount,
        total: this.pickups.total,
        bonus: this.nextHackBonus,
        items: this.pickups.items,
      },
      drones: this.drones.drones,
      vehicles: this.vehicles.vehicles.map((v) => ({ position: v.instance.vehicleGroup.position })),
      score: this.score,
      elapsed: this.elapsed,
      deaths: this.deaths,
      rank: this.rankStatus(),
      camera: this.camera,
      waypoint: nearest ? {
        name: districtName(nearest.id),
        secLabel: securityLabel(nearest.id),
        hack: this.hackDurationFor(nearest),
        distance: Math.hypot(nearest.position.x - pos.x, nearest.position.z - pos.z),
        position: nearest.position,
      } : null,
      interaction,
      objective,
      emp: this.empFeedback,
      threat: {
        visible: this.threatHold > 0,
        count: this.threatCount,
        jammed,
      },
    });
  }

  playerHeadHeading() {
    const capsule = this.player.controller?.getPlayerCapsule?.();
    if (!capsule) return 0;
    const e = new THREE.Euler().setFromQuaternion(capsule.quaternion, 'YXZ');
    return e.y;
  }

  setupTestHarness() {
    if (typeof location === 'undefined') return;
    const enabled = new URLSearchParams(location.search).get('test') === '1';
    if (!enabled) return;
    this.testMode = true;

    const findTerminal = (idOrIndex) => {
      if (typeof idOrIndex === 'number') return this.terminals.terminals[idOrIndex];
      return this.terminals.terminals.find((t) => t.id === idOrIndex);
    };

    const resetTerminal = (term) => {
      if (!term || term.hacked) return;
      term.progress = 0;
      term.hackIntegrity = HACK.integrityMax;
      term.interruptUntil = 0;
      term.lastInterruptKind = null;
      term.mustRelease = false;
      term.lastInRangeAt = this.elapsed;
      term.jamCount = 0;
      term.hackState = HACK_STATES.IDLE;
    };

    window.__playtest = {
      getState: () => {
        const term = this.hackTerminal;
        return {
          status: this.status,
          elapsed: +this.elapsed.toFixed(2),
          hacked: this.terminals.hackedCount,
          dronesDown: this.dronesDown,
          dormant: this.drones.drones.filter((d) => d.state === 'dormant').length,
          chips: this.pickups.collectedCount,
          deaths: this.deaths,
          rank: this.rankFor(),
          nextHackBonus: +this.nextHackBonus.toFixed(2),
          energy: +this.abilities.energy.toFixed(1),
          shield: +this.player.shield.toFixed(1),
          dead: this.player.dead,
          hackHeld: this.hackHeld,
          hackState: this.hackState,
          terminal: term ? {
            id: term.id,
            progress: +term.progress.toFixed(3),
            integrity: +term.hackIntegrity.toFixed(1),
            state: term.hackState,
            jamCount: term.jamCount,
            mustRelease: term.mustRelease,
            interruptIn: +Math.max(0, term.interruptUntil - this.elapsed).toFixed(2),
          } : null,
        };
      },
      teleportToTerminal: (idOrIndex, radius = 5.0) => {
        if (this.status !== 'playing') this.startRun();
        const term = findTerminal(idOrIndex);
        if (!term) throw new Error(`unknown terminal: ${idOrIndex}`);
        resetTerminal(term);
        const p = term.position.clone();
        p.x += radius;
        p.y = 1.6;
        this.player.dead = false;
        this.player.spawn.copy(p);
        this.player.revive();
        this.player.invulnerable = 0.25;
        this.player.setInputEnabled(true);
        this.hackHeld = false;
        this.hackState = HACK_STATES.IDLE;
        this.terminals.releaseHack();
        return { id: term.id, x: p.x, y: p.y, z: p.z };
      },
      teleportTo: (x, z, y = 1.6) => {
        if (this.status !== 'playing') this.startRun();
        this.player.dead = false;
        this.player.spawn.set(x, y, z);
        this.player.revive();
        this.player.invulnerable = 2.4;
        this.player.setInputEnabled(true);
        this.hackHeld = false;
        this.hackState = HACK_STATES.IDLE;
        this.terminals.releaseHack();
        return { x, y, z };
      },
      aimAt: (x, y, z) => {
        const p = this.player.position;
        this.camera.position.set(p.x, p.y + 2.1, p.z);
        this.camera.lookAt(new THREE.Vector3(x, y, z));
        this.camera.updateMatrixWorld(true);
        return this.camera.getWorldDirection(new THREE.Vector3()).toArray();
      },
      getWeaponState: () => ({
        range: this.weapon?.maxRange,
        ammo: this.weapon?.ammo,
        last: this.weapon?.lastShotHit?.type || this.weapon?.lastShotHit?.target?.id || null,
        lastPoint: this.weapon?.lastShotHit?.point ? {
          x: +this.weapon.lastShotHit.point.x.toFixed(2),
          y: +this.weapon.lastShotHit.point.y.toFixed(2),
          z: +this.weapon.lastShotHit.point.z.toFixed(2),
        } : null,
      }),
      getDroneStates: () => this.drones.drones.map((d) => ({
        id: `${d.terminal.id}:${d.index}`,
        terminal: d.terminal.id,
        hp: d.hp,
        maxHp: d.maxHp,
        state: d.state,
        disabledTimer: +d.disabledTimer.toFixed(2),
        disabledBy: d.disabledBy,
        radius: +d.radius.toFixed(2),
        speed: +d.speed.toFixed(2),
        altitude: +d.altitude.toFixed(2),
        alert: d.alert,
        losClear: d.losClear,
        x: +d.position.x.toFixed(2),
        y: +d.position.y.toFixed(2),
        z: +d.position.z.toFixed(2),
        rotY: +d.group.rotation.y.toFixed(3),
        fireTimer: +d.fireTimer.toFixed(2),
      })),
      getTerminalStates: () => this.terminals.terminals.map((t) => ({
        id: t.id,
        hacked: t.hacked,
        progress: +t.progress.toFixed(3),
        mintOpacity: +t.mintMat.opacity.toFixed(3),
        core: '#' + t.core.material.emissive.getHexString(),
        hackDuration: t.hackDuration,
        safeRadius: t.safeRadius,
        secLabel: t.secLabel,
        security: t.security ? {
          drones: t.security.drones,
          hp: t.security.hp,
          orbit: t.security.orbit?.slice?.() ?? null,
          speed: t.security.speed,
          altitude: t.security.altitude,
          hack: t.security.hack,
          safeRadius: t.security.safeRadius,
          label: t.security.label,
        } : null,
        jamCount: t.jamCount,
      })),
      getHackState: () => this.hackTerminal ? {
        id: this.hackTerminal.id,
        progress: +this.hackTerminal.progress.toFixed(3),
        integrity: +this.hackTerminal.hackIntegrity.toFixed(1),
        state: this.hackTerminal.hackState,
        jamCount: this.hackTerminal.jamCount,
        mustRelease: this.hackTerminal.mustRelease,
        interruptIn: +Math.max(0, this.hackTerminal.interruptUntil - this.elapsed).toFixed(2),
      } : null,
      forcePlayerHit: (amount = 13) => {
        this.player.invulnerable = 0;
        this.player.damage(amount, this.player.position.clone());
      },
      defeatDronesNearTerminal: (idOrIndex) => {
        const term = findTerminal(idOrIndex);
        if (!term) throw new Error(`unknown terminal: ${idOrIndex}`);
        for (const drone of this.drones.drones) {
          if (drone.terminal === term && drone.state !== 'disabled') {
            this.drones.disable(drone, 'playtest');
          }
        }
      },
      holdHack: (held = true) => {
        this.hackHeld = !!held;
        if (!held) this.terminals.releaseHack();
      },
      resetTerminal: (idOrIndex) => {
        const term = findTerminal(idOrIndex);
        resetTerminal(term);
      },
    };
  }

  diagnostics() {
    const p = this.player.position;
    const vehicle = this.player.vehicle;
    return {
      status: this.status,
      pos: { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) },
      camera: { x: +this.camera.position.x.toFixed(2), y: +this.camera.position.y.toFixed(2), z: +this.camera.position.z.toFixed(2) },
      playerScale: this.player.model?.scale?.x,
      onGround: this.player.onGround,
      driving: this.player.isDriving,
      speedKmh: +this.player.speedKmh.toFixed(1),
      vehiclePos: vehicle ? { x: +vehicle.vehicleGroup.position.x.toFixed(2), z: +vehicle.vehicleGroup.position.z.toFixed(2) } : null,
      hacked: this.terminals.hackedCount,
      hackState: this.hackState,
      losBoxes: this.los?.boxCount ?? 0,
      testMode: this.testMode,
      terminals: this.terminals.terminals.map((t) => ({ id: t.id, hacked: t.hacked, progress: +t.progress.toFixed(2), integrity: +t.hackIntegrity.toFixed(0), state: t.hackState })),
      drones: this.drones.drones.map((d) => ({ state: d.state, hp: d.hp, x: +d.position.x.toFixed(1), z: +d.position.z.toFixed(1) })),
      chips: this.pickups.collectedCount,
      pedestrians: this.pedestrians.diagnostics(),
      vehicles: this.vehicles.count,
      traffic: this.vehicles.traffic.length,
      score: this.score,
      elapsed: +this.elapsed.toFixed(1),
      fps: Math.round(1 / Math.max(this.lastFrame, 0.0001)),
    };
  }
}

