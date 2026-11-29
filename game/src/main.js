// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. Screens:
// title (with a CPU-vs-CPU attract fight behind it), play and paused; the
// world itself runs intro → fight → round end → match end.
//
// ?seed=N fixes the AI's randomness. ?shot=cover|fight|special|end
// (with &seed=N) stages that scene, paints it twice and sets
// window.__shotReady for a screenshot.

import { CHARACTERS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_HIT, EVENT_JUMP, EVENT_KO, EVENT_MATCH_END, EVENT_ROUND_END, EVENT_SPECIAL, EVENT_TIMEUP, EVENT_WHIFF } from './world.js';
import { ACTION_CONFIRM, ACTION_MODE_CPU, ACTION_MODE_VERSUS, ACTION_MUTE, ACTION_PAUSE, ACTION_RANGES, ACTION_RESTART, createInput } from './input.js';
import { buttonAt, createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, world);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.showRanges, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toField);
  let screen = SCREEN_TITLE;
  let showRanges = false;
  let hoverId = null;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  function startMatch(mode) {
    world.resetMatch(mode);
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.select();
    announce(mode === 'cpu' ? 'Versus computer. Round 1. Fight!' : 'Two players. Round 1. Fight!');
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_MODE_CPU) startMatch('cpu');
      else if (actions & ACTION_MODE_VERSUS) startMatch('versus');
      else if (click) {
        const id = buttonAt(click.x, click.y);
        if (id) startMatch(id);
      }
    } else {
      if (actions & ACTION_PAUSE) {
        screen = screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
        announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
      }
      if (actions & ACTION_RANGES) showRanges = !showRanges;
      if (actions & ACTION_MODE_CPU) startMatch('cpu');
      else if (actions & ACTION_MODE_VERSUS) startMatch('versus');
      else if (actions & ACTION_RESTART) startMatch(world.state.mode);
      else if ((actions & ACTION_CONFIRM) && world.state.phase === 'matchEnd') startMatch(world.state.mode);
    }
    if (actions & ACTION_MUTE) announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
  }

  function playEvents(events) {
    if (events & EVENT_HIT) audio.hit();
    else if (events & EVENT_BLOCK) audio.block();
    else if (events & EVENT_WHIFF) audio.whoosh();
    if (events & EVENT_SPECIAL) audio.zap();
    if (events & EVENT_JUMP) audio.jump();
    if (events & EVENT_KO) audio.ko();
    if (events & EVENT_TIMEUP) audio.bell();
    if (events & EVENT_MATCH_END) {
      const name = CHARACTERS[world.state.matchWinner].name;
      announce(`${name} wins the match!`);
    } else if (events & EVENT_ROUND_END) {
      const w = world.state.winner;
      announce(w >= 0 ? `${CHARACTERS[w].name} takes round ${world.state.round}.` : 'Drawn round.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        world.step(STEP, null, null, true);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const events = world.step(STEP, input.readPad(0), input.readPad(1), false);
        playEvents(events);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, showRanges, hoverId);
  }

  canvas.addEventListener('pointermove', (event) => {
    if (screen !== SCREEN_TITLE) { hoverId = null; return; }
    const p = renderer.toField(event.clientX, event.clientY);
    hoverId = buttonAt(p.x, p.y);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Neon Clash Rooftop Rumble. Press 1 versus computer, or 2 for two players.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
