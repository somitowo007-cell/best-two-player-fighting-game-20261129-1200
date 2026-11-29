// Two-player keyboard input plus mouse menu clicks.
// Held keys are read every simulation step; one-shot presses (jump, attacks,
// menu choices) are queued so a press between frames is never lost.
//
// Player 1: A/D move · W jump · S block · F punch · G kick · H special
// Player 2: ←/→ move · ↑ jump · ↓ block · , punch · . kick · / special
//           (numpad 1/2/3 also work for player 2's attacks)
// Global:   1 vs CPU · 2 two players · P/Esc pause · R rematch · M mute ·
//           T toggle hitbox/range overlay · Enter/Space confirm

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;
export const ACTION_RANGES = 16;
export const ACTION_MODE_CPU = 32;
export const ACTION_MODE_VERSUS = 64;

function emptyPad() {
  return { left: false, right: false, block: false, jump: false, punch: false, kick: false, special: false };
}

const P1_KEYS = {
  KeyA: 'left', KeyD: 'right', KeyS: 'block',
  KeyW: 'jump', KeyF: 'punch', KeyG: 'kick', KeyH: 'special',
};
const P2_KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'block',
  ArrowUp: 'jump', Comma: 'punch', Period: 'kick', Slash: 'special',
  Numpad1: 'punch', Numpad2: 'kick', Numpad3: 'special',
};
const HELD = new Set(['left', 'right', 'block']);

export function createInput(canvas, toField) {
  const pads = [emptyPad(), emptyPad()];
  const queued = [emptyPad(), emptyPad()];
  let actions = 0;
  let click = null; // {x, y} in field coordinates, taken once

  function press(padIndex, key, down) {
    const pad = pads[padIndex];
    if (HELD.has(key)) pad[key] = down;
    else if (down) queued[padIndex][key] = true;
  }

  window.addEventListener('keydown', (event) => {
    if (event.code in P1_KEYS) { if (!event.repeat) press(0, P1_KEYS[event.code], true); }
    else if (event.code in P2_KEYS) { if (!event.repeat) press(1, P2_KEYS[event.code], true); }
    else if (event.code === 'Digit1') { if (!event.repeat) actions |= ACTION_MODE_CPU; }
    else if (event.code === 'Digit2') { if (!event.repeat) actions |= ACTION_MODE_VERSUS; }
    else if (event.code === 'Enter' || event.code === 'Space') { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (event.code === 'KeyP' || event.code === 'Escape') { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (event.code === 'KeyR') { if (!event.repeat) actions |= ACTION_RESTART; }
    else if (event.code === 'KeyM') { if (!event.repeat) actions |= ACTION_MUTE; }
    else if (event.code === 'KeyT') { if (!event.repeat) actions |= ACTION_RANGES; }
    else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    if (event.code in P1_KEYS) press(0, P1_KEYS[event.code], false);
    else if (event.code in P2_KEYS) press(1, P2_KEYS[event.code], false);
  });

  // A key released while the tab is hidden never sends keyup: let go of all.
  window.addEventListener('blur', () => {
    for (const pad of pads) { pad.left = false; pad.right = false; pad.block = false; }
  });

  canvas.addEventListener('pointerdown', (event) => {
    click = toField(event.clientX, event.clientY);
  });

  return {
    /** This step's controls for one fighter: held state plus queued presses. */
    readPad(index) {
      const pad = pads[index];
      const q = queued[index];
      const out = {
        left: pad.left, right: pad.right, block: pad.block,
        jump: q.jump, punch: q.punch, kick: q.kick, special: q.special,
      };
      q.jump = false; q.punch = false; q.kick = false; q.special = false;
      return out;
    },
    takeActions() { const taken = actions; actions = 0; return taken; },
    takeClick() { const taken = click; click = null; return taken; },
  };
}
