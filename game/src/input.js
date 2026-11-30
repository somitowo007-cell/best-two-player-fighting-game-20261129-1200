// input.js — two-player keyboard state plus global keys and mouse clicks.
// Player 1: A/D move, W jump, S block, F punch, G kick, H Neon Bolt.
// Player 2: arrows move/jump/block, comma punch, period kick, slash bolt
// (numpad 1/2/3 mirror comma/period/slash). Globals: 1/2 mode, Enter
// confirm, P or Escape pause, R rematch, M mute, T range overlay.

export function emptyInput() {
  return {
    left: false,
    right: false,
    jump: false,
    block: false,
    punch: false,
    kick: false,
    special: false,
  };
}

const P1_KEYS = {
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'jump',
  KeyS: 'block',
  KeyF: 'punch',
  KeyG: 'kick',
  KeyH: 'special',
};

const P2_KEYS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'jump',
  ArrowDown: 'block',
  Comma: 'punch',
  Period: 'kick',
  Slash: 'special',
  Numpad1: 'punch',
  Numpad2: 'kick',
  Numpad3: 'special',
};

export function createInput(target, canvas) {
  const p1 = emptyInput();
  const p2 = emptyInput();
  const pressed = new Set();
  let click = null;

  function onKeyDown(event) {
    const code = event.code;
    if (P1_KEYS[code]) p1[P1_KEYS[code]] = true;
    if (P2_KEYS[code]) p2[P2_KEYS[code]] = true;
    if (!event.repeat) pressed.add(code);
    if (code.startsWith('Arrow') || code === 'Space') event.preventDefault();
  }
  function onKeyUp(event) {
    const code = event.code;
    if (P1_KEYS[code]) p1[P1_KEYS[code]] = false;
    if (P2_KEYS[code]) p2[P2_KEYS[code]] = false;
  }
  function onClick(event) {
    if (!canvas || typeof canvas.getBoundingClientRect !== 'function') return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    click = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }
  function onBlur() {
    Object.assign(p1, emptyInput());
    Object.assign(p2, emptyInput());
  }

  if (target && typeof target.addEventListener === 'function') {
    target.addEventListener('keydown', onKeyDown);
    target.addEventListener('keyup', onKeyUp);
    target.addEventListener('blur', onBlur);
  }
  if (canvas && typeof canvas.addEventListener === 'function') {
    canvas.addEventListener('click', onClick);
  }

  return {
    p1,
    p2,
    // True once per physical press; consumed by the caller.
    consume(code) {
      if (!pressed.has(code)) return false;
      pressed.delete(code);
      return true;
    },
    consumeAny(codes) {
      for (const code of codes) {
        if (pressed.has(code)) {
          pressed.delete(code);
          return true;
        }
      }
      return false;
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    detach() {
      if (target && typeof target.removeEventListener === 'function') {
        target.removeEventListener('keydown', onKeyDown);
        target.removeEventListener('keyup', onKeyUp);
        target.removeEventListener('blur', onBlur);
      }
      if (canvas && typeof canvas.removeEventListener === 'function') {
        canvas.removeEventListener('click', onClick);
      }
    },
  };
}
