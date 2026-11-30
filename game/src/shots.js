// shots.js — deterministic screenshot staging for shots.json.
// ?shot=cover|fight|special|end&seed=N places the world in the exact scene
// each screenshot shows, so the pictures are real renders of this code:
// cover = title over an attract fight, fight = punch connecting with the
// range overlay, special = Neon Bolt in flight, end = KAI WINS 2–1.

import { createWorld, stepWorld } from './world.js';
import { emptyInput } from './input.js';

export const SHOT_NAMES = ['cover', 'fight', 'special', 'end'];

function idlePair() {
  return [emptyInput(), emptyInput()];
}

function runSteps(world, steps, inputs) {
  for (let i = 0; i < steps; i++) stepWorld(world, inputs);
}

function toFightPhase(world) {
  // Intro lasts 75 steps; step just past it into the fight phase.
  runSteps(world, 80, idlePair());
}

export function buildShotWorld(name, seed) {
  if (name === 'cover') {
    const world = createWorld(seed, 'attract');
    runSteps(world, 240, idlePair());
    return { world, view: { screen: 'title', showRanges: false, paused: false, muted: false } };
  }
  if (name === 'fight') {
    const world = createWorld(seed, '2p');
    toFightPhase(world);
    const [a, b] = world.fighters;
    a.x = 560;
    b.x = 560 + 108;
    a.hp = 78;
    a.ghostHp = 86;
    b.hp = 64;
    b.ghostHp = 64;
    a.meter = 62;
    b.meter = 38;
    world.timer = 47;
    // One jab from KAI, held until its active frames connect.
    const punch = emptyInput();
    punch.punch = true;
    stepWorld(world, [punch, emptyInput()]);
    runSteps(world, 7, idlePair());
    return { world, view: { screen: 'play', showRanges: true, paused: false, muted: false } };
  }
  if (name === 'special') {
    const world = createWorld(seed, '2p');
    toFightPhase(world);
    const [a, b] = world.fighters;
    a.x = 380;
    b.x = 880;
    a.hp = 88;
    a.ghostHp = 88;
    b.hp = 71;
    b.ghostHp = 71;
    a.meter = 50;
    b.meter = 55;
    world.timer = 63;
    const bolt = emptyInput();
    bolt.special = true;
    stepWorld(world, [bolt, emptyInput()]);
    // Startup is 14 steps; run past launch so the bolt is mid-flight, and
    // start VEX's roundhouse so both moves read in one frame.
    runSteps(world, 16, idlePair());
    const kick = emptyInput();
    kick.kick = true;
    stepWorld(world, [emptyInput(), kick]);
    runSteps(world, 6, idlePair());
    return { world, view: { screen: 'play', showRanges: false, paused: false, muted: false } };
  }
  if (name === 'end') {
    const world = createWorld(seed, '2p');
    toFightPhase(world);
    const [a, b] = world.fighters;
    world.wins = [1, 1];
    world.round = 3;
    a.x = 560;
    b.x = 678;
    a.hp = 34;
    a.ghostHp = 34;
    b.hp = 5;
    b.ghostHp = 5;
    a.meter = 44;
    b.meter = 20;
    world.timer = 12;
    const punch = emptyInput();
    punch.punch = true;
    stepWorld(world, [punch, emptyInput()]);
    // Ride out hit-stop, the round-end pause, and into matchEnd.
    runSteps(world, 240, idlePair());
    return { world, view: { screen: 'play', showRanges: false, paused: false, muted: false } };
  }
  return null;
}

export function shotFromQuery(search) {
  try {
    const params = new URLSearchParams(search || '');
    const name = params.get('shot');
    return SHOT_NAMES.includes(name) ? name : null;
  } catch {
    return null;
  }
}
