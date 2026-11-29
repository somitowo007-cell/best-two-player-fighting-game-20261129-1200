// Drawing only: world state plus the current screen in, pixels out.
// The 1280x720 rooftop is scaled to fit the window and centred. Fighters
// are drawn procedurally (body, limbs, poses per state) — original art, no
// image files. The range overlay (T) draws hurtboxes, active hitboxes and
// the full reach of each move so spacing is visible.

import { CHARACTERS, FIELD, FIGHTER, FONT, MENU, MOVES, PALETTE, PROJECTILE, TITLE_FONT } from './config.js';
import { PHASE_FIGHT, PHASE_INTRO, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';

/** Title-screen menu buttons in field coordinates (shared with click input). */
export const MENU_BUTTONS = MENU.map((item, i) => ({
  id: item.id,
  label: item.label,
  hint: item.hint,
  x: FIELD.width / 2 - 260,
  y: 398 + i * 86,
  width: 520,
  height: 68,
}));

export function buttonAt(x, y) {
  for (const b of MENU_BUTTONS) {
    if (x >= b.x && x <= b.x + b.width && y >= b.y && y <= b.y + b.height) return b.id;
  }
  return null;
}

export function createRenderer(canvas, world) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  // Fixed skyline: same rooftops every visit.
  const skyRand = createRandom(20261129);
  const farBuildings = [];
  const nearBuildings = [];
  const windows = [];
  let bx = -20;
  while (bx < FIELD.width + 40) {
    const w = 90 + skyRand() * 130;
    const h = 150 + skyRand() * 210;
    farBuildings.push({ x: bx, w, h });
    bx += w + 14;
  }
  bx = -10;
  while (bx < FIELD.width + 40) {
    const w = 120 + skyRand() * 160;
    const h = 90 + skyRand() * 150;
    nearBuildings.push({ x: bx, w, h });
    for (let wy = 0; wy < h - 24; wy += 26) {
      for (let wx = 12; wx < w - 16; wx += 26) {
        if (skyRand() < 0.42) windows.push({ x: bx + wx, y: FIELD.groundY - h + 12 + wy });
      }
    }
    bx += w + 22;
  }
  const stars = [];
  for (let i = 0; i < 90; i += 1) stars.push({ x: skyRand() * FIELD.width, y: skyRand() * 260, r: 0.8 + skyRand() * 1.6 });

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  function toField(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (clientX * ratio - view.x) / view.scale,
      y: (clientY * ratio - view.y) / view.scale,
    };
  }

  function text(value, x, y, size, color, align = 'center', font = FONT, baseline = 'alphabetic') {
    ctx.font = `${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(value, x, y);
  }

  function drawBackground(elapsed) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#e2e8f0';
    for (const s of stars) {
      ctx.globalAlpha = 0.35 + 0.3 * Math.sin(elapsed * 1.7 + s.x);
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Moon with a soft halo.
    ctx.fillStyle = 'rgba(245, 240, 216, 0.18)';
    ctx.beginPath(); ctx.arc(1085, 105, 62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.moon;
    ctx.beginPath(); ctx.arc(1085, 105, 40, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.skyTop;
    ctx.beginPath(); ctx.arc(1102, 92, 34, 0, Math.PI * 2); ctx.fill();
    // Skyline.
    ctx.fillStyle = PALETTE.farBuildings;
    for (const b of farBuildings) ctx.fillRect(b.x, FIELD.groundY - b.h, b.w, b.h);
    ctx.fillStyle = PALETTE.nearBuildings;
    for (const b of nearBuildings) ctx.fillRect(b.x, FIELD.groundY - b.h, b.w, b.h);
    ctx.fillStyle = PALETTE.windows;
    for (const w of windows) ctx.fillRect(w.x, w.y, 9, 12);
    // Neon sign on the left building.
    ctx.save();
    ctx.shadowColor = PALETTE.neonSign;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = PALETTE.neonSign;
    ctx.lineWidth = 3;
    ctx.strokeRect(84, 300, 190, 56);
    ctx.restore();
    text('ROOFTOP', 179, 338, 30, PALETTE.neonSign, 'center', TITLE_FONT);
    // The roof itself.
    ctx.fillStyle = PALETTE.roof;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.roofLine;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 5);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 2;
    for (let x = 60; x < FIELD.width; x += 120) {
      ctx.beginPath(); ctx.moveTo(x, FIELD.groundY + 6); ctx.lineTo(x - 18, FIELD.height); ctx.stroke();
    }
    // Stage bounds.
    ctx.fillStyle = 'rgba(250, 204, 21, 0.5)';
    ctx.fillRect(FIELD.left - 4, FIELD.groundY - 8, 4, 16);
    ctx.fillRect(FIELD.right, FIELD.groundY - 8, 4, 16);
  }

  function limb(x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function drawFighter(f, elapsed) {
    const c = CHARACTERS[f.index];
    const cx = f.x + FIGHTER.width / 2;
    const ground = FIELD.groundY;
    // Shadow.
    const airH = Math.max(0, ground - (f.y + FIGHTER.height));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, ground + 10, 34 - Math.min(16, airH * 0.05), 8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, f.y + FIGHTER.height);
    if (f.state === 'ko') ctx.rotate(-f.facing * f.koFall * 1.35);
    ctx.scale(f.facing, 1);
    const bob = f.state === 'idle' ? Math.sin(elapsed * 5 + f.index * 2) * 3 : 0;
    const lean = f.state === 'hit' ? -7 : f.state === 'walk' ? 3 : 0;
    ctx.translate(lean, bob);
    const flash = f.flash > 0;
    const body = flash ? '#ffffff' : c.body;
    const trim = flash ? '#ffffff' : c.trim;

    // Legs (walk cycle, jump tuck, kick extension, KO sprawl).
    let frontFoot = { x: 16, y: 0 };
    let backFoot = { x: -16, y: 0 };
    if (f.state === 'walk') {
      const s = Math.sin(f.walkCycle);
      frontFoot = { x: 16 + s * 12, y: -Math.max(0, Math.cos(f.walkCycle)) * 8 };
      backFoot = { x: -16 - s * 12, y: -Math.max(0, -Math.cos(f.walkCycle)) * 8 };
    } else if (f.state === 'jump') {
      frontFoot = { x: 14, y: -22 };
      backFoot = { x: -10, y: -30 };
    } else if (f.state === 'attack' && f.move === 'kick' && f.moveFrame >= MOVES.kick.startup) {
      frontFoot = { x: 62, y: -58 };
      backFoot = { x: -12, y: 0 };
    } else if (f.crouching) {
      frontFoot = { x: 20, y: 0 };
      backFoot = { x: -20, y: 0 };
    }
    limb(0, -62, frontFoot.x, frontFoot.y, 13, flash ? '#ffffff' : c.pants);
    limb(0, -62, backFoot.x, backFoot.y, 13, flash ? '#ffffff' : c.pants);
    // Shoes.
    ctx.fillStyle = trim;
    ctx.fillRect(frontFoot.x - 4, frontFoot.y - 7, 20, 8);
    ctx.fillRect(backFoot.x - 4, backFoot.y - 7, 20, 8);

    // Torso.
    const torsoTop = f.crouching ? -96 : -112;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-17, -58);
    ctx.lineTo(17, -58);
    ctx.lineTo(13, torsoTop);
    ctx.lineTo(-13, torsoTop);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.fillRect(-17, -66, 34, 8); // belt

    // Arms: guard by default; punch extends; block crosses; win raises.
    const shoulder = { x: 8, y: torsoTop + 12 };
    let frontHand = { x: 30, y: torsoTop + 26 };
    let backHand = { x: 18, y: torsoTop + 38 };
    if (f.state === 'attack' && (f.move === 'punch' || f.move === 'airPunch') && f.moveFrame >= MOVES.punch.startup) {
      frontHand = { x: 58, y: torsoTop + 16 };
    } else if (f.state === 'attack' && f.move === 'special' && f.moveFrame >= MOVES.special.startup - 4) {
      frontHand = { x: 44, y: torsoTop + 18 };
      backHand = { x: 40, y: torsoTop + 30 };
    } else if (f.blocking || f.state === 'block') {
      frontHand = { x: 24, y: torsoTop + 18 };
      backHand = { x: 24, y: torsoTop + 42 };
    } else if (f.state === 'win') {
      frontHand = { x: 22, y: torsoTop - 34 };
      backHand = { x: -16, y: torsoTop - 30 };
    } else if (f.state === 'hit') {
      frontHand = { x: 6, y: torsoTop + 8 };
      backHand = { x: -14, y: torsoTop + 20 };
    }
    limb(shoulder.x, shoulder.y, backHand.x, backHand.y, 10, body);
    limb(shoulder.x, shoulder.y, frontHand.x, frontHand.y, 10, body);
    ctx.fillStyle = flash ? '#ffffff' : c.skin;
    ctx.beginPath(); ctx.arc(frontHand.x, frontHand.y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(backHand.x, backHand.y, 7, 0, Math.PI * 2); ctx.fill();
    // Special charge glow.
    if (f.state === 'attack' && f.move === 'special') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.75)';
      ctx.beginPath(); ctx.arc(frontHand.x + 8, frontHand.y, 9 + Math.sin(elapsed * 30) * 2, 0, Math.PI * 2); ctx.fill();
    }

    // Head and hair.
    const headY = torsoTop - 16;
    ctx.fillStyle = flash ? '#ffffff' : c.skin;
    ctx.beginPath(); ctx.arc(2, headY, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : c.hair;
    ctx.beginPath(); ctx.arc(0, headY - 5, 14, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillRect(-14, headY - 7, 30, 5);
    // Eye.
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(8, headY - 2, 4, 4);
    ctx.restore();

    // Name tag while fighting.
    if (f.state !== 'ko') text(c.name, cx, f.y - 12, 15, c.body, 'center', TITLE_FONT);
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      const ownerColor = CHARACTERS[p.owner].body;
      ctx.save();
      ctx.shadowColor = ownerColor;
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.ellipse(p.x + PROJECTILE.width / 2, p.y + PROJECTILE.height / 2, PROJECTILE.width / 2, PROJECTILE.height / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ownerColor;
      ctx.beginPath();
      ctx.ellipse(p.x + PROJECTILE.width / 2, p.y + PROJECTILE.height / 2, PROJECTILE.width / 3, PROJECTILE.height / 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawEffects(state) {
    for (const s of state.sparks) {
      ctx.globalAlpha = Math.max(0, 1 - s.age / s.life);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    for (const fl of state.floaters) {
      ctx.globalAlpha = Math.max(0, 1 - fl.age / fl.life);
      text(fl.text, fl.x, fl.y, 24, fl.color, 'center', TITLE_FONT);
    }
    ctx.globalAlpha = 1;
  }

  function healthBar(x, y, width, f, alignRight) {
    const frac = Math.max(0, f.health / FIGHTER.maxHealth);
    const ghost = Math.max(0, f.ghostHealth / FIGHTER.maxHealth);
    ctx.fillStyle = PALETTE.healthBack;
    ctx.fillRect(x, y, width, 22);
    ctx.fillStyle = PALETTE.healthGhost;
    ctx.fillRect(alignRight ? x + width * (1 - ghost) : x, y, width * ghost, 22);
    ctx.fillStyle = frac > 0.3 ? PALETTE.healthFull : PALETTE.danger;
    ctx.fillRect(alignRight ? x + width * (1 - frac) : x, y, width * frac, 22);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, 22);
    // Segment ticks every 10 HP.
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i += 1) {
      const tx = x + (width / 10) * i;
      ctx.beginPath(); ctx.moveTo(tx, y); ctx.lineTo(tx, y + 22); ctx.stroke();
    }
  }

  function meterBar(x, y, width, f, alignRight) {
    const frac = Math.max(0, f.meter / FIGHTER.maxMeter);
    const ready = f.meter >= MOVES.special.meterCost;
    ctx.fillStyle = PALETTE.healthBack;
    ctx.fillRect(x, y, width, 12);
    ctx.fillStyle = ready ? PALETTE.meterReady : PALETTE.meter;
    ctx.fillRect(alignRight ? x + width * (1 - frac) : x, y, width * frac, 12);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, width, 12);
    // Cost marker for the special.
    const costX = alignRight ? x + width * (1 - MOVES.special.meterCost / FIGHTER.maxMeter) : x + width * (MOVES.special.meterCost / FIGHTER.maxMeter);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(costX - 1, y - 3, 2, 18);
  }

  function drawHud(state, showRanges) {
    const [a, b] = state.fighters;
    const barW = 470;
    healthBar(36, 26, barW, a, false);
    healthBar(FIELD.width - 36 - barW, 26, barW, b, true);
    text(`${CHARACTERS[0].name}  ·  P1`, 36, 70, 19, CHARACTERS[0].body, 'left', TITLE_FONT);
    text(`${state.mode === 'cpu' ? 'CPU' : 'P2'}  ·  ${CHARACTERS[1].name}`, FIELD.width - 36, 70, 19, CHARACTERS[1].body, 'right', TITLE_FONT);
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      ctx.fillStyle = i < a.roundsWon ? PALETTE.accent : 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath(); ctx.arc(300 + i * 26, 62, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = i < b.roundsWon ? PALETTE.accent : 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath(); ctx.arc(FIELD.width - 300 - i * 26, 62, 8, 0, Math.PI * 2); ctx.fill();
    }
    // Timer.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(FIELD.width / 2 - 52, 14, 104, 62);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(FIELD.width / 2 - 52, 14, 104, 62);
    const t = Math.ceil(state.timer);
    text(String(t), FIELD.width / 2, 64, 44, t <= 10 ? PALETTE.danger : PALETTE.text, 'center', TITLE_FONT);
    text(`ROUND ${state.round}`, FIELD.width / 2, 98, 16, PALETTE.muted, 'center', TITLE_FONT);
    // Meters.
    meterBar(36, FIELD.height - 34, 360, a, false);
    meterBar(FIELD.width - 36 - 360, FIELD.height - 34, 360, b, true);
    text(a.meter >= MOVES.special.meterCost ? 'NEON BOLT READY (H)' : 'METER', 36, FIELD.height - 44, 14, PALETTE.muted, 'left');
    text(b.meter >= MOVES.special.meterCost ? (state.mode === 'cpu' ? 'NEON BOLT READY' : 'NEON BOLT READY (/)') : 'METER', FIELD.width - 36, FIELD.height - 44, 14, PALETTE.muted, 'right');
    if (showRanges) text('RANGE OVERLAY ON (T)', FIELD.width / 2, FIELD.height - 16, 14, PALETTE.accent, 'center');
  }

  function drawRanges(state) {
    for (const f of state.fighters) {
      const hurt = world.hurtboxOf(f);
      ctx.strokeStyle = PALETTE.hurtBox;
      ctx.lineWidth = 2;
      ctx.strokeRect(hurt.x, hurt.y, hurt.width, hurt.height);
      // Full reach of punch and kick, faint; active hitbox, solid.
      for (const key of ['punch', 'kick']) {
        const r = world.reachOf(f, key);
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(r.x, r.y, r.width, r.height);
        ctx.setLineDash([]);
        text(`${MOVES[key].name} ${MOVES[key].range}px`, r.x + r.width / 2, r.y - 6, 13, PALETTE.accent, 'center');
      }
      const hb = world.hitboxOf(f);
      if (hb) {
        ctx.fillStyle = 'rgba(248, 113, 113, 0.35)';
        ctx.fillRect(hb.x, hb.y, hb.width, hb.height);
        ctx.strokeStyle = '#f87171';
        ctx.strokeRect(hb.x, hb.y, hb.width, hb.height);
      }
    }
  }

  function banner(main, sub, color = PALETTE.text) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.45)';
    ctx.fillRect(0, 240, FIELD.width, 190);
    text(main, FIELD.width / 2, 340, 84, color, 'center', TITLE_FONT);
    if (sub) text(sub, FIELD.width / 2, 388, 26, PALETTE.muted, 'center');
  }

  function drawTitle(state, hoverId) {
    ctx.fillStyle = 'rgba(5, 8, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('NEON CLASH', FIELD.width / 2, 168, 92, PALETTE.accent, 'center', TITLE_FONT);
    text('ROOFTOP RUMBLE', FIELD.width / 2, 226, 44, PALETTE.text, 'center', TITLE_FONT);
    text('A two-player fighting game — best of 3 rounds, 99 seconds each', FIELD.width / 2, 268, 22, PALETTE.muted, 'center');
    text(`${CHARACTERS[0].name} — ${CHARACTERS[0].title}    vs    ${CHARACTERS[1].name} — ${CHARACTERS[1].title}`, FIELD.width / 2, 306, 20, PALETTE.text, 'center');
    for (const b of MENU_BUTTONS) {
      const active = hoverId === b.id;
      ctx.fillStyle = active ? '#7c3aed' : PALETTE.panel;
      ctx.fillRect(b.x, b.y, b.width, b.height);
      ctx.strokeStyle = active ? PALETTE.accent : '#64748b';
      ctx.lineWidth = active ? 3 : 2;
      ctx.strokeRect(b.x, b.y, b.width, b.height);
      text(b.label, FIELD.width / 2, b.y + 32, 28, PALETTE.text, 'center', TITLE_FONT);
      text(b.hint, FIELD.width / 2, b.y + 56, 16, PALETTE.muted, 'center');
    }
    text('P1: A/D move · W jump · S block · F punch · G kick · H special', FIELD.width / 2, 610, 19, CHARACTERS[0].body, 'center');
    text('P2: ←/→ move · ↑ jump · ↓ block · , punch · . kick · / special', FIELD.width / 2, 640, 19, CHARACTERS[1].body, 'center');
    text('P pause · R rematch · M mute · T range overlay · Click a mode or press 1 / 2', FIELD.width / 2, 672, 17, PALETTE.muted, 'center');
    drawHud(state, false);
  }

  function drawMatchEnd(state) {
    const w = state.fighters[state.matchWinner];
    const c = CHARACTERS[state.matchWinner];
    ctx.fillStyle = 'rgba(5, 8, 20, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text(`${c.name} WINS!`, FIELD.width / 2, 300, 88, c.body, 'center', TITLE_FONT);
    text(`${c.title} takes the rooftop ${w.roundsWon}–${state.fighters[1 - state.matchWinner].roundsWon}`, FIELD.width / 2, 352, 26, PALETTE.text, 'center');
    text('Press R or Enter for a rematch · 1 / 2 to switch mode', FIELD.width / 2, 408, 22, PALETTE.accent, 'center');
  }

  function draw(state, screen, showRanges, hoverId) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05081a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 0.6 : 0;
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawBackground(state.elapsed);
    drawFighter(state.fighters[0], state.elapsed);
    drawFighter(state.fighters[1], state.elapsed);
    drawProjectiles(state);
    drawEffects(state);
    if (showRanges && screen !== SCREEN_TITLE) drawRanges(state);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, hoverId);
      return;
    }
    drawHud(state, showRanges);
    if (screen === SCREEN_PAUSED) banner('PAUSED', 'Press P to resume');
    else if (state.phase === PHASE_INTRO) {
      const fight = state.phaseTime > 1.05;
      banner(fight ? 'FIGHT!' : `ROUND ${state.round}`, fight ? '' : 'Best of 3 — first to 2 rounds', fight ? PALETTE.accent : PALETTE.text);
    } else if (state.phase === PHASE_ROUND_END) {
      const winnerName = state.winner >= 0 ? CHARACTERS[state.winner].name : 'DRAW';
      banner(state.lastEventText, state.winner >= 0 ? `${winnerName} takes round ${state.round}` : 'Even health — round replayed', PALETTE.danger);
    } else if (state.phase === PHASE_MATCH_END) {
      drawMatchEnd(state);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
