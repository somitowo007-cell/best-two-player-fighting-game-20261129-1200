// world.js — the fight simulation: movement, strikes with frame data,
// blocking, projectiles, rounds, the timer, and the CPU opponent.
// Pure logic with no DOM access, so it can be stepped headlessly in tests.
// One step is 1/60 second; inputs are held-state button objects.

import {
  BOLT_COST,
  CHIP_DAMAGE,
  CPU,
  FIGHTERS,
  MAX_HEALTH,
  MAX_METER,
  MOVES,
  PHYSICS,
  ROUNDS_TO_WIN,
  ROUND_SECONDS,
  STAGE,
} from './config.js';
import { createRng } from './random.js';

const ATTACK_STATES = new Set(['punch', 'kick', 'airPunch', 'bolt']);

function makeFighter(def, index) {
  return {
    index,
    id: def.id,
    name: def.name,
    x: def.startX,
    y: STAGE.floorY,
    vx: 0,
    vy: 0,
    facing: def.facing,
    hp: MAX_HEALTH,
    ghostHp: MAX_HEALTH,
    meter: 0,
    state: 'idle',
    stateTick: 0,
    stun: 0,
    hasHit: false,
    blocking: false,
    grounded: true,
    walkCycle: 0,
    cpu: { thinkTick: 0, plan: null },
  };
}

export function createWorld(seed, mode) {
  const world = {
    seed: Number(seed) >>> 0 || 1,
    mode: mode === '2p' || mode === 'attract' ? mode : 'cpu',
    rng: createRng(seed),
    tick: 0,
    phase: 'intro',
    phaseTick: 0,
    round: 1,
    wins: [0, 0],
    timer: ROUND_SECONDS,
    fighters: FIGHTERS.map(makeFighter),
    projectiles: [],
    sparks: [],
    floaters: [],
    shake: 0,
    hitStop: 0,
    winner: -1,
    lastRoundWinner: -1,
    prev: [null, null],
    events: [],
  };
  resetRound(world, true);
  return world;
}

export function resetRound(world, first) {
  world.phase = 'intro';
  world.phaseTick = 0;
  world.timer = ROUND_SECONDS;
  world.projectiles = [];
  world.sparks = [];
  world.floaters = [];
  world.shake = 0;
  world.hitStop = 0;
  world.winner = -1;
  world.fighters = FIGHTERS.map((def, i) => {
    const f = makeFighter(def, i);
    f.meter = first ? 0 : Math.min(MAX_METER, 25);
    return f;
  });
  world.prev = [null, null];
}

function emit(world, type, data) {
  world.events.push({ type, ...data });
}

function clampStage(f) {
  const half = PHYSICS.bodyWidth / 2;
  f.x = Math.max(STAGE.leftWall + half, Math.min(STAGE.rightWall - half, f.x));
}

export function bodyBox(f) {
  const half = PHYSICS.bodyWidth / 2;
  return { x: f.x - half, y: f.y - PHYSICS.bodyHeight, w: PHYSICS.bodyWidth, h: PHYSICS.bodyHeight };
}

export function moveHitbox(f) {
  if (!ATTACK_STATES.has(f.state) || f.state === 'bolt') return null;
  const move = MOVES[f.state];
  if (!move) return null;
  if (f.stateTick < move.startup || f.stateTick >= move.startup + move.active) return null;
  const half = PHYSICS.bodyWidth / 2;
  const reach = move.range;
  const top = f.state === 'kick' ? f.y - 52 : f.y - 104;
  const height = f.state === 'kick' ? 34 : 30;
  if (f.facing > 0) return { x: f.x + half, y: top, w: reach, h: height };
  return { x: f.x - half - reach, y: top, w: reach, h: height };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function spawnSparks(world, x, y, count, color, speed) {
  for (let i = 0; i < count; i++) {
    const angle = world.rng.range(0, Math.PI * 2);
    const v = world.rng.range(speed * 0.3, speed);
    world.sparks.push({
      x,
      y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 1,
      life: world.rng.int(8, 18),
      maxLife: 18,
      color,
      size: world.rng.range(2, 5),
    });
  }
}

function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, life: 42, vy: -1.1 });
}

function isBusy(f) {
  return ATTACK_STATES.has(f.state) || f.state === 'hit' || f.state === 'ko' || f.stun > 0;
}

function startAttack(world, f, name) {
  const move = MOVES[name];
  if (!move) return;
  if (name === 'bolt') {
    if (f.meter < BOLT_COST) {
      emit(world, 'noMeter', { who: f.index });
      return;
    }
    f.meter -= BOLT_COST;
  }
  f.state = name;
  f.stateTick = 0;
  f.hasHit = false;
  f.meter = Math.min(MAX_METER, f.meter + move.meterGain);
  emit(world, 'attack', { who: f.index, move: name });
}

function applyHit(world, attacker, defender, move, hitX, hitY) {
  const blocked = defender.blocking && defender.grounded && defender.stun === 0;
  if (blocked) {
    defender.hp = Math.max(0, defender.hp - CHIP_DAMAGE);
    defender.stun = move.blockstun;
    defender.vx = attacker.facing * move.pushback * 0.6;
    defender.meter = Math.min(MAX_METER, defender.meter + 5);
    attacker.meter = Math.min(MAX_METER, attacker.meter + 3);
    spawnSparks(world, hitX, hitY, 5, '#bfe9ff', 3);
    addFloater(world, hitX, hitY - 14, 'BLOCK', '#bfe9ff');
    world.hitStop = Math.max(world.hitStop, 2);
    emit(world, 'block', { who: attacker.index, damage: CHIP_DAMAGE });
    return;
  }
  defender.hp = Math.max(0, defender.hp - move.damage);
  defender.stun = move.hitstun;
  defender.state = defender.hp <= 0 ? 'ko' : 'hit';
  defender.stateTick = 0;
  defender.vx = attacker.facing * move.pushback;
  if (!defender.grounded) defender.vy = Math.min(defender.vy, -2);
  attacker.meter = Math.min(MAX_METER, attacker.meter + move.meterOnHit);
  defender.meter = Math.min(MAX_METER, defender.meter + 4);
  spawnSparks(world, hitX, hitY, 12, '#ffe66d', 5);
  spawnSparks(world, hitX, hitY, 6, '#ffffff', 3);
  addFloater(world, hitX, hitY - 16, String(move.damage), '#ffe66d');
  world.shake = Math.max(world.shake, move.damage >= 10 ? 7 : 4);
  world.hitStop = Math.max(world.hitStop, move.hitStop);
  emit(world, 'hit', { who: attacker.index, damage: move.damage, move: move.label });
}

function cpuDecide(world, f, foe) {
  const rng = world.rng;
  const dx = foe.x - f.x;
  const dist = Math.abs(dx);
  const toward = dx > 0 ? 'right' : 'left';
  const away = dx > 0 ? 'left' : 'right';
  const plan = { left: false, right: false, jump: false, block: false, punch: false, kick: false, special: false };
  // Block an incoming strike or bolt sometimes.
  const foeThreat = ATTACK_STATES.has(foe.state) && dist < 190;
  const boltNear = world.projectiles.some((p) => p.owner !== f.index && Math.abs(p.x - f.x) < 170);
  if ((foeThreat || boltNear) && rng.chance(CPU.blockChance + 0.25)) {
    plan.block = true;
    return plan;
  }
  if (dist > 340 && f.meter >= BOLT_COST && rng.chance(CPU.boltChance)) {
    plan.special = true;
    return plan;
  }
  if (dist <= MOVES.punch.range + 40) {
    if (rng.chance(CPU.aggression)) plan.punch = true;
    else if (rng.chance(0.3)) plan.block = true;
    return plan;
  }
  if (dist <= MOVES.kick.range + 46) {
    if (rng.chance(CPU.aggression * 0.8)) plan.kick = true;
    else plan[toward] = true;
    return plan;
  }
  if (rng.chance(CPU.jumpChance)) plan.jump = true;
  if (rng.chance(CPU.retreatChance) && dist < 220) plan[away] = true;
  else plan[toward] = true;
  return plan;
}

function cpuInput(world, f, foe) {
  f.cpu.thinkTick -= 1;
  if (f.cpu.thinkTick <= 0 || !f.cpu.plan) {
    f.cpu.plan = cpuDecide(world, f, foe);
    f.cpu.thinkTick = CPU.thinkEvery + world.rng.int(0, 6);
  }
  return f.cpu.plan;
}

function stepFighter(world, f, foe, input, prev) {
  const pressed = (key) => Boolean(input[key]) && !(prev && prev[key]);
  f.stateTick += 1;
  if (f.stun > 0) f.stun -= 1;

  // Ghost health eases down toward real health for the damage trail.
  if (f.ghostHp > f.hp) f.ghostHp = Math.max(f.hp, f.ghostHp - 0.35);
  else f.ghostHp = f.hp;

  const busy = isBusy(f);
  f.blocking = Boolean(input.block) && f.grounded && !ATTACK_STATES.has(f.state) && f.state !== 'hit' && f.state !== 'ko';

  if (f.state === 'ko') {
    f.vx *= 0.8;
  } else if (!busy) {
    if (pressed('punch')) {
      startAttack(world, f, f.grounded ? 'punch' : 'airPunch');
    } else if (pressed('kick') && f.grounded) {
      startAttack(world, f, 'kick');
    } else if (pressed('special') && f.grounded) {
      startAttack(world, f, 'bolt');
    } else if (pressed('jump') && f.grounded) {
      f.vy = PHYSICS.jumpVelocity;
      f.grounded = false;
      f.state = 'jump';
      emit(world, 'jump', { who: f.index });
    }
  }

  // Horizontal movement.
  if (!isBusy(f) || !f.grounded) {
    const speed = f.grounded ? PHYSICS.walkSpeed : PHYSICS.airDrift;
    if (input.left && !f.blocking) {
      f.vx = -speed;
      if (f.grounded && f.state !== 'jump') f.state = 'walk';
      f.walkCycle += 0.22;
    } else if (input.right && !f.blocking) {
      f.vx = speed;
      if (f.grounded && f.state !== 'jump') f.state = 'walk';
      f.walkCycle += 0.22;
    } else if (f.grounded) {
      f.vx *= 0.6;
      if (!ATTACK_STATES.has(f.state) && f.state !== 'hit') f.state = f.blocking ? 'block' : 'idle';
    }
  } else if (f.grounded) {
    f.vx *= 0.75;
  }

  // Facing follows the opponent while free to act.
  if (!ATTACK_STATES.has(f.state) && f.state !== 'hit' && f.state !== 'ko') {
    f.facing = foe.x >= f.x ? 1 : -1;
  }

  // Attack progression and projectile launch.
  if (ATTACK_STATES.has(f.state)) {
    const move = MOVES[f.state];
    const total = move.startup + move.active + move.recovery;
    if (f.state === 'bolt' && f.stateTick === move.startup && !f.hasHit) {
      f.hasHit = true;
      const half = PHYSICS.bodyWidth / 2;
      world.projectiles.push({
        owner: f.index,
        x: f.x + f.facing * (half + 16),
        y: f.y - 86,
        vx: f.facing * move.projectileSpeed,
        radius: move.projectileRadius,
        life: 110,
      });
      emit(world, 'bolt', { who: f.index });
    }
    if (f.stateTick >= total) {
      f.state = f.grounded ? 'idle' : 'jump';
      f.stateTick = 0;
      f.hasHit = false;
    }
  }
  if (f.state === 'hit' && f.stun <= 0) {
    f.state = f.grounded ? 'idle' : 'jump';
    f.stateTick = 0;
  }

  // Physics.
  f.x += f.vx;
  if (!f.grounded || f.vy < 0) {
    f.vy += PHYSICS.gravity;
    f.y += f.vy;
    if (f.y >= STAGE.floorY) {
      f.y = STAGE.floorY;
      f.vy = 0;
      f.grounded = true;
      if (f.state === 'jump') f.state = 'idle';
      emit(world, 'land', { who: f.index });
    }
  }
  clampStage(f);
}

function resolveStrikes(world) {
  for (let i = 0; i < 2; i++) {
    const attacker = world.fighters[i];
    const defender = world.fighters[1 - i];
    if (attacker.hasHit || defender.state === 'ko') continue;
    const hit = moveHitbox(attacker);
    if (!hit) continue;
    const body = bodyBox(defender);
    if (boxesOverlap(hit, body)) {
      attacker.hasHit = true;
      const hx = attacker.facing > 0 ? body.x + 6 : body.x + body.w - 6;
      const hy = hit.y + hit.h / 2;
      applyHit(world, attacker, defender, MOVES[attacker.state], hx, hy);
    }
  }
}

function stepProjectiles(world) {
  const move = MOVES.bolt;
  const kept = [];
  for (const p of world.projectiles) {
    p.x += p.vx;
    p.life -= 1;
    if (p.life <= 0 || p.x < STAGE.leftWall - 30 || p.x > STAGE.rightWall + 30) continue;
    // Two bolts cancel each other out.
    const rival = world.projectiles.find(
      (q) => q !== p && q.owner !== p.owner && Math.abs(q.x - p.x) < p.radius + q.radius && Math.abs(q.y - p.y) < 30,
    );
    if (rival) {
      rival.life = 0;
      spawnSparks(world, p.x, p.y, 14, '#ffffff', 4);
      emit(world, 'boltClash', {});
      continue;
    }
    const target = world.fighters[1 - p.owner];
    const body = bodyBox(target);
    const boltBox = { x: p.x - p.radius, y: p.y - p.radius, w: p.radius * 2, h: p.radius * 2 };
    if (target.state !== 'ko' && boxesOverlap(boltBox, body)) {
      const attacker = world.fighters[p.owner];
      applyHit(world, attacker, target, move, p.x, p.y);
      continue;
    }
    kept.push(p);
  }
  world.projectiles = kept.filter((p) => p.life > 0);
}

function separateBodies(world) {
  const [a, b] = world.fighters;
  if (a.state === 'ko' || b.state === 'ko') return;
  const minGap = PHYSICS.pushApart;
  const dx = b.x - a.x;
  if (Math.abs(dx) < minGap && Math.abs(a.y - b.y) < 90) {
    const push = (minGap - Math.abs(dx)) / 2;
    const dir = dx >= 0 ? 1 : -1;
    a.x -= dir * push;
    b.x += dir * push;
    clampStage(a);
    clampStage(b);
  }
}

function endRound(world, winnerIndex, reason) {
  world.lastRoundWinner = winnerIndex;
  if (winnerIndex >= 0) world.wins[winnerIndex] += 1;
  world.phase = 'roundEnd';
  world.phaseTick = 0;
  emit(world, 'roundEnd', { winner: winnerIndex, reason });
  if (winnerIndex >= 0 && world.wins[winnerIndex] >= ROUNDS_TO_WIN) {
    world.winner = winnerIndex;
  }
}

const NO_INPUT = Object.freeze({
  left: false,
  right: false,
  jump: false,
  block: false,
  punch: false,
  kick: false,
  special: false,
});

export function stepWorld(world, inputs) {
  // Tolerate missing/short input arrays so headless callers can step safely.
  const safeInputs = [inputs?.[0] ?? NO_INPUT, inputs?.[1] ?? NO_INPUT];
  world.events = [];
  world.tick += 1;
  world.phaseTick += 1;

  // Particles and floaters always drift, even during hit-stop.
  for (const s of world.sparks) {
    s.x += s.vx;
    s.y += s.vy;
    s.vy += 0.18;
    s.life -= 1;
  }
  world.sparks = world.sparks.filter((s) => s.life > 0);
  for (const fl of world.floaters) {
    fl.y += fl.vy;
    fl.life -= 1;
  }
  world.floaters = world.floaters.filter((fl) => fl.life > 0);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - 0.6);

  if (world.phase === 'intro') {
    if (world.phaseTick >= 75) {
      world.phase = 'fight';
      world.phaseTick = 0;
      emit(world, 'fightStart', { round: world.round });
    }
    return world;
  }

  if (world.phase === 'roundEnd') {
    // Let the loser settle, then next round or the match result.
    for (const f of world.fighters) {
      f.x += f.vx;
      f.vx *= 0.85;
      clampStage(f);
      if (f.ghostHp > f.hp) f.ghostHp = Math.max(f.hp, f.ghostHp - 0.35);
    }
    if (world.phaseTick >= 150) {
      if (world.winner >= 0) {
        world.phase = 'matchEnd';
        world.phaseTick = 0;
        emit(world, 'matchEnd', { winner: world.winner });
      } else {
        world.round += 1;
        resetRound(world, false);
      }
    }
    return world;
  }

  if (world.phase === 'matchEnd') return world;

  // phase === 'fight'
  if (world.hitStop > 0) {
    world.hitStop -= 1;
    return world;
  }

  world.timer -= 1 / 60;

  const effective = [safeInputs[0], safeInputs[1]];
  if (world.mode === 'cpu') effective[1] = cpuInput(world, world.fighters[1], world.fighters[0]);
  if (world.mode === 'attract') {
    effective[0] = cpuInput(world, world.fighters[0], world.fighters[1]);
    effective[1] = cpuInput(world, world.fighters[1], world.fighters[0]);
  }

  stepFighter(world, world.fighters[0], world.fighters[1], effective[0], world.prev[0]);
  stepFighter(world, world.fighters[1], world.fighters[0], effective[1], world.prev[1]);
  world.prev = [
    { ...effective[0] },
    { ...effective[1] },
  ];
  separateBodies(world);
  resolveStrikes(world);
  stepProjectiles(world);

  const [a, b] = world.fighters;
  if (a.hp <= 0 || b.hp <= 0) {
    const winner = a.hp <= 0 && b.hp <= 0 ? -1 : a.hp <= 0 ? 1 : 0;
    endRound(world, winner, 'ko');
  } else if (world.timer <= 0) {
    world.timer = 0;
    const winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
    endRound(world, winner, 'time');
  }
  return world;
}

export function matchSummary(world) {
  return {
    phase: world.phase,
    round: world.round,
    wins: [...world.wins],
    winner: world.winner,
    hp: world.fighters.map((f) => f.hp),
  };
}
