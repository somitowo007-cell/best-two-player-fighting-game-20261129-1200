// config.js — stage geometry, fighter identities, and move frame data.
// One home for every tuning number so world.js, render.js, and shots.js
// all agree on reach, damage, and timing (60 simulation steps per second).

export const STAGE = {
  width: 1280,
  height: 720,
  floorY: 606,
  leftWall: 56,
  rightWall: 1224,
};

export const ROUND_SECONDS = 99;
export const ROUNDS_TO_WIN = 2;
export const MAX_HEALTH = 100;
export const MAX_METER = 100;
export const BOLT_COST = 50;
export const CHIP_DAMAGE = 1;

export const PHYSICS = {
  gravity: 0.85,
  jumpVelocity: -16.5,
  walkSpeed: 3.4,
  airDrift: 2.6,
  pushApart: 44,
  bodyWidth: 46,
  bodyHeight: 118,
};

export const FIGHTERS = [
  {
    id: 'kai',
    name: 'KAI',
    title: 'the Rooftop Regular',
    startX: 380,
    facing: 1,
    palette: {
      coat: '#2fd4c4',
      coatDark: '#177e74',
      pants: '#24304d',
      skin: '#f2c79b',
      hair: '#20222e',
      accent: '#ffe66d',
      bolt: '#5ff2e0',
    },
  },
  {
    id: 'vex',
    name: 'VEX',
    title: 'the Neon Drifter',
    startX: 900,
    facing: -1,
    palette: {
      coat: '#e84fd8',
      coatDark: '#8e2a84',
      pants: '#33244d',
      skin: '#d9a06b',
      hair: '#f4f1ff',
      accent: '#7df9ff',
      bolt: '#ff7df0',
    },
  },
];

// Frame data at 60 fps: startup before the hitbox is live, active while it
// can connect, recovery before the fighter may act again. Range is how far
// past the body edge the strike reaches, in stage pixels.
export const MOVES = {
  punch: {
    label: 'Jab',
    damage: 5,
    range: 82,
    startup: 6,
    active: 4,
    recovery: 9,
    hitstun: 11,
    blockstun: 7,
    pushback: 3,
    meterGain: 6,
    meterOnHit: 9,
    hitStop: 3,
    airborne: false,
  },
  kick: {
    label: 'Roundhouse',
    damage: 8,
    range: 112,
    startup: 11,
    active: 5,
    recovery: 16,
    hitstun: 16,
    blockstun: 10,
    pushback: 6,
    meterGain: 8,
    meterOnHit: 13,
    hitStop: 5,
    airborne: false,
  },
  airPunch: {
    label: 'Air Jab',
    damage: 6,
    range: 80,
    startup: 7,
    active: 5,
    recovery: 10,
    hitstun: 12,
    blockstun: 8,
    pushback: 4,
    meterGain: 6,
    meterOnHit: 10,
    hitStop: 4,
    airborne: true,
  },
  bolt: {
    label: 'Neon Bolt',
    damage: 12,
    range: 0,
    startup: 14,
    active: 1,
    recovery: 20,
    hitstun: 18,
    blockstun: 11,
    pushback: 8,
    meterGain: 0,
    meterOnHit: 4,
    hitStop: 6,
    airborne: false,
    projectileSpeed: 9,
    projectileRadius: 13,
  },
};

export const CPU = {
  thinkEvery: 9,
  aggression: 0.62,
  blockChance: 0.3,
  jumpChance: 0.06,
  boltChance: 0.34,
  retreatChance: 0.14,
};
