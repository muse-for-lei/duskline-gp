// All drawing: the pre-rendered track layer, cars, particles, skid marks,
// HUD (lap, speed, position, minimap), touch buttons and every screen.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, COLORS, TOTAL_LAPS } from './config.js';
import { mulberry32 } from './random.js';

const TAU = Math.PI * 2;

export function formatTime(t) {
  if (!isFinite(t) || t === null || t === undefined) return '--:--.-';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// Static layer: ground, track, curbs, start line and decorations, painted once
// onto a world-sized offscreen canvas. The race only draws its visible slice.
// ---------------------------------------------------------------------------

export function buildStaticLayer(track) {
  const layer = document.createElement('canvas');
  layer.width = WORLD_W;
  layer.height = WORLD_H;
  const c = layer.getContext('2d');
  const rng = mulberry32(20261203);

  // Dusk meadow.
  const g = c.createLinearGradient(0, 0, 0, WORLD_H);
  g.addColorStop(0, '#152a20');
  g.addColorStop(0.55, '#1a3a26');
  g.addColorStop(1, '#122619');
  c.fillStyle = g;
  c.fillRect(0, 0, WORLD_W, WORLD_H);
  // Grass speckle.
  for (let i = 0; i < 2600; i++) {
    c.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    c.fillRect(rng() * WORLD_W, rng() * WORLD_H, 3, 3);
  }
  // Sand runoff outside the hairpin and one fast corner.
  const sand = (x, y, rx, ry) => {
    c.fillStyle = COLORS.sand;
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 26; i++) {
      c.beginPath();
      c.ellipse(x + (rng() - 0.5) * rx * 1.6, y + (rng() - 0.5) * ry * 1.6, 4 + rng() * 8, 3 + rng() * 5, 0, 0, TAU);
      c.fill();
    }
  };
  sand(2470, 1000, 150, 110);
  sand(560, 560, 120, 80);
  sand(600, 900, 110, 70);
  sand(1500, 1100, 130, 80);

  const pts = track.points;
  const trace = (offset) => {
    c.beginPath();
    for (let i = 0; i <= pts.length; i++) {
      const p = pts[i % pts.length];
      const n = track.normal[i % pts.length];
      const x = p.x + n.x * offset;
      const y = p.y + n.y * offset;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  };

  // Asphalt: dark border, then road, then neon edge lines.
  c.lineJoin = 'round';
  c.lineCap = 'round';
  trace(0);
  c.strokeStyle = COLORS.asphaltEdge;
  c.lineWidth = 152;
  c.stroke();
  trace(0);
  c.strokeStyle = COLORS.asphalt;
  c.lineWidth = 144;
  c.stroke();
  // Centre dashes.
  trace(0);
  c.setLineDash([26, 36]);
  c.strokeStyle = COLORS.lineCenter;
  c.lineWidth = 4;
  c.globalAlpha = 0.8;
  c.stroke();
  c.setLineDash([]);
  c.globalAlpha = 1;
  // Neon edge lines.
  for (const off of [-66, 66]) {
    trace(off);
    c.strokeStyle = COLORS.lineNeon;
    c.lineWidth = 3;
    c.globalAlpha = 0.85;
    c.stroke();
  }
  c.globalAlpha = 1;
  // Red/white curbs around the hairpin (sample indices ~88..128) and one S-bend.
  const curbZone = (a, b) => {
    for (const off of [-72, 72]) {
      c.beginPath();
      for (let i = a; i <= b; i++) {
        const p = pts[i % pts.length];
        const n = track.normal[i % pts.length];
        const x = p.x + n.x * off;
        const y = p.y + n.y * off;
        if (i === a) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.setLineDash([16, 16]);
      c.strokeStyle = COLORS.curbRed;
      c.lineWidth = 10;
      c.stroke();
      c.setLineDash([16, 16]);
      c.lineDashOffset = 16;
      c.strokeStyle = COLORS.curbWhite;
      c.lineWidth = 10;
      c.stroke();
      c.setLineDash([]);
      c.lineDashOffset = 0;
    }
  };
  curbZone(88, 128);
  curbZone(210, 240);

  // Start/finish: checkered band across the road at index 0.
  const p0 = pts[0];
  const t0 = track.tangent[0];
  const n0 = track.normal[0];
  c.save();
  c.translate(p0.x, p0.y);
  c.rotate(Math.atan2(t0.y, t0.x));
  const sq = 12;
  for (let row = -6; row < 6; row++) {
    for (let col = 0; col < 2; col++) {
      c.fillStyle = (row + col) % 2 === 0 ? '#f5f5f5' : '#111111';
      c.fillRect(row * sq, -9 + col * 9, sq, 9);
    }
  }
  c.restore();

  // Grandstand along the start straight (north side).
  c.fillStyle = '#232838';
  rr(c, 700, 1245, 760, 62, 8); c.fill();
  c.fillStyle = '#2e3550';
  rr(c, 700, 1245, 760, 18, 8); c.fill();
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 46; i++) {
      const cols = ['#ffb020', '#22d3ee', '#f472b6', '#a3e635', '#e2e8f0', '#ff6b6b'];
      c.fillStyle = cols[Math.floor(rng() * cols.length)];
      c.beginPath();
      c.arc(712 + i * 16 + (r % 2) * 6, 1272 + r * 13, 3.4, 0, TAU);
      c.fill();
    }
  }
  c.fillStyle = COLORS.amber;
  c.font = 'bold 18px Arial, sans-serif';
  c.textAlign = 'center';
  c.fillText('AMBER COAST GRAND PRIX', 1080, 1261);

  // Billboards with original fake brands.
  const board = (x, y, text, bg, fg) => {
    c.save();
    c.translate(x, y);
    c.fillStyle = '#11141b';
    c.fillRect(-4, 26, 8, 26);
    c.fillStyle = bg;
    rr(c, -92, -16, 184, 44, 6); c.fill();
    c.strokeStyle = '#0b0e16'; c.lineWidth = 3; c.stroke();
    c.fillStyle = fg;
    c.font = 'bold 22px Arial, sans-serif';
    c.textAlign = 'center';
    c.fillText(text, 0, 12);
    c.restore();
  };
  board(1500, 1560, 'EMBER COLA', '#7c2d12', '#ffd166');
  board(250, 700, 'DUSKLINE TYRES', '#134e4a', '#5eead4');
  board(2050, 520, 'NOVA FUEL', '#312e81', '#c7d2fe');
  board(900, 420, 'AMBER COAST GP', '#581c87', '#f0abfc');
  board(850, 1080, 'PISTON COLA', '#7f1d1d', '#fca5a5');
  board(1450, 820, 'DUSKLINE GP', '#1e3a5f', '#93c5fd');

  // Trees, kept clear of the road (220px: none may read as debris on it).
  for (let i = 0; i < 80; i++) {
    const x = 60 + rng() * (WORLD_W - 120);
    const y = 60 + rng() * (WORLD_H - 120);
    const near = track.nearestIndexGlobal(x, y);
    const p = pts[near];
    if (Math.hypot(p.x - x, p.y - y) < 220) continue;
    const r = 13 + rng() * 11;
    c.fillStyle = '#0d2818';
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = '#1d4d2c';
    c.beginPath(); c.arc(x - r * 0.2, y - r * 0.2, r * 0.72, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.10)';
    c.beginPath(); c.arc(x - r * 0.3, y - r * 0.35, r * 0.3, 0, TAU); c.fill();
  }

  // Floodlights with a soft dusk glow.
  const light = (x, y) => {
    c.strokeStyle = '#3a4157';
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 64); c.stroke();
    const glow = c.createRadialGradient(x, y - 70, 4, x, y - 70, 90);
    glow.addColorStop(0, 'rgba(255,214,130,0.55)');
    glow.addColorStop(1, 'rgba(255,214,130,0)');
    c.fillStyle = glow;
    c.beginPath(); c.arc(x, y - 70, 90, 0, TAU); c.fill();
    c.fillStyle = '#ffe9b0';
    c.beginPath(); c.arc(x, y - 70, 7, 0, TAU); c.fill();
  };
  light(600, 1560); light(1500, 1300); light(2350, 820);
  light(900, 780); light(1900, 560); light(420, 1080);
  light(1200, 950); light(1700, 1100);

  // Tyre stacks guarding three corners.
  const tyres = (x, y) => {
    for (const [dx, dy] of [[0, 0], [20, 6], [8, 18]]) {
      c.fillStyle = '#14161f';
      c.beginPath(); c.arc(x + dx, y + dy, 11, 0, TAU); c.fill();
      c.strokeStyle = '#4b5265'; c.lineWidth = 3;
      c.beginPath(); c.arc(x + dx, y + dy, 6, 0, TAU); c.stroke();
    }
  };
  tyres(2200, 1080); tyres(2180, 980); tyres(1050, 900);

  return layer;
}

// ---------------------------------------------------------------------------
// Cars, particles, skid marks.
// ---------------------------------------------------------------------------

function drawCar(c, car, time, isPlayer) {
  c.save();
  c.translate(car.x, car.y);
  // Shadow.
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.beginPath(); c.ellipse(3, 5, 20, 11, car.angle, 0, TAU); c.fill();
  c.rotate(car.angle);
  const def = car.def;
  if (isPlayer) {
    c.strokeStyle = COLORS.amber;
    c.lineWidth = 3;
    c.globalAlpha = 0.9;
    rr(c, -21, -12, 42, 24, 7); c.stroke();
    c.globalAlpha = 1;
  }
  // Body.
  c.fillStyle = def.color;
  rr(c, -19, -10, 38, 20, 6); c.fill();
  c.strokeStyle = def.dark;
  c.lineWidth = 2;
  rr(c, -19, -10, 38, 20, 6); c.stroke();
  // Hood + spoiler.
  c.fillStyle = def.dark;
  rr(c, 8, -8, 9, 16, 3); c.fill();
  c.fillRect(-21, -11, 4, 22);
  // Windshield.
  c.fillStyle = 'rgba(10,16,28,0.85)';
  rr(c, -2, -7, 8, 14, 3); c.fill();
  // Headlight beams (dusk).
  c.fillStyle = 'rgba(255,240,180,0.10)';
  c.beginPath();
  c.moveTo(18, -7); c.lineTo(64, -20); c.lineTo(64, 20); c.lineTo(18, 7);
  c.closePath(); c.fill();
  c.fillStyle = '#fff6c8';
  c.beginPath(); c.arc(19, -6, 2.4, 0, TAU); c.arc(19, 6, 2.4, 0, TAU); c.fill();
  // Number roundel.
  c.fillStyle = '#f8fafc';
  c.beginPath(); c.arc(-8, 0, 6.5, 0, TAU); c.fill();
  c.fillStyle = '#111827';
  c.font = 'bold 9px Arial, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(def.number, -8, 0.5);
  c.restore();
}

function drawParticles(c, particles, camX, camY) {
  for (const p of particles) {
    const a = Math.max(0, 1 - p.life / p.max);
    if (p.kind === 'smoke') {
      c.fillStyle = `rgba(200,200,205,${(a * 0.32).toFixed(3)})`;
      c.beginPath(); c.arc(p.x - camX, p.y - camY, p.size * (1.6 - a * 0.6), 0, TAU); c.fill();
    } else if (p.kind === 'spark') {
      c.strokeStyle = `rgba(255,176,32,${a.toFixed(3)})`;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(p.x - camX, p.y - camY);
      c.lineTo(p.x - camX - p.vx * 0.05, p.y - camY - p.vy * 0.05);
      c.stroke();
    } else if (p.kind === 'dust') {
      c.fillStyle = `rgba(190,160,110,${(a * 0.3).toFixed(3)})`;
      c.beginPath(); c.arc(p.x - camX, p.y - camY, p.size * (1.5 - a * 0.5), 0, TAU); c.fill();
    } else if (p.kind === 'confetti') {
      c.save();
      c.translate(p.x - camX, p.y - camY);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      c.globalAlpha = a;
      c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      c.restore();
    }
  }
}

function drawSkids(c, skids, camX, camY) {
  c.strokeStyle = '#0c0e14';
  c.lineWidth = 6;
  c.lineCap = 'round';
  for (const s of skids) {
    c.globalAlpha = Math.max(0, s.life * 0.4);
    c.beginPath();
    c.moveTo(s.x - camX, s.y - camY);
    c.lineTo(s.x - camX - Math.cos(s.angle) * 12, s.y - camY - Math.sin(s.angle) * 12);
    c.stroke();
  }
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// HUD + screens.
// ---------------------------------------------------------------------------

function panel(c, x, y, w, h) {
  c.fillStyle = 'rgba(8,12,24,0.62)';
  rr(c, x, y, w, h, 10); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.16)';
  c.lineWidth = 1.5;
  rr(c, x, y, w, h, 10); c.stroke();
}

function text(c, s, x, y, size, color, align = 'left', bold = true) {
  c.font = `${bold ? 'bold' : ''} ${size}px Arial, sans-serif`;
  c.textAlign = align;
  c.textBaseline = 'alphabetic';
  c.lineWidth = 4;
  c.strokeStyle = 'rgba(5,8,18,0.85)';
  c.strokeText(s, x, y);
  c.fillStyle = color;
  c.fillText(s, x, y);
}

function drawMinimap(c, game, x, y, w, h) {
  panel(c, x, y, w, h);
  const pts = game.track.points;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pts) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const sc = Math.min((w - 24) / (maxX - minX), (h - 24) / (maxY - minY));
  const ox = x + 12 + ((w - 24) - (maxX - minX) * sc) / 2;
  const oy = y + 12 + ((h - 24) - (maxY - minY) * sc) / 2;
  const mx = (px) => ox + (px - minX) * sc;
  const my = (py) => oy + (py - minY) * sc;
  c.strokeStyle = '#8b93a8';
  c.lineWidth = 3;
  c.beginPath();
  pts.forEach((p, i) => (i === 0 ? c.moveTo(mx(p.x), my(p.y)) : c.lineTo(mx(p.x), my(p.y))));
  c.closePath();
  c.stroke();
  // Start line tick.
  const s = pts[0];
  c.strokeStyle = '#ffffff';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(mx(s.x) - 5, my(s.y)); c.lineTo(mx(s.x) + 5, my(s.y));
  c.stroke();
  for (const car of game.cars) {
    c.fillStyle = car.def.isPlayer ? COLORS.amber : '#ffffff';
    c.beginPath();
    c.arc(mx(car.x), my(car.y), car.def.isPlayer ? 5 : 3.2, 0, TAU);
    c.fill();
  }
  text(c, 'AMBER COAST', x + w / 2, y + h - 6, 11, COLORS.hudDim, 'center', false);
}

function drawTouchButtons(c, game) {
  const btns = [];
  const draw = (id, x, y, w, h, label) => {
    const held = (id === 'gas' && game.input.up) || (id === 'brake' && game.input.down)
      || (id === 'left' && game.input.left) || (id === 'right' && game.input.right);
    c.fillStyle = held ? 'rgba(255,176,32,0.5)' : 'rgba(8,12,24,0.4)';
    rr(c, x, y, w, h, 12); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.35)';
    c.lineWidth = 1.5;
    rr(c, x, y, w, h, 12); c.stroke();
    text(c, label, x + w / 2, y + h / 2 + 8, 26, '#ffffff', 'center');
    btns.push({ id, x, y, w, h });
  };
  draw('left', 24, VIEW_H - 104, 84, 80, '◀');
  draw('right', 120, VIEW_H - 104, 84, 80, '▶');
  draw('brake', VIEW_W - 316, VIEW_H - 104, 84, 80, '▼');
  draw('gas', VIEW_W - 220, VIEW_H - 104, 84, 80, '▲');
  game.input.buttons = btns;
}

function drawHUD(c, game) {
  const p = game.player;
  const lapShown = Math.min(p.lap, TOTAL_LAPS);
  panel(c, 20, 18, 210, 74);
  text(c, `LAP ${lapShown}/${TOTAL_LAPS}`, 36, 52, 30, '#ffffff');
  text(c, `LAP TIME ${formatTime(game.raceTime - p.lapStartTime)}`, 36, 76, 14, COLORS.hudDim, 'left', false);
  panel(c, VIEW_W - 230, 18, 210, 74);
  text(c, `${p.speedKmh}`, VIEW_W - 96, 58, 40, '#ffffff', 'right');
  text(c, 'km/h', VIEW_W - 40, 58, 16, COLORS.hudDim, 'right', false);
  text(c, `P${game.position}/${game.cars.length}`, VIEW_W - 96, 80, 18, COLORS.amber, 'right');
  panel(c, 20, 104, 250, 30);
  text(c, `TIME ${formatTime(game.raceTime)}`, 36, 125, 15, '#ffffff', 'left', false);
  if (game.bestLap) text(c, `BEST ${formatTime(game.bestLap)}`, 256, 125, 15, COLORS.hudDim, 'right', false);
  drawMinimap(c, game, VIEW_W - 230, 104, 210, 134);
  if (p.offTrack && game.state === 'racing') {
    text(c, 'OFF TRACK!', VIEW_W / 2, 150, 26, '#ff6b6b', 'center');
  }
  if (game.message) {
    const a = Math.max(0, Math.min(1, game.messageT / 0.4));
    c.globalAlpha = a;
    text(c, game.message, VIEW_W / 2, 220, 44, COLORS.amber, 'center');
    c.globalAlpha = 1;
  }
  drawTouchButtons(c, game);
}

function drawCountdown(c, game) {
  const t = game.countdownT;
  const label = t > 2.2 ? '3' : t > 1.2 ? '2' : t > 0.2 ? '1' : 'GO!';
  const pop = 1 + 0.25 * Math.max(0, (t % 1) - 0.7);
  c.save();
  c.translate(VIEW_W / 2, VIEW_H / 2 - 40);
  c.scale(pop, pop);
  text(c, label, 0, 0, 120, label === 'GO!' ? '#a3e635' : '#ffffff', 'center');
  c.restore();
  text(c, 'AMBER COAST CIRCUIT', VIEW_W / 2, VIEW_H / 2 + 70, 26, COLORS.hudDim, 'center', false);
}

function drawTitle(c, game) {
  c.fillStyle = 'rgba(8,10,24,0.55)';
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  text(c, 'DUSKLINE GP', VIEW_W / 2, 210, 88, COLORS.amber, 'center');
  text(c, 'AMBER COAST CIRCUIT  •  3 LAPS  •  5 CARS', VIEW_W / 2, 258, 24, '#ffffff', 'center');
  text(c, '↑ / W  accelerate      ↓ / S  brake      ← → / A D  steer', VIEW_W / 2, 340, 20, COLORS.hudDim, 'center', false);
  text(c, 'Brake early for the hairpin. Drift the S-curves. Beat VEX, NOVA, ORBIT and SABLE.', VIEW_W / 2, 378, 20, COLORS.hudDim, 'center', false);
  const blink = Math.floor(game.time * 1.6) % 2 === 0;
  if (blink) text(c, 'PRESS ENTER OR CLICK TO RACE', VIEW_W / 2, 460, 30, '#ffffff', 'center');
  if (game.bestLap) text(c, `BEST LAP  ${formatTime(game.bestLap)}`, VIEW_W / 2, 510, 20, COLORS.amber, 'center', false);
  text(c, 'P pause    M mute    —  a game by Muse, for Lei', VIEW_W / 2, 660, 15, COLORS.hudDim, 'center', false);
  game.input.buttons = [{ id: 'start', x: 0, y: 0, w: VIEW_W, h: VIEW_H }];
}

function drawResults(c, game) {
  const p = game.player;
  const pos = game.position;
  const suffix = pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th';
  // Opaque panel: the results must not let the track text bleed through.
  c.fillStyle = '#0b1120';
  rr(c, VIEW_W / 2 - 280, 130, 560, 440, 10); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.28)';
  c.lineWidth = 1.5;
  rr(c, VIEW_W / 2 - 280, 130, 560, 440, 10); c.stroke();
  text(c, 'FINISH!', VIEW_W / 2, 200, 54, COLORS.amber, 'center');
  text(c, `${pos}${suffix}  PLACE`, VIEW_W / 2, 252, 34, '#ffffff', 'center');
  text(c, `TOTAL TIME   ${formatTime(p.finishTime)}`, VIEW_W / 2, 312, 22, '#ffffff', 'center', false);
  text(c, `BEST LAP   ${formatTime(game.bestLap)}`, VIEW_W / 2, 348, 22, '#ffffff', 'center', false);
  p.lapTimes.forEach((t, i) => {
    text(c, `LAP ${i + 1}      ${formatTime(t)}`, VIEW_W / 2, 392 + i * 30, 20, COLORS.hudDim, 'center', false);
  });
  const blink = Math.floor(game.time * 1.6) % 2 === 0;
  if (blink) text(c, 'PRESS R OR CLICK TO RACE AGAIN', VIEW_W / 2, 530, 24, '#ffffff', 'center');
  game.input.buttons = [{ id: 'again', x: VIEW_W / 2 - 280, y: 130, w: 560, h: 440 }];
}

function drawPause(c) {
  c.fillStyle = 'rgba(8,10,24,0.55)';
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  text(c, 'PAUSED', VIEW_W / 2, VIEW_H / 2, 54, '#ffffff', 'center');
  text(c, 'P  to resume', VIEW_W / 2, VIEW_H / 2 + 48, 22, COLORS.hudDim, 'center', false);
}

// ---------------------------------------------------------------------------
// Frame render.
// ---------------------------------------------------------------------------

export function render(c, game) {
  const p = game.player;
  // Camera follows the player with a little lookahead; shake decays in main.
  // Staged shots may zoom in (game.shotZoom) and/or pin the camera
  // (game.shotCam); live play always runs at zoom 1, unchanged.
  const zoom = game.shotZoom || 1;
  const vw = VIEW_W / zoom;
  const vh = VIEW_H / zoom;
  let camX, camY;
  if (game.shotCam) {
    camX = Math.max(0, Math.min(WORLD_W - vw, game.shotCam.x));
    camY = Math.max(0, Math.min(WORLD_H - vh, game.shotCam.y));
  } else {
    camX = p.x + p.vx * 0.22 - vw / 2;
    camY = p.y + p.vy * 0.22 - vh / 2;
    camX = Math.max(0, Math.min(WORLD_W - vw, camX));
    camY = Math.max(0, Math.min(WORLD_H - vh, camY));
  }
  if (game.shake > 0.5) {
    camX += (Math.random() - 0.5) * game.shake;
    camY += (Math.random() - 0.5) * game.shake;
  }
  game.camX = camX;
  game.camY = camY;

  // Dusk sky behind the world edges.
  const sky = c.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#1b1440');
  sky.addColorStop(0.6, '#3b1d52');
  sky.addColorStop(1, '#7c2d3e');
  c.fillStyle = sky;
  c.fillRect(0, 0, VIEW_W, VIEW_H);
  c.drawImage(game.staticLayer, camX, camY, vw, vh, 0, 0, VIEW_W, VIEW_H);

  // World-space drawing happens in screen space with the camera offset.
  const wctx = c;
  wctx.save();
  wctx.scale(zoom, zoom);
  wctx.translate(-camX, -camY);
  drawSkids(wctx, game.skids, 0, 0);
  drawParticles(wctx, game.particles, 0, 0);
  for (const car of game.cars) drawCar(wctx, car, game.time, car.def.isPlayer);
  wctx.restore();

  // Speed lines at the screen edges when the player is flat out.
  // In a staged shot they must be deterministic: derive them from the line
  // index instead of Math.random so the same frame renders every time.
  if (game.state === 'racing' && p.speedKmh > 200) {
    const n = Math.floor((p.speedKmh - 200) / 22);
    const det = (k) => ((k * 2654435761) % 1000) / 1000;
    c.strokeStyle = 'rgba(255,255,255,0.28)';
    c.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const y = game.shotMode ? det(i * 3 + 1) * VIEW_H : Math.random() * VIEW_H;
      const len = 30 + (game.shotMode ? det(i * 3 + 2) : Math.random()) * 60;
      const side = game.shotMode ? det(i * 3 + 3) : Math.random();
      const x = side < 0.5 ? (game.shotMode ? det(i * 7 + 4) : Math.random()) * 90
        : VIEW_W - (game.shotMode ? det(i * 7 + 5) : Math.random()) * 90;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (x < VIEW_W / 2 ? -len : len), y);
      c.stroke();
    }
  }

  // On the finish screen the dim goes under the HUD so the readouts stay
  // bright; the results panel itself is opaque (see drawResults).
  if (game.state === 'finished') {
    c.fillStyle = 'rgba(8,10,24,0.55)';
    c.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  drawHUD(c, game);
  if (game.state === 'title') drawTitle(c, game);
  if (game.state === 'countdown') drawCountdown(c, game);
  if (game.state === 'finished') drawResults(c, game);
  if (game.paused) drawPause(c);
}
