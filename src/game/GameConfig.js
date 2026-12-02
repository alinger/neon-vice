/* Shared gameplay tuning. Keep high-impact values here instead of scattering
   them across TerminalSystem, Game and the HUD. All values are first-pass playtest
   numbers, not final balance. */

export const HACK_STATES = Object.freeze({
  IDLE: 'IDLE',
  JAMMED: 'JAMMED',
  CHANNEL: 'CHANNEL',
  INTERRUPTED: 'INTERRUPTED',
  OVERLOAD: 'OVERLOAD',
  COMPLETE: 'COMPLETE',
});

export const HACK = Object.freeze({
  radius: 5.6,
  safeRadius: 14,
  integrityMax: 100,
  hitLoss: 35,
  progressRegress: 0.15,
  interruptLock: 0.8,
  overloadLock: 1.6,
  decay: 0.5,
  decayDelay: 1.0,
  defaultDuration: 2.8,
});

/* W2 combat envelope. Keep the ranges symmetric so every damage source
   enters the threat circle before it can reach the player, and so cover
   is a real decision rather than a visual detail. */
export const COMBAT = Object.freeze({
  weaponRange: 36,
  pulseRange: 30,
  lanceRange: 34,
  fieldRange: 24,
  fieldRadius: 7,
  droneAlertRange: 42,
  droneFireRange: 36,
  droneAlertMemory: 6,
  droneFireRetry: 0.8,
  droneLosCache: 0.15,
  losPadding: 0.1,
});

/* W4 six district security profiles. Total drone count stays at 12:
   3 + 2 + 2 + 1 + 2 + 2. The profile controls drone count, HP, orbit
   radii, orbit speed, altitude, hack duration, safe radius and HUD label.
   TerminalSystem writes this onto term.security; DroneSystem reads it. */
export const TERMINAL_SECURITY = Object.freeze({
  docks: Object.freeze({
    drones: 3, hp: 2,
    orbit: Object.freeze([10.0, 11.2, 12.4]),
    speed: 0.28, altitude: 3.8,
    hack: 2.4, safeRadius: 14,
    label: '开阔 · 高压力',
  }),
  finance: Object.freeze({
    drones: 2, hp: 3,
    orbit: Object.freeze([8.0, 9.2]),
    speed: 0.18, altitude: 4.2,
    hack: 3.6, safeRadius: 14,
    label: '加固 · 掩体',
  }),
  harbor: Object.freeze({
    drones: 2, hp: 2,
    orbit: Object.freeze([13.0, 14.2]),
    speed: 0.20, altitude: 4.0,
    hack: 3.0, safeRadius: 16,
    label: '空旷 · 长接近',
  }),
  oldtown: Object.freeze({
    drones: 1, hp: 2,
    orbit: Object.freeze([7.5]),
    speed: 0.14, altitude: 3.6,
    hack: 4.2, safeRadius: 12,
    label: '密集掩体 · 缓冲',
  }),
  neon: Object.freeze({
    drones: 2, hp: 2,
    orbit: Object.freeze([6.5, 7.5]),
    speed: 0.34, altitude: 4.4,
    hack: 2.8, safeRadius: 12,
    label: '快速盘旋 · 高机动',
  }),
  club: Object.freeze({
    drones: 2, hp: 3,
    orbit: Object.freeze([5.8, 6.8]),
    speed: 0.30, altitude: 4.0,
    hack: 3.2, safeRadius: 12,
    label: '窄街 · 爆发',
  }),
});

export const DEFAULT_TERMINAL_SECURITY = Object.freeze({
  drones: 2, hp: 2,
  orbit: Object.freeze([10.0, 11.2]),
  speed: 0.24, altitude: 3.8,
  hack: HACK.defaultDuration, safeRadius: HACK.safeRadius,
  label: '标准 · 2 架',
});
