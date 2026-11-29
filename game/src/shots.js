// Screenshot scenes behind ?shot=cover|fight|special|end (with &seed=N).
// Each scene plays the real rules forward from a fresh match with scripted
// pads, so the frame is what a short game really looks like and the same
// seed always gives the same frame. The four scenes match shots.json:
//   cover   — title screen over a CPU-vs-CPU attract fight
//   fight   — mid-round punch connecting, range overlay on
//   special — a Neon Bolt in flight while the other fighter kicks
//   end     — match-end winner screen, KAI takes it 2–1

import { STEP } from './config.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const IDLE = { left: false, right: false, block: false, jump: false, punch: false, kick: false, special: false };
const pad = (patch) => ({ ...IDLE, ...patch });

function steps(world, count, p1, p2) {
  for (let i = 0; i < count; i += 1) world.step(STEP, p1, p2, false);
}

/** Walk both fighters toward each other until they are in punch range. */
function closeDistance(world) {
  for (let i = 0; i < 400; i += 1) {
    const [a, b] = world.state.fighters;
    const gap = Math.abs((b.x + 27) - (a.x + 27));
    if (gap <= 130) break;
    world.step(STEP, pad({ right: true }), pad({ left: true }), false);
  }
}

export function stageShot(name, world) {
  if (name === 'cover') {
    world.resetMatch('versus');
    for (let i = 0; i < 240; i += 1) world.step(STEP, IDLE, IDLE, true);
    return { screen: SCREEN_TITLE, showRanges: false };
  }

  world.resetMatch('versus');
  // Skip the intro banner.
  steps(world, 110, IDLE, IDLE);

  if (name === 'fight') {
    closeDistance(world);
    // A few exchanges so the health bars are mid-round, then a punch.
    for (let round = 0; round < 3; round += 1) {
      world.step(STEP, pad({ punch: true }), pad({ punch: true }), false);
      steps(world, 42, IDLE, IDLE);
      world.step(STEP, pad({ kick: true }), pad({ block: true }), false);
      steps(world, 46, IDLE, IDLE);
    }
    closeDistance(world);
    world.step(STEP, pad({ punch: true }), IDLE, false);
    steps(world, 8, IDLE, IDLE); // freeze inside the punch's active frames
    return { screen: SCREEN_PLAY, showRanges: true };
  }

  if (name === 'special') {
    closeDistance(world);
    for (let round = 0; round < 4; round += 1) {
      world.step(STEP, pad({ kick: true }), pad({ punch: true }), false);
      steps(world, 48, IDLE, IDLE);
    }
    // Back off, then fire a bolt while VEX kicks.
    steps(world, 26, pad({ left: true }), pad({ right: true }));
    const [a] = world.state.fighters;
    a.meter = 100;
    world.step(STEP, pad({ special: true }), pad({ kick: true }), false);
    steps(world, 22, IDLE, IDLE); // bolt mid-flight
    return { screen: SCREEN_PLAY, showRanges: false };
  }

  // end: hand KAI two round wins with one round dropped, then the final KO.
  const [a, b] = world.state.fighters;
  a.roundsWon = 1;
  b.roundsWon = 1;
  world.state.round = 3;
  closeDistance(world);
  b.health = 6;
  b.ghostHealth = 6;
  world.step(STEP, pad({ punch: true }), IDLE, false);
  steps(world, 12, IDLE, IDLE);
  // Let the round-end and match-end phases play out.
  for (let i = 0; i < 320 && world.state.phase !== 'matchEnd'; i += 1) world.step(STEP, IDLE, IDLE, false);
  steps(world, 20, IDLE, IDLE);
  return { screen: SCREEN_PLAY, showRanges: false };
}
