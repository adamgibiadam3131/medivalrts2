export const WORLD_W = 2600;
export const WORLD_H = 1600;

// Starting Economy & Caps
export const STARTING_GOLD = 60;
export const STARTING_BUILDERS = 2;
export const BASE_BUILDING_CAP = 20; // 20 + (6 huts * 25) + (1 outpost * 15) = 185 exact!
export const BASE_POP_CAP = 12;

// Builder Mechanics
export const BUILDER_BUILD_RANGE = 175;
export const BUILDER_WORK_RADIUS = 62;

// Tower Wall Linking
export const TOWER_WALL_LINK_DIST = 235;
export const TOWER_WALL_MIN_DIST = 58;

// Castle Stats
export const CASTLE_RADIUS = 78;
export const CASTLE_MAX_HP = 1400;

// Economy timing
export const INCOME_TICK_SEC = 5.0;

// Outpost Guards
export const OUTPOST_GUARD_MAX = 3;
export const OUTPOST_GUARD_RESPAWN = 9.0;
export const OUTPOST_GUARD_LEASH = 175;

// Camera
export const MIN_ZOOM = 0.38;
export const MAX_ZOOM = 2.25;
export const CAMERA_PAN_SPEED = 780;

// Enemy Skirmish timing
export const FIRST_WAVE_DELAY = 55; // seconds before first light enemy raid
export const WAVE_INTERVAL = 48;

export const COLORS = {
  player: '#2563eb',
  playerLight: '#60a5fa',
  playerDark: '#1d4ed8',
  enemy: '#dc2626',
  enemyLight: '#f87171',
  enemyDark: '#991b1b',
  gold: '#f59e0b',
  valid: '#22c55e',
  warn: '#f59e0b',
  invalid: '#ef4444',
  select: '#34d399',
  wheatGold: '#e5b842',
  wheatBright: '#f4d365',
  waterShallow: '#4da3c4',
  waterDeep: '#245e7a',
};
