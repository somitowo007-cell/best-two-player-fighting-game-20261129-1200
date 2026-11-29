// Neon Clash: Rooftop Rumble — every tuning number in one place.
// The stage is a fixed 1280x720 logical rooftop; the renderer scales it to
// the window, so no rule depends on the screen size. All ranges are in
// logical pixels measured from the front of the attacking fighter.

export const FIELD = { width: 1280, height: 720, groundY: 612, left: 40, right: 1240 };

/** Fixed simulation step: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

export const ROUND = {
  seconds: 99,          // round timer
  winsNeeded: 2,        // best of 3 rounds
  introSeconds: 1.6,    // "ROUND N — FIGHT!" before control unlocks
  endSeconds: 2.4,      // KO / TIME UP pause before the next round
};

export const FIGHTER = {
  width: 54,
  height: 132,
  walkSpeed: 300,
  jumpVelocity: 880,
  gravity: 2400,
  maxHealth: 100,
  maxMeter: 100,
  pushApart: 46,        // fighters cannot overlap closer than this
};

/**
 * The move list. startup/active/recovery are in 1/60 s frames; range is the
 * reach of the hitbox from the fighter's front edge; height is the vertical
 * band the hitbox covers (top offset from the fighter's head, band height).
 */
export const MOVES = {
  punch:   { name: 'Jab',        damage: 5,  range: 82,  startup: 6,  active: 4, recovery: 10, hitstun: 14, blockstun: 8,  pushback: 90,  meterGain: 7,  top: 18, band: 34 },
  kick:    { name: 'Roundhouse', damage: 8,  range: 112, startup: 11, active: 5, recovery: 17, hitstun: 19, blockstun: 11, pushback: 150, meterGain: 10, top: 52, band: 44 },
  special: { name: 'Neon Bolt',  damage: 12, range: 0,   startup: 14, active: 2, recovery: 22, hitstun: 22, blockstun: 13, pushback: 200, meterGain: 0,  meterCost: 50, top: 24, band: 30 },
  airPunch:{ name: 'Air Jab',    damage: 6,  range: 80,  startup: 7,  active: 5, recovery: 12, hitstun: 16, blockstun: 9,  pushback: 110, meterGain: 8,  top: 16, band: 36 },
};

export const PROJECTILE = { speed: 640, width: 34, height: 18, life: 2.2 };
export const CHIP_DAMAGE = 1;      // damage taken while blocking
export const METER_ON_HIT = 6;     // meter gained by the fighter who is hit
export const METER_ON_BLOCK = 4;   // meter gained by the fighter who blocks

/** The two original fighters: same rules, different looks and walk speed. */
export const CHARACTERS = [
  { name: 'KAI',  title: 'The Rooftop Regular', body: '#22d3ee', trim: '#0e7490', skin: '#f2c9a0', hair: '#164e63', walk: 305, pants: '#1e3a5f' },
  { name: 'VEX',  title: 'The Neon Drifter',    body: '#e879f9', trim: '#a21caf', skin: '#e8b48c', hair: '#581c87', walk: 322, pants: '#3b1054' },
];

export const PALETTE = {
  skyTop: '#131a3a',
  skyBottom: '#3b2a5e',
  moon: '#f5f0d8',
  farBuildings: '#1d2447',
  nearBuildings: '#262f5c',
  windows: '#ffd97a',
  roof: '#2e3557',
  roofLine: '#4f5da8',
  neonSign: '#ff5da2',
  healthFull: '#4ade80',
  healthGhost: '#f8fafc',
  healthBack: '#1f2438',
  meter: '#38bdf8',
  meterReady: '#facc15',
  text: '#f1f5f9',
  muted: '#94a3b8',
  panel: 'rgba(10, 13, 30, 0.88)',
  accent: '#facc15',
  danger: '#f87171',
  rangeBox: 'rgba(250, 204, 21, 0.85)',
  hurtBox: 'rgba(74, 222, 128, 0.8)',
};

export const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
export const TITLE_FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';

/** Menu buttons (also clickable): label, action id, centre y on the title screen. */
export const MENU = [
  { id: 'cpu', label: '1  VS  COMPUTER', hint: 'You are KAI — the CPU plays VEX' },
  { id: 'versus', label: '2  TWO PLAYERS', hint: 'Share one keyboard: WASD+FGH vs arrows + , . /' },
];
