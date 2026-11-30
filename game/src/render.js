// render.js — all canvas drawing: the neon rooftop, procedural fighters,
// HUD with ghost-damage health bars, range overlay, and screen text.
// Fighters are drawn from shapes each frame (no image files); poses follow
// the simulation state so punches, kicks, blocks, and KOs read clearly.

import { FIGHTERS, MAX_HEALTH, MAX_METER, MOVES, PHYSICS, STAGE } from './config.js';
import { bodyBox, moveHitbox } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, tick) {
  const grad = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  grad.addColorStop(0, '#0b0e1a');
  grad.addColorStop(0.55, '#1a1f3d');
  grad.addColorStop(1, '#2a1e3f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  // Stars.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 173 + 41) % STAGE.width;
    const y = (i * 97 + 13) % 260;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(tick / 40 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Crescent moon.
  ctx.fillStyle = '#f7f3d0';
  ctx.beginPath();
  ctx.arc(1085, 92, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#141a33';
  ctx.beginPath();
  ctx.arc(1108, 80, 36, 0, Math.PI * 2);
  ctx.fill();
}

function drawSkyline(ctx) {
  ctx.fillStyle = '#12172e';
  const towers = [
    [0, 300, 130, 306],
    [120, 240, 100, 366],
    [230, 330, 150, 276],
    [390, 270, 90, 336],
    [490, 320, 170, 286],
    [670, 250, 110, 356],
    [790, 310, 140, 296],
    [940, 265, 95, 341],
    [1045, 325, 235, 281],
  ];
  for (const [x, y, w, h] of towers) ctx.fillRect(x, y, w, h);
  // Lit windows.
  for (let i = 0; i < 90; i++) {
    const x = (i * 149 + 30) % 1240;
    const y = 270 + ((i * 61) % 300);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,230,109,0.85)' : 'rgba(125,249,255,0.55)';
    ctx.fillRect(x, y, 7, 10);
  }
  // Neon signs.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ff7df0';
  ctx.fillText('NEON', 250, 380);
  ctx.fillStyle = '#5ff2e0';
  ctx.fillText('CLASH', 812, 356);
  ctx.fillStyle = '#ffe66d';
  ctx.fillText('24H', 1070, 372);
}

function drawRoof(ctx) {
  // Roof slab and parapet.
  ctx.fillStyle = '#232946';
  ctx.fillRect(0, STAGE.floorY, STAGE.width, STAGE.height - STAGE.floorY);
  ctx.fillStyle = '#2e3760';
  ctx.fillRect(0, STAGE.floorY, STAGE.width, 10);
  ctx.strokeStyle = 'rgba(95,242,224,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, STAGE.floorY + 2);
  ctx.lineTo(STAGE.width, STAGE.floorY + 2);
  ctx.stroke();
  // Floor seams and a puddle reflecting the signs.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  for (let x = 80; x < STAGE.width; x += 120) {
    ctx.beginPath();
    ctx.moveTo(x, STAGE.floorY + 12);
    ctx.lineTo(x - 18, STAGE.height);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(125,249,255,0.12)';
  ctx.beginPath();
  ctx.ellipse(640, STAGE.floorY + 58, 190, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  // Rooftop props: AC unit, antenna, crates.
  ctx.fillStyle = '#1b213f';
  ctx.fillRect(86, STAGE.floorY - 64, 92, 64);
  ctx.strokeStyle = '#39406e';
  ctx.strokeRect(86, STAGE.floorY - 64, 92, 64);
  ctx.beginPath();
  ctx.moveTo(1140, STAGE.floorY);
  ctx.lineTo(1140, STAGE.floorY - 150);
  ctx.moveTo(1112, STAGE.floorY - 120);
  ctx.lineTo(1168, STAGE.floorY - 120);
  ctx.stroke();
  ctx.fillStyle = '#39406e';
  ctx.fillRect(1126, STAGE.floorY - 34, 30, 34);
  ctx.fillRect(1158, STAGE.floorY - 24, 24, 24);
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawFighter(ctx, f) {
  const pal = FIGHTERS[f.index].palette;
  const dir = f.facing;
  const ko = f.state === 'ko';
  const bob = f.grounded && !ko ? Math.sin(f.walkCycle * 2) * 2 : 0;
  const baseY = f.y + bob;
  const hipY = baseY - 56;
  const chestY = baseY - 96;
  const headY = baseY - 116;
  ctx.save();
  if (ko) {
    ctx.translate(f.x, f.y - 8);
    ctx.rotate(dir * -1.35);
    ctx.translate(-f.x, -(f.y - 8));
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, STAGE.floorY + 6, 38, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  const stride = f.state === 'walk' ? Math.sin(f.walkCycle * 3) * 12 : 6;
  let footF = { x: f.x + dir * (12 + stride), y: baseY };
  let footB = { x: f.x - dir * (12 + stride * 0.6), y: baseY };
  if (!f.grounded) {
    footF = { x: f.x + dir * 16, y: baseY - 14 };
    footB = { x: f.x - dir * 10, y: baseY - 4 };
  }
  if (f.state === 'kick') {
    footF = { x: f.x + dir * 74, y: baseY - 48 };
  }
  limb(ctx, f.x, hipY, footB.x, footB.y, 11, pal.pants);
  limb(ctx, f.x, hipY, footF.x, footF.y, 11, pal.pants);
  // Coat / torso.
  ctx.fillStyle = pal.coat;
  roundRect(ctx, f.x - 17, chestY - 8, 34, 56, 9);
  ctx.fill();
  ctx.fillStyle = pal.coatDark;
  ctx.fillRect(f.x - 17, hipY - 4, 34, 12);
  ctx.fillStyle = pal.accent;
  ctx.fillRect(f.x - 17, chestY + 16, 34, 5);
  // Arms.
  let handF = { x: f.x + dir * 24, y: chestY + 14 };
  let handB = { x: f.x - dir * 18, y: chestY + 20 };
  if (f.state === 'punch' || f.state === 'airPunch') {
    handF = { x: f.x + dir * 62, y: chestY + 6 };
  } else if (f.state === 'bolt') {
    handF = { x: f.x + dir * 40, y: chestY + 4 };
    handB = { x: f.x + dir * 34, y: chestY + 18 };
  } else if (f.blocking || f.state === 'block') {
    handF = { x: f.x + dir * 20, y: chestY + 2 };
    handB = { x: f.x + dir * 20, y: chestY + 24 };
  } else if (f.state === 'hit') {
    handF = { x: f.x - dir * 26, y: chestY - 6 };
    handB = { x: f.x - dir * 20, y: chestY + 26 };
  }
  limb(ctx, f.x + dir * 8, chestY + 4, handB.x, handB.y, 9, pal.coatDark);
  limb(ctx, f.x + dir * 10, chestY + 2, handF.x, handF.y, 9, pal.coat);
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.arc(handF.x, handF.y, 6, 0, Math.PI * 2);
  ctx.arc(handB.x, handB.y, 6, 0, Math.PI * 2);
  ctx.fill();
  // Head and hair.
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.arc(f.x + dir * 3, headY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.arc(f.x + dir * 1, headY - 5, 13, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  if (f.index === 1) {
    // VEX's tall crest keeps the silhouettes distinct.
    ctx.beginPath();
    ctx.moveTo(f.x - 4, headY - 14);
    ctx.lineTo(f.x + dir * 8, headY - 30);
    ctx.lineTo(f.x + dir * 14, headY - 12);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = pal.accent;
    ctx.fillRect(f.x - 13, headY - 9, 26, 5);
  }
  // Block shield.
  if (f.blocking || f.state === 'block') {
    ctx.strokeStyle = 'rgba(191,233,255,0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(f.x + dir * 26, chestY + 14, 34, dir > 0 ? -1.1 : Math.PI - 1.1, dir > 0 ? 1.1 : Math.PI + 1.1);
    ctx.stroke();
  }
  // Bolt charge glow.
  if (f.state === 'bolt') {
    ctx.fillStyle = pal.bolt;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(handF.x + dir * 8, handF.y, 9 + Math.sin(f.stateTick * 1.4) * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawProjectiles(ctx, world) {
  for (const p of world.projectiles) {
    const pal = FIGHTERS[p.owner].palette;
    const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius + 8);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, pal.bolt);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.bolt;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - Math.sign(p.vx) * 34, p.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
}

function drawSparks(ctx, world) {
  for (const s of world.sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world) {
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const fl of world.floaters) {
    ctx.globalAlpha = Math.min(1, fl.life / 20);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawHealthBar(ctx, f, x, y, w, flip) {
  const hpFrac = Math.max(0, f.hp / MAX_HEALTH);
  const ghostFrac = Math.max(0, f.ghostHp / MAX_HEALTH);
  ctx.fillStyle = '#0b0e1a';
  roundRect(ctx, x - 3, y - 3, w + 6, 28, 6);
  ctx.fill();
  ctx.fillStyle = '#3a1020';
  ctx.fillRect(x, y, w, 22);
  const ghostW = w * ghostFrac;
  const hpW = w * hpFrac;
  ctx.fillStyle = '#ff9d5c';
  if (flip) ctx.fillRect(x + w - ghostW, y, ghostW, 22);
  else ctx.fillRect(x, y, ghostW, 22);
  ctx.fillStyle = hpFrac > 0.3 ? '#41e07a' : '#ff5252';
  if (flip) ctx.fillRect(x + w - hpW, y, hpW, 22);
  else ctx.fillRect(x, y, hpW, 22);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const sx = x + (w / 5) * i;
    ctx.beginPath();
    ctx.moveTo(sx, y);
    ctx.lineTo(sx, y + 22);
    ctx.stroke();
  }
}

function drawMeter(ctx, f, x, y, w, flip) {
  const frac = Math.max(0, f.meter / MAX_METER);
  ctx.fillStyle = '#0b0e1a';
  ctx.fillRect(x - 2, y - 2, w + 4, 14);
  ctx.fillStyle = '#26304d';
  ctx.fillRect(x, y, w, 10);
  ctx.fillStyle = f.meter >= 50 ? '#ffe66d' : '#5f7dff';
  if (flip) ctx.fillRect(x + w - w * frac, y, w * frac, 10);
  else ctx.fillRect(x, y, w * frac, 10);
}

function drawPips(ctx, wins, x, y, flip) {
  for (let i = 0; i < 2; i++) {
    const cx = flip ? x - i * 26 : x + i * 26;
    ctx.beginPath();
    ctx.arc(cx, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = wins > i ? '#ffe66d' : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.stroke();
  }
}

function drawHud(ctx, world) {
  const [a, b] = world.fighters;
  drawHealthBar(ctx, a, 36, 28, 500, false);
  drawHealthBar(ctx, b, STAGE.width - 536, 28, 500, true);
  drawMeter(ctx, a, 36, 60, 300, false);
  drawMeter(ctx, b, STAGE.width - 336, 60, 300, true);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText('KAI', 40, 102);
  ctx.textAlign = 'right';
  ctx.fillText('VEX', STAGE.width - 40, 102);
  ctx.textAlign = 'left';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('the Rooftop Regular', 40, 122);
  ctx.textAlign = 'right';
  ctx.fillText('the Neon Drifter', STAGE.width - 40, 122);
  ctx.textAlign = 'left';
  drawPips(ctx, world.wins[0], 48, 140, false);
  drawPips(ctx, world.wins[1], STAGE.width - 48, 140, true);
  // Timer.
  const secs = Math.max(0, Math.ceil(world.timer));
  ctx.fillStyle = '#0b0e1a';
  roundRect(ctx, STAGE.width / 2 - 44, 18, 88, 56, 10);
  ctx.fill();
  ctx.strokeStyle = secs <= 10 ? '#ff5252' : '#5ff2e0';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillStyle = secs <= 10 ? '#ff8a8a' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(String(secs), STAGE.width / 2, 60);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(`ROUND ${world.round}`, STAGE.width / 2, 94);
  ctx.textAlign = 'left';
}

function drawRanges(ctx, world) {
  for (const f of world.fighters) {
    const body = bodyBox(f);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    ctx.strokeRect(body.x, body.y, body.w, body.h);
    const half = PHYSICS.bodyWidth / 2;
    const front = f.facing > 0 ? f.x + half : f.x - half;
    const marks = [
      ['punch', '#5ff2e0'],
      ['kick', '#ffe66d'],
      ['airPunch', '#7df9ff'],
    ];
    ctx.font = '12px system-ui, sans-serif';
    marks.forEach(([key, color], i) => {
      const reach = MOVES[key].range;
      const y = f.y - 30 - i * 16;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(front, y);
      ctx.lineTo(front + f.facing * reach, y);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillText(`${MOVES[key].label} ${reach}px`, Math.min(front, front + f.facing * reach), y - 3);
    });
    const hit = moveHitbox(f);
    if (hit) {
      ctx.fillStyle = 'rgba(255,82,82,0.35)';
      ctx.fillRect(hit.x, hit.y, hit.w, hit.h);
      ctx.strokeStyle = '#ff5252';
      ctx.strokeRect(hit.x, hit.y, hit.w, hit.h);
    }
  }
}

function centerText(ctx, text, y, size, color) {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, STAGE.width / 2, y);
  ctx.textAlign = 'left';
}

export function drawGame(ctx, world, view) {
  const opts = view || {};
  ctx.save();
  if (world.shake > 0) {
    const s = world.shake;
    ctx.translate(Math.sin(world.tick * 12.3) * s, Math.cos(world.tick * 9.7) * s * 0.6);
  }
  drawSky(ctx, world.tick);
  drawSkyline(ctx);
  drawRoof(ctx);
  for (const f of world.fighters) drawFighter(ctx, f);
  drawProjectiles(ctx, world);
  drawSparks(ctx, world);
  drawFloaters(ctx, world);
  if (opts.showRanges) drawRanges(ctx, world);
  ctx.restore();
  drawHud(ctx, world);

  if (opts.screen === 'title') {
    ctx.fillStyle = 'rgba(6,8,18,0.55)';
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    centerText(ctx, 'NEON CLASH', 210, 84, '#5ff2e0');
    centerText(ctx, 'ROOFTOP RUMBLE', 268, 44, '#ff7df0');
    centerText(ctx, 'KAI vs VEX — best of 3 rounds, 99 seconds each', 312, 22, '#ffffff');
    // Menu buttons (also clickable; main.js hit-tests the same boxes).
    const buttons = [
      ['1  VERSUS CPU', 392],
      ['2  TWO PLAYERS', 452],
    ];
    for (const [label, y] of buttons) {
      ctx.fillStyle = 'rgba(11,14,26,0.85)';
      roundRect(ctx, STAGE.width / 2 - 190, y - 30, 380, 48, 10);
      ctx.fill();
      ctx.strokeStyle = '#5ff2e0';
      ctx.lineWidth = 2;
      ctx.stroke();
      centerText(ctx, label, y + 4, 24, '#ffffff');
    }
    centerText(ctx, 'P1: A/D move · W jump · S block · F punch · G kick · H bolt', 560, 18, 'rgba(255,255,255,0.85)');
    centerText(ctx, 'P2: arrows move · , punch · . kick · / bolt — T ranges · M mute', 588, 18, 'rgba(255,255,255,0.85)');
    return;
  }

  if (world.phase === 'intro' && opts.screen !== 'title') {
    centerText(ctx, `ROUND ${world.round}`, 320, 64, '#ffe66d');
    if (world.phaseTick > 45) centerText(ctx, 'FIGHT!', 380, 40, '#5ff2e0');
  }
  if (world.phase === 'roundEnd') {
    const w = world.lastRoundWinner;
    const text = w < 0 ? 'DRAW' : `${world.fighters[w].name} TAKES THE ROUND`;
    centerText(ctx, text, 330, 52, '#ffe66d');
  }
  if (world.phase === 'matchEnd') {
    const w = world.winner;
    ctx.fillStyle = 'rgba(6,8,18,0.45)';
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    centerText(ctx, w >= 0 ? `${world.fighters[w].name} WINS` : 'DRAW', 300, 76, '#ffe66d');
    centerText(ctx, `${world.wins[0]} — ${world.wins[1]}`, 356, 36, '#ffffff');
    centerText(ctx, 'Press R or Enter for a rematch', 412, 22, 'rgba(255,255,255,0.9)');
  }
  if (opts.paused) {
    ctx.fillStyle = 'rgba(6,8,18,0.55)';
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    centerText(ctx, 'PAUSED', 340, 56, '#ffffff');
    centerText(ctx, 'P or Escape to resume · R rematch · M mute', 386, 20, 'rgba(255,255,255,0.85)');
  }
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  const hints = [];
  if (opts.showRanges) hints.push('RANGES ON (T)');
  if (opts.muted) hints.push('MUTED (M)');
  if (hints.length) ctx.fillText(hints.join('   '), 36, STAGE.height - 16);
}
