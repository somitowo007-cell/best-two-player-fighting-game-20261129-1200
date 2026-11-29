// The fight itself: two fighters, physics, frame-data moves with hitboxes,
// projectiles, blocking, rounds, the timer, and the CPU opponent. No drawing
// and no browser here — step() advances one fixed step and returns event
// flags so the caller can play sounds and announce what happened.

import { CHARACTERS, CHIP_DAMAGE, FIELD, FIGHTER, METER_ON_BLOCK, METER_ON_HIT, MOVES, PROJECTILE, ROUND } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_WHIFF = 4;
export const EVENT_SPECIAL = 8;
export const EVENT_KO = 16;
export const EVENT_TIMEUP = 32;
export const EVENT_ROUND_END = 64;
export const EVENT_MATCH_END = 128;
export const EVENT_JUMP = 256;

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const IDLE_PAD = { left: false, right: false, block: false, jump: false, punch: false, kick: false, special: false };

function makeFighter(index) {
  return {
    index,
    x: 0, y: FIELD.groundY - FIGHTER.height,
    vx: 0, vy: 0,
    facing: index === 0 ? 1 : -1,
    health: FIGHTER.maxHealth,
    ghostHealth: FIGHTER.maxHealth,
    meter: 0,
    state: 'idle',       // idle | walk | jump | attack | hit | block | ko | win
    stateTime: 0,
    move: null,          // current move key while attacking
    moveFrame: 0,
    hasHit: false,
    blocking: false,
    crouching: false,
    walkCycle: 0,
    roundsWon: 0,
    flash: 0,            // white hit-flash timer
    koFall: 0,           // 0..1 fall-over animation
  };
}

export function createWorld(random) {
  const fighters = [makeFighter(0), makeFighter(1)];
  const projectiles = [];
  const sparks = [];
  const floaters = [];   // damage numbers
  const state = {
    fighters, projectiles, sparks, floaters,
    round: 1,
    phase: PHASE_INTRO,
    phaseTime: 0,
    timer: ROUND.seconds,
    winner: -1,          // fighter index who won the round / match
    matchWinner: -1,
    shake: 0,
    hitStop: 0,
    mode: 'cpu',         // 'cpu' | 'versus'
    elapsed: 0,
    lastEventText: '',
  };
  const ai = { think: 0, plan: { ...IDLE_PAD }, planTime: 0 };

  function resetFighter(f, x, facing) {
    f.x = x; f.y = FIELD.groundY - FIGHTER.height;
    f.vx = 0; f.vy = 0; f.facing = facing;
    f.health = FIGHTER.maxHealth; f.ghostHealth = FIGHTER.maxHealth;
    f.state = 'idle'; f.stateTime = 0; f.move = null; f.moveFrame = 0;
    f.hasHit = false; f.blocking = false; f.crouching = false;
    f.flash = 0; f.koFall = 0;
  }

  function startRound() {
    resetFighter(fighters[0], 380, 1);
    resetFighter(fighters[1], FIELD.width - 380 - FIGHTER.width, -1);
    projectiles.length = 0;
    sparks.length = 0;
    floaters.length = 0;
    state.phase = PHASE_INTRO;
    state.phaseTime = 0;
    state.timer = ROUND.seconds;
    state.winner = -1;
    state.shake = 0;
    state.hitStop = 0;
    ai.think = 0;
    ai.plan = { ...IDLE_PAD };
  }

  function resetMatch(mode) {
    state.mode = mode;
    state.round = 1;
    state.matchWinner = -1;
    fighters[0].roundsWon = 0;
    fighters[1].roundsWon = 0;
    fighters[0].meter = 0;
    fighters[1].meter = 0;
    state.elapsed = 0;
    startRound();
  }

  /** The attacking hitbox of a fighter mid-move, or null outside active frames. */
  function hitboxOf(f) {
    if (f.state !== 'attack' || !f.move) return null;
    const m = MOVES[f.move];
    if (f.moveFrame < m.startup || f.moveFrame >= m.startup + m.active) return null;
    const front = f.facing === 1 ? f.x + FIGHTER.width : f.x;
    const x = f.facing === 1 ? front : front - m.range;
    return { x, y: f.y + m.top, width: m.range, height: m.band, move: m, moveKey: f.move };
  }

  /** The full reach of a move (for the range overlay), whatever the frame. */
  function reachOf(f, moveKey) {
    const m = MOVES[moveKey];
    const front = f.facing === 1 ? f.x + FIGHTER.width : f.x;
    const x = f.facing === 1 ? front : front - m.range;
    return { x, y: f.y + m.top, width: m.range, height: m.band };
  }

  function hurtboxOf(f) {
    return { x: f.x + 4, y: f.y + 4, width: FIGHTER.width - 8, height: FIGHTER.height - 4 };
  }

  function overlaps(a, b) {
    return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
  }

  function addSparks(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      sparks.push({
        x, y,
        vx: (random() - 0.5) * 520,
        vy: (random() - 0.7) * 420,
        life: 0.22 + random() * 0.22,
        age: 0,
        color,
        size: 3 + random() * 5,
      });
    }
  }

  function addFloater(x, y, text, color) {
    floaters.push({ x, y, text, color, age: 0, life: 0.8 });
  }

  function startMove(f, moveKey) {
    const m = MOVES[moveKey];
    if (moveKey === 'special') {
      if (f.meter < m.meterCost) return false;
      f.meter -= m.meterCost;
    }
    f.state = 'attack';
    f.move = moveKey;
    f.moveFrame = 0;
    f.hasHit = false;
    f.stateTime = 0;
    return true;
  }

  function applyHit(attacker, defender, move, hitX, hitY) {
    const blocked = defender.blocking && defender.y >= FIELD.groundY - FIGHTER.height - 1;
    if (blocked) {
      defender.health = Math.max(0, defender.health - CHIP_DAMAGE);
      defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + METER_ON_BLOCK);
      defender.state = 'block';
      defender.stateTime = 0;
      defender.vx = attacker.facing * move.pushback * 0.7;
      addSparks(hitX, hitY, '#7dd3fc', 7);
      addFloater(defender.x + FIGHTER.width / 2, defender.y - 14, 'BLOCK', '#7dd3fc');
      return EVENT_BLOCK;
    }
    defender.health = Math.max(0, defender.health - move.damage);
    defender.meter = Math.min(FIGHTER.maxMeter, defender.meter + METER_ON_HIT);
    attacker.meter = Math.min(FIGHTER.maxMeter, attacker.meter + move.meterGain);
    defender.state = 'hit';
    defender.stateTime = 0;
    defender.move = null;
    defender.vx = attacker.facing * move.pushback;
    defender.flash = 0.14;
    state.shake = Math.max(state.shake, move.damage >= 10 ? 10 : 6);
    state.hitStop = Math.max(state.hitStop, 0.045);
    addSparks(hitX, hitY, '#fde047', 12);
    addFloater(defender.x + FIGHTER.width / 2, defender.y - 14, `-${move.damage}`, '#f87171');
    return EVENT_HIT;
  }

  function endRound(winnerIndex, byTime) {
    state.winner = winnerIndex;
    if (winnerIndex >= 0) fighters[winnerIndex].roundsWon += 1;
    const loser = winnerIndex === 0 ? fighters[1] : fighters[0];
    if (winnerIndex >= 0 && loser.health <= 0) {
      loser.state = 'ko';
      loser.stateTime = 0;
    }
    if (winnerIndex >= 0) {
      const winner = fighters[winnerIndex];
      if (winner.state !== 'ko') winner.state = 'win';
    }
    state.phase = PHASE_ROUND_END;
    state.phaseTime = 0;
    state.lastEventText = byTime ? 'TIME UP' : 'K.O.';
    if (winnerIndex >= 0 && fighters[winnerIndex].roundsWon >= ROUND.winsNeeded) {
      state.matchWinner = winnerIndex;
    }
    return (byTime ? EVENT_TIMEUP : EVENT_KO) | EVENT_ROUND_END | (state.matchWinner >= 0 ? EVENT_MATCH_END : 0);
  }

  /** CPU opponent: re-plans a few times a second with human-ish delays. */
  function aiPad(me, foe, dt) {
    ai.think -= dt;
    ai.planTime -= dt;
    const gap = Math.abs((foe.x + FIGHTER.width / 2) - (me.x + FIGHTER.width / 2));
    const toward = foe.x > me.x ? 'right' : 'left';
    const away = foe.x > me.x ? 'left' : 'right';
    if (ai.think <= 0) {
      ai.think = 0.14 + random() * 0.16;
      const plan = { ...IDLE_PAD };
      const foeAttacking = foe.state === 'attack' && gap < 190;
      const boltComing = projectiles.some((p) => p.owner !== me.index && Math.abs(p.x - me.x) < 260);
      if (boltComing && random() < 0.55) plan.jump = true;
      else if (boltComing) plan.block = true;
      else if (foeAttacking && random() < 0.5) plan.block = true;
      else if (gap > 300) {
        plan[toward] = true;
        if (me.meter >= MOVES.special.meterCost && random() < 0.35) plan.special = true;
        else if (random() < 0.12) plan.jump = true;
      } else if (gap > 130) {
        plan[toward] = true;
        if (random() < 0.2) plan.kick = true;
      } else {
        const roll = random();
        if (roll < 0.42) plan.punch = true;
        else if (roll < 0.62) plan.kick = true;
        else if (roll < 0.72) plan.block = true;
        else if (roll < 0.82) plan[away] = true;
        else if (me.meter >= MOVES.special.meterCost && roll < 0.92) plan.special = true;
        else plan[toward] = true;
      }
      // Low health makes the CPU a little braver.
      if (me.health < 30 && random() < 0.25 && gap <= 130) plan.kick = true;
      ai.plan = plan;
      ai.planTime = 0.12 + random() * 0.14;
    }
    if (ai.planTime <= 0) return { ...IDLE_PAD };
    const out = { ...ai.plan };
    // One-shot actions fire once, not for the whole plan.
    ai.plan.jump = false; ai.plan.punch = false; ai.plan.kick = false; ai.plan.special = false;
    return out;
  }

  function stepFighter(f, foe, pad, dt, canAct) {
    let events = 0;
    f.stateTime += dt;
    if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);
    // Ghost health bar drains toward real health.
    if (f.ghostHealth > f.health) f.ghostHealth = Math.max(f.health, f.ghostHealth - dt * 26);
    else f.ghostHealth = f.health;

    const grounded = f.y >= FIELD.groundY - FIGHTER.height - 0.5;
    const busy = f.state === 'attack' || f.state === 'hit' || f.state === 'block' || f.state === 'ko' || f.state === 'win';

    if (f.state === 'ko') f.koFall = Math.min(1, f.koFall + dt * 2.2);

    if (canAct && !busy) {
      f.blocking = pad.block && grounded;
      f.crouching = pad.block && grounded;
      if (pad.jump && grounded && !f.blocking) {
        f.vy = -FIGHTER.jumpVelocity;
        f.state = 'jump';
        events |= EVENT_JUMP;
      } else if (pad.punch) {
        startMove(f, grounded ? 'punch' : 'airPunch');
        events |= EVENT_WHIFF;
      } else if (pad.kick && grounded) {
        startMove(f, 'kick');
        events |= EVENT_WHIFF;
      } else if (pad.special && grounded) {
        if (startMove(f, 'special')) events |= EVENT_SPECIAL;
      }
    } else {
      f.blocking = f.state === 'block';
      f.crouching = false;
    }

    if (f.state === 'attack') {
      f.moveFrame += 1;
      const m = MOVES[f.move];
      // The special launches its projectile on the first active frame.
      if (f.move === 'special' && f.moveFrame === m.startup && !f.hasHit) {
        f.hasHit = true;
        projectiles.push({
          owner: f.index,
          x: f.facing === 1 ? f.x + FIGHTER.width + 6 : f.x - PROJECTILE.width - 6,
          y: f.y + m.top + 6,
          vx: f.facing * PROJECTILE.speed,
          life: PROJECTILE.life,
        });
      }
      if (f.moveFrame >= m.startup + m.active + m.recovery) {
        f.state = grounded ? 'idle' : 'jump';
        f.move = null;
        f.moveFrame = 0;
      }
    } else if (f.state === 'hit') {
      const stun = 0.3;
      if (f.stateTime >= stun) { f.state = grounded ? 'idle' : 'jump'; f.stateTime = 0; }
    } else if (f.state === 'block') {
      if (f.stateTime >= 0.18) { f.state = 'idle'; f.stateTime = 0; }
    }

    // Horizontal movement: walk input, or knockback decay.
    const walkSpeed = CHARACTERS[f.index].walk;
    if (canAct && !busy && !f.blocking) {
      const dir = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
      f.vx = dir * walkSpeed;
      if (dir !== 0 && grounded) {
        f.state = 'walk';
        f.walkCycle += dt * 9;
      } else if (grounded && f.state === 'walk') f.state = 'idle';
    } else if (grounded) {
      f.vx *= Math.max(0, 1 - dt * 8);
      if (Math.abs(f.vx) < 4) f.vx = 0;
    }

    f.x += f.vx * dt;
    f.x = Math.min(FIELD.right - FIGHTER.width, Math.max(FIELD.left, f.x));

    // Gravity and landing.
    if (!grounded || f.vy < 0) {
      f.vy += FIGHTER.gravity * dt;
      f.y += f.vy * dt;
      if (f.y >= FIELD.groundY - FIGHTER.height) {
        f.y = FIELD.groundY - FIGHTER.height;
        f.vy = 0;
        if (f.state === 'jump') f.state = 'idle';
      } else if (f.state !== 'attack' && f.state !== 'hit' && f.state !== 'ko') {
        f.state = 'jump';
      }
    }

    // Always face the opponent while free to act.
    if (!busy) f.facing = foe.x + FIGHTER.width / 2 >= f.x + FIGHTER.width / 2 ? 1 : -1;
    return events;
  }

  function stepProjectiles(dt) {
    let events = 0;
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      const p = projectiles[i];
      p.x += p.vx * dt;
      p.life -= dt;
      const target = fighters[1 - p.owner];
      const attacker = fighters[p.owner];
      const box = { x: p.x, y: p.y, width: PROJECTILE.width, height: PROJECTILE.height };
      let dead = p.life <= 0 || p.x < FIELD.left - 60 || p.x > FIELD.right + 60;
      // Two bolts cancel each other out.
      for (let j = projectiles.length - 1; j >= 0 && !dead; j -= 1) {
        if (j === i) continue;
        const q = projectiles[j];
        if (q.owner === p.owner) continue;
        if (overlaps(box, { x: q.x, y: q.y, width: PROJECTILE.width, height: PROJECTILE.height })) {
          addSparks(p.x + PROJECTILE.width / 2, p.y + PROJECTILE.height / 2, '#facc15', 14);
          projectiles.splice(Math.max(i, j), 1);
          projectiles.splice(Math.min(i, j), 1);
          dead = true;
          i -= 1;
        }
      }
      if (dead) {
        if (projectiles[i] === p) projectiles.splice(i, 1);
        continue;
      }
      if (target.state !== 'ko' && overlaps(box, hurtboxOf(target))) {
        events |= applyHit(attacker, target, MOVES.special, p.x + PROJECTILE.width / 2, p.y + PROJECTILE.height / 2);
        projectiles.splice(i, 1);
      }
    }
    return events;
  }

  function stepEffects(dt) {
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.age += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 900 * dt;
      if (s.age >= s.life) sparks.splice(i, 1);
    }
    for (let i = floaters.length - 1; i >= 0; i -= 1) {
      const fl = floaters[i];
      fl.age += dt;
      fl.y -= dt * 46;
      if (fl.age >= fl.life) floaters.splice(i, 1);
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
  }

  function separateFighters() {
    const [a, b] = fighters;
    const overlap = FIGHTER.pushApart - Math.abs((a.x + FIGHTER.width / 2) - (b.x + FIGHTER.width / 2));
    if (overlap > 0 && Math.abs(a.y - b.y) < FIGHTER.height) {
      const push = overlap / 2;
      if (a.x < b.x) { a.x -= push; b.x += push; } else { a.x += push; b.x -= push; }
      a.x = Math.min(FIELD.right - FIGHTER.width, Math.max(FIELD.left, a.x));
      b.x = Math.min(FIELD.right - FIGHTER.width, Math.max(FIELD.left, b.x));
    }
  }

  /**
   * One fixed step. pad1/pad2 are this step's controls. In CPU mode pad2 is
   * ignored and the AI drives fighter 2. `attract` runs a CPU-vs-CPU demo
   * behind the title screen (no rounds, no timer).
   */
  function step(dt, pad1, pad2, attract) {
    let events = 0;
    state.elapsed += dt;
    if (state.hitStop > 0 && !attract) {
      state.hitStop -= dt;
      stepEffects(dt);
      return events;
    }
    state.phaseTime += dt;

    let p1 = pad1 || IDLE_PAD;
    let p2 = pad2 || IDLE_PAD;
    if (attract) {
      p1 = aiPad(fighters[0], fighters[1], dt);
      p2 = aiPad(fighters[1], fighters[0], dt);
    } else if (state.mode === 'cpu') {
      p2 = aiPad(fighters[1], fighters[0], dt);
    }

    const canAct = attract || state.phase === PHASE_FIGHT;
    events |= stepFighter(fighters[0], fighters[1], p1, dt, canAct);
    events |= stepFighter(fighters[1], fighters[0], p2, dt, canAct);
    separateFighters();

    // Melee hits.
    if (canAct) {
      for (const [attacker, defender] of [[fighters[0], fighters[1]], [fighters[1], fighters[0]]]) {
        const hb = hitboxOf(attacker);
        if (!hb || attacker.hasHit) continue;
        if (defender.state !== 'ko' && overlaps(hb, hurtboxOf(defender))) {
          attacker.hasHit = true;
          const hitX = attacker.facing === 1 ? hb.x + hb.width : hb.x;
          events |= applyHit(attacker, defender, hb.move, hitX, hb.y + hb.height / 2);
        }
      }
      events |= stepProjectiles(dt);
    }
    stepEffects(dt);

    if (attract) {
      // Demo fighters never finish: refill health before a KO.
      for (const f of fighters) if (f.health < 35) { f.health = 100; f.ghostHealth = 100; }
      return events;
    }

    if (state.phase === PHASE_INTRO && state.phaseTime >= ROUND.introSeconds) {
      state.phase = PHASE_FIGHT;
      state.phaseTime = 0;
    } else if (state.phase === PHASE_FIGHT) {
      state.timer = Math.max(0, state.timer - dt);
      const [a, b] = fighters;
      if (a.health <= 0 || b.health <= 0) {
        events |= endRound(a.health <= 0 ? 1 : 0, false);
      } else if (state.timer <= 0) {
        const winner = a.health === b.health ? -1 : (a.health > b.health ? 0 : 1);
        events |= endRound(winner, true);
      }
    } else if (state.phase === PHASE_ROUND_END && state.phaseTime >= ROUND.endSeconds) {
      if (state.matchWinner >= 0) {
        state.phase = PHASE_MATCH_END;
        state.phaseTime = 0;
      } else {
        state.round += 1;
        startRound();
      }
    }
    return events;
  }

  resetMatch('cpu');
  return { state, resetMatch, startRound, step, hitboxOf, reachOf, hurtboxOf };
}
