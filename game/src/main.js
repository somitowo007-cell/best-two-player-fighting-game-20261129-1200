// main.js — boot, fixed-step loop, screen flow, and event wiring.
// The page gives us canvas#game and the polite live region p#status.
// Title screen runs a CPU-vs-CPU attract fight; keys 1/2 (or menu clicks)
// start versus-CPU or two-player matches. P/Esc pause, R rematch, M mute,
// T toggles the range overlay, Enter confirms. ?shot= stages screenshots.

import { createAudio } from './audio.js';
import { createInput, emptyInput } from './input.js';
import { seedFromQuery } from './random.js';
import { drawGame } from './render.js';
import { buildShotWorld, shotFromQuery } from './shots.js';
import { createWorld, stepWorld } from './world.js';

const STEP_MS = 1000 / 60;
const MENU_BUTTONS = [
  { mode: 'cpu', x: 450, y: 362, w: 380, h: 48 },
  { mode: '2p', x: 450, y: 422, w: 380, h: 48 },
];

function announce(statusEl, text) {
  if (statusEl) statusEl.textContent = text;
}

function playEvents(audio, world) {
  for (const ev of world.events) {
    if (ev.type === 'hit') audio.play('hit');
    else if (ev.type === 'block') audio.play('block');
    else if (ev.type === 'bolt') audio.play('bolt');
    else if (ev.type === 'jump') audio.play('jump');
    else if (ev.type === 'land') audio.play('land');
    else if (ev.type === 'attack') audio.play(ev.move === 'kick' ? 'kick' : 'punch');
    else if (ev.type === 'roundEnd') audio.play('round');
    else if (ev.type === 'matchEnd') audio.play('ko');
  }
}

function boot() {
  const canvas = document.getElementById('game');
  const statusEl = document.getElementById('status');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = 1280;
  canvas.height = 720;

  const seed = seedFromQuery(location.search);
  const shot = shotFromQuery(location.search);
  const audio = createAudio();
  const input = createInput(window, canvas);

  let screen = 'title';
  let world = createWorld(seed, 'attract');
  let paused = false;
  let showRanges = false;
  let lastPhase = world.phase;
  let lastRound = world.round;

  if (shot) {
    const staged = buildShotWorld(shot, seed);
    if (staged) {
      world = staged.world;
      screen = staged.view.screen;
      showRanges = staged.view.showRanges;
      drawGame(ctx, world, staged.view);
      announce(statusEl, `Screenshot scene ${shot}: ${world.fighters[0].name} versus ${world.fighters[1].name}.`);
      return;
    }
  }

  function startMatch(mode) {
    world = createWorld(seed, mode);
    screen = 'play';
    paused = false;
    lastPhase = world.phase;
    lastRound = world.round;
    audio.resume();
    audio.play('select');
    announce(
      statusEl,
      mode === 'cpu'
        ? 'Versus computer. You are KAI: A D move, W jump, S block, F punch, G kick, H Neon Bolt.'
        : 'Two players. KAI uses A D W S F G H. VEX uses arrows and comma, period, slash.',
    );
  }

  function backToTitle() {
    world = createWorld(seed, 'attract');
    screen = 'title';
    paused = false;
    announce(statusEl, 'Neon Clash title screen. Press 1 for versus computer, 2 for two players.');
  }

  let accumulator = 0;
  let previous = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min(250, now - previous);
    previous = now;

    // Global keys, once per frame.
    if (input.consume('KeyM')) {
      audio.setMuted(!audio.muted);
      announce(statusEl, audio.muted ? 'Sound muted.' : 'Sound on.');
    }
    if (input.consume('KeyT')) showRanges = !showRanges;
    if (screen === 'title') {
      if (input.consume('Digit1') || input.consume('Numpad1')) startMatch('cpu');
      else if (input.consume('Digit2') || input.consume('Numpad2')) startMatch('2p');
      else if (input.consume('Enter')) startMatch('cpu');
      const click = input.takeClick();
      if (click) {
        const hit = MENU_BUTTONS.find(
          (b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h,
        );
        if (hit) startMatch(hit.mode);
      }
    } else {
      if (input.consumeAny(['KeyP', 'Escape'])) {
        paused = !paused;
        announce(statusEl, paused ? 'Paused.' : 'Resumed.');
      }
      if (input.consume('KeyR')) startMatch(world.mode === 'attract' ? 'cpu' : world.mode);
      if (world.phase === 'matchEnd' && input.consume('Enter')) {
        startMatch(world.mode === 'attract' ? 'cpu' : world.mode);
      }
      if (input.consume('KeyQ')) backToTitle();
      input.takeClick();
    }

    while (accumulator >= STEP_MS) {
      accumulator -= STEP_MS;
      if (!paused) {
        const inputs =
          screen === 'title'
            ? [emptyInput(), emptyInput()]
            : [input.p1, input.p2];
        stepWorld(world, inputs);
        if (screen !== 'title') playEvents(audio, world);
        if (world.phase !== lastPhase || world.round !== lastRound) {
          lastPhase = world.phase;
          lastRound = world.round;
          if (world.phase === 'fight') announce(statusEl, `Round ${world.round}. Fight.`);
          if (world.phase === 'roundEnd') {
            const w = world.lastRoundWinner;
            announce(statusEl, w < 0 ? 'Round drawn.' : `${world.fighters[w].name} takes the round.`);
          }
          if (world.phase === 'matchEnd') {
            const w = world.winner;
            announce(
              statusEl,
              w >= 0 ? `${world.fighters[w].name} wins the match ${world.wins[0]} to ${world.wins[1]}.` : 'Match drawn.',
            );
          }
        }
      }
    }

    drawGame(ctx, world, {
      screen,
      showRanges,
      paused,
      muted: audio.muted,
    });
  }

  announce(statusEl, 'Neon Clash title screen. Press 1 for versus computer, 2 for two players.');
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}
