// DUSKLINE GP — game loop, race states and the wiring between the modules.
// States: title -> countdown -> racing -> finished. ?shot=1..4 freezes a
// staged frame instead, for screenshots.

import { Track } from './track.js';
import { buildStaticLayer, render } from './render.js';
import { makeCar, advanceTrack, updatePlayer, updateAI, resolveCollisions } from './physics.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';
import { CARS, TOTAL_LAPS, VIEW_W, VIEW_H } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

function fitCanvas() {
  const s = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * s)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * s)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const game = {
  track: new Track(),
  cars: [],
  player: null,
  position: 3,
  state: 'title',
  paused: false,
  raceTime: 0,
  countdownT: 0,
  time: 0,
  bestLap: null,
  message: '',
  messageT: 0,
  particles: [],
  skids: [],
  shake: 0,
  camX: 0,
  camY: 0,
  shotMode: false,
  shotZoom: 1,
  shotCam: null,
  staticLayer: null,
  input: new Input(canvas),
  sound: new SoundBank(),
  _smokeAcc: 0,
  _lastCount: 4,
};
game.staticLayer = buildStaticLayer(game.track);

// Grid slots: the player (#7) starts P3, rivals fill the other slots.
const SLOTS = [2, 0, 1, 3, 4];

game.resetRace = function () {
  this.cars = CARS.map((def, i) => makeCar(def, this.track, SLOTS[i]));
  this.player = this.cars[0];
  this.raceTime = 0;
  this.particles = [];
  this.skids = [];
  this.message = '';
  this.messageT = 0;
  this.shake = 0;
  this.updatePosition();
};

game.updatePosition = function () {
  const score = (c) => (c.finished ? 1e9 + (1e6 - c.finishTime) : c.total);
  const mine = score(this.player);
  this.position = 1 + this.cars.filter((c) => c !== this.player && score(c) > mine).length;
};

function startRace() {
  game.resetRace();
  game.state = 'countdown';
  game.countdownT = 3.2;
  game._lastCount = 4;
  game.sound.ensure();
  game.input.clearPresses();
}

function spawnExhaust(game, dt) {
  const p = game.player;
  const fx = Math.cos(p.angle);
  const fy = Math.sin(p.angle);
  const rx = -fy;
  const ry = fx;
  game._smokeAcc += dt;
  const every = p.drifting ? 0.028 : 0.09;
  while (game._smokeAcc > every) {
    game._smokeAcc -= every;
    const side = Math.random() < 0.5 ? -1 : 1;
    const bx = p.x - fx * 17 + rx * side * 8;
    const by = p.y - fy * 17 + ry * side * 8;
    if (p.drifting) {
      game.particles.push({
        kind: 'smoke', x: bx, y: by,
        vx: -p.vx * 0.06 + (Math.random() - 0.5) * 30,
        vy: -p.vy * 0.06 + (Math.random() - 0.5) * 30,
        life: 0, max: 0.9 + Math.random() * 0.4, size: 8 + Math.random() * 8,
      });
      game.skids.push({ x: bx, y: by, angle: p.angle, life: 1 });
      if (Math.random() < 0.3) {
        const a = Math.random() * Math.PI * 2;
        game.particles.push({
          kind: 'spark', x: bx, y: by,
          vx: Math.cos(a) * 260, vy: Math.sin(a) * 260,
          life: 0, max: 0.3, size: 2,
        });
      }
    } else if (p.offTrack) {
      game.particles.push({
        kind: 'dust', x: bx, y: by,
        vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40,
        life: 0, max: 0.7, size: 7 + Math.random() * 6,
      });
    }
  }
}

function updateParticles(game, dt) {
  for (const pt of game.particles) {
    pt.life += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.kind === 'confetti') {
      pt.vy += 50 * dt;
      pt.rot = (pt.rot || 0) + dt * 3;
    }
  }
  game.particles = game.particles.filter((pt) => pt.life < pt.max);
  for (const s of game.skids) s.life -= dt * 0.1;
  game.skids = game.skids.filter((s) => s.life > 0);
  if (game.skids.length > 320) game.skids.splice(0, game.skids.length - 320);
  if (game.particles.length > 420) game.particles.splice(0, game.particles.length - 420);
}

function update(dt) {
  game.time += dt;
  if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 26);
  if (game.messageT > 0) game.messageT -= dt;
  if (game.messageT <= 0) game.message = '';

  if (game.input.take('mute')) game.sound.toggleMute();

  if (game.state === 'title') {
    if (game.input.take('start')) {
      game.sound.ensure();
      startRace();
    }
    return;
  }
  if (game.input.take('pause') && (game.state === 'countdown' || game.state === 'racing')) {
    game.paused = !game.paused;
    game.input.clearPresses();
  }
  if (game.paused) {
    game.sound.setEngine(0, false);
    return;
  }

  if (game.state === 'countdown') {
    game.countdownT -= dt;
    const n = Math.ceil(game.countdownT);
    if (n < game._lastCount && n >= 1) {
      game.sound.countdownBeep(false);
      game._lastCount = n;
    }
    if (game.countdownT <= 0) {
      game.state = 'racing';
      game.sound.countdownBeep(true);
      game.message = 'GO!';
      game.messageT = 1;
    }
    return;
  }

  if (game.state === 'racing') {
    game.raceTime += dt;
    if (game.input.take('restart')) { startRace(); return; }
    const p = game.player;
    updatePlayer(p, game.input, dt);
    for (let i = 1; i < game.cars.length; i++) {
      updateAI(game.cars[i], game.track, p, dt, game.time);
    }
    for (const car of game.cars) {
      const done = advanceTrack(game.track, car, game.raceTime, (c) => {
        if (c === p) game.sound.checkpoint();
      });
      if (done > 0 && car === p) {
        if (done === TOTAL_LAPS) {
          game.message = 'FINAL LAP';
        } else {
          game.message = `LAP ${done + 1}`;
        }
        game.messageT = 1.6;
        game.sound.checkpoint();
      }
    }
    const impact = resolveCollisions(game.cars);
    if (impact > 170) {
      game.shake = Math.min(14, impact * 0.04);
      game.sound.thud();
    }
    // Keep cars inside the world.
    for (const car of game.cars) {
      car.x = Math.max(20, Math.min(2580, car.x));
      car.y = Math.max(20, Math.min(1680, car.y));
    }
    spawnExhaust(game, dt);
    updateParticles(game, dt);
    game.updatePosition();
    // Anti soft-lock: a car beached far off the road for 2.5s is towed back
    // onto the centreline with its lap progress kept.
    if (p.offTrack && p.dist > 220) {
      p.offTimer = (p.offTimer || 0) + dt;
      if (p.offTimer > 2.5) {
        const tp = game.track.points[p.seg];
        const tt = game.track.tangent[p.seg];
        p.x = tp.x; p.y = tp.y;
        p.angle = Math.atan2(tt.y, tt.x);
        p.vx = tt.x * 200; p.vy = tt.y * 200;
        p.offTimer = 0;
        game.message = 'BACK ON TRACK';
        game.messageT = 1.2;
        game.shake = 6;
        game.sound.thud();
      }
    } else {
      p.offTimer = 0;
    }
    const speedRatio = Math.hypot(p.vx, p.vy) / 625;
    game.sound.setEngine(speedRatio, true);
    game.sound.setSkid(p.drifting);
    if (p.finished) {
      game.state = 'finished';
      game.sound.setEngine(0, false);
      game.sound.setSkid(false);
      game.sound.fanfare();
      if (game.bestLap === null || Math.min(...p.lapTimes) < game.bestLap) {
        game.bestLap = Math.min(...p.lapTimes);
      }
    }
    return;
  }

  if (game.state === 'finished') {
    if (game.input.take('restart') || game.input.take('start')) { startRace(); return; }
    updateParticles(game, dt);
    // A slow drift of confetti over the results.
    if (Math.random() < 0.25) {
      const cols = ['#ffb020', '#22d3ee', '#f472b6', '#a3e635', '#ffffff'];
      game.particles.push({
        kind: 'confetti',
        x: game.player.x + (Math.random() - 0.5) * 900,
        y: game.player.y - 260 + Math.random() * 60,
        vx: (Math.random() - 0.5) * 30, vy: 20 + Math.random() * 40,
        life: 0, max: 2.2, size: 7 + Math.random() * 6,
        rot: Math.random() * 6, color: cols[Math.floor(Math.random() * cols.length)],
      });
    }
  }
}

game.resetRace();

// Tiny debug handle for automated play-testing (also lets screenshot tooling
// read race state); harmless in normal play.
window.__game = game;

// Deterministic screenshot scenes: ?shot=1..4 (also start/play/end).
const params = new URLSearchParams(location.search);
const shotParam = params.get('shot');
if (shotParam) {
  const alias = { start: 1, play: 2, end: 4 };
  const n = alias[shotParam] || parseInt(shotParam, 10);
  const seed = parseInt(params.get('seed') || '1', 10);
  if (n >= 1 && n <= 4) stageShot(game, n, seed);
}

let last = performance.now();
let readyFlag = false;
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!game.shotMode) update(dt);
  render(ctx, game);
  if (!readyFlag) {
    readyFlag = true;
    window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
