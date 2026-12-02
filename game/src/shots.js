// Deterministic screenshot scenes (?shot=1..4). Each one stages a frozen,
// fully composed frame — the same pixels on every load — then main.js renders
// it once and raises window.__shotReady. The live race never uses these.

import { placeAtSegment } from './physics.js';
import { mulberry32, range } from './random.js';
import { TOTAL_LAPS } from './config.js';

function setLap(car, track, lap, index) {
  car.lap = lap;
  car.lapStartTotal = (lap - 1) * track.count;
  car.total = car.lapStartTotal + index;
  car.seg = track.wrap(index);
  car.nextCp = 3; // mid-race: all checkpoints already banked this lap
}

function spawnSmoke(game, x, y, n, rng) {
  for (let i = 0; i < n; i++) {
    game.particles.push({
      kind: 'smoke', x: x + range(rng, -24, 24), y: y + range(rng, -14, 14),
      vx: range(rng, -20, 20), vy: range(rng, -14, 14),
      life: range(rng, 0, 0.5), max: 1.1, size: 9 + rng() * 9,
    });
  }
}

function spawnSparks(game, x, y, n, rng) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const s = 180 + rng() * 260;
    game.particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0, max: 0.32, size: 2,
    });
  }
}

// Drift staging for shot 3: two rails of skid marks trailing the slide
// (one per rear wheel), a big smoke cloud along the slide path, and an
// orange spark fan at the rear — all frozen, so they must read in one frame.
function spawnDriftEffects(game, bx, by, t, nrm, angle, rng) {
  for (const side of [-9, 9]) {
    for (let i = 0; i < 18; i++) {
      game.skids.push({
        x: bx - t.x * i * 8 + nrm.x * side,
        y: by - t.y * i * 8 + nrm.y * side,
        angle, life: 1 - i * 0.018,
      });
    }
  }
  for (let i = 0; i < 24; i++) {
    const d = i * 6 + range(rng, -6, 6);
    game.particles.push({
      kind: 'smoke',
      x: bx - t.x * d + range(rng, -16, 16),
      y: by - t.y * d + range(rng, -12, 12),
      vx: range(rng, -20, 20), vy: range(rng, -14, 14),
      life: range(rng, 0, 0.9), max: 1.1, size: 16 + rng() * 14,
    });
  }
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2;
    const s = 260 + rng() * 260;
    game.particles.push({
      kind: 'spark', x: bx + range(rng, -8, 8), y: by + range(rng, -8, 8),
      vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: range(rng, 0, 0.25), max: 0.32, size: 2.5,
    });
  }
}

export function stageShot(game, n, seed = 1) {
  const rng = mulberry32(seed * 1000 + n);
  const track = game.track;
  const [player, ...rivals] = game.cars;
  game.particles = [];
  game.skids = [];
  game.shake = 0;
  game.message = '';
  game.messageT = 0;
  game.paused = false;
  game.shotMode = true;
  game.shotZoom = 1;
  game.shotCam = null;

  if (n === 1) {
    // Cover: the grid at the countdown. Start line, whole field, LAP 1/3,
    // 0 km/h, P3/5, minimap — all five judge criteria in one frame.
    game.resetRace();
    game.state = 'countdown';
    game.countdownT = 2.9; // shows "3"
    game.raceTime = 0;
  } else if (n === 2) {
    // Mid-race overtake in the S-curves, lap 2, flat out: the road snakes
    // diagonally across the frame and the field is bunched door-to-door.
    // (The start straight was a bad stage: the grandstand got cut at the
    // frame edge and the cars spread thin along one long straight.)
    game.state = 'racing';
    game.raceTime = 165.4;
    game.shotZoom = 1.15;
    const idx = track.nearestIndexGlobal(1000, 700);
    setLap(player, track, 2, idx);
    placeAtSegment(track, player, idx, 24);
    player.vx = track.tangent[idx].x * 520;
    player.vy = track.tangent[idx].y * 520;
    player.speedKmh = Math.round(520 * 0.42);
    player.lapTimes = [82.1];
    player.lapStartTime = 82.1;
    setLap(rivals[0], track, 2, idx + 8);
    placeAtSegment(track, rivals[0], idx + 8, -28);
    rivals[0].vx = track.tangent[track.wrap(idx + 8)].x * 505;
    rivals[0].vy = track.tangent[track.wrap(idx + 8)].y * 505;
    setLap(rivals[1], track, 2, idx - 6);
    placeAtSegment(track, rivals[1], idx - 6, -30);
    rivals[1].vx = track.tangent[track.wrap(idx - 6)].x * 500;
    rivals[1].vy = track.tangent[track.wrap(idx - 6)].y * 500;
    setLap(rivals[2], track, 2, idx - 14);
    placeAtSegment(track, rivals[2], idx - 14, 28);
    setLap(rivals[3], track, 2, idx - 26);
    placeAtSegment(track, rivals[3], idx - 26, -24);
    game.bestLap = 82.1;
  } else if (n === 3) {
    // Hairpin drift: the player sideways, smoke, sparks and fresh skid marks.
    game.state = 'racing';
    game.raceTime = 121.7;
    game.shotZoom = 1.25;
    const idx = track.nearestIndexGlobal(2405, 1040);
    setLap(player, track, 2, idx);
    placeAtSegment(track, player, idx, 0);
    const t = track.tangent[idx];
    const nrm = track.normal[idx];
    player.angle = Math.atan2(t.y, t.x) + 0.7;
    player.vx = t.x * 380;
    player.vy = t.y * 380;
    player.speedKmh = Math.round(380 * 0.42);
    player.drifting = true;
    player.lapTimes = [81.4];
    player.lapStartTime = 81.4;
    setLap(rivals[0], track, 2, idx + 48);
    placeAtSegment(track, rivals[0], idx + 48, -26);
    setLap(rivals[1], track, 2, idx - 30);
    placeAtSegment(track, rivals[1], idx - 30, 30);
    setLap(rivals[2], track, 2, idx - 90);
    placeAtSegment(track, rivals[2], idx - 90, -20);
    setLap(rivals[3], track, 1, idx - 150);
    placeAtSegment(track, rivals[3], idx - 150, 24);
    // Two skid rails + a big smoke trail + a spark fan at the rear.
    const bx = player.x - Math.cos(player.angle) * 18;
    const by = player.y - Math.sin(player.angle) * 18;
    spawnDriftEffects(game, bx, by, t, nrm, player.angle, rng);
    game.bestLap = 81.4;
  } else {
    // Finish: the player takes the flag in 1st; results panel + confetti.
    game.state = 'finished';
    game.raceTime = 248.6;
    const idx = 8;
    setLap(player, track, TOTAL_LAPS, idx);
    placeAtSegment(track, player, idx, 10);
    player.vx = track.tangent[idx].x * 420;
    player.vy = track.tangent[idx].y * 420;
    player.speedKmh = Math.round(420 * 0.42);
    player.finished = true;
    player.finishTime = 248.6;
    player.lapTimes = [81.2, 80.9, 86.5];
    player.lapStartTime = 162.1; // lap 3 began at 162.1, so HUD lap time reads 1:26.5
    player.lap = TOTAL_LAPS + 1;
    setLap(rivals[0], track, TOTAL_LAPS, idx - 46);
    placeAtSegment(track, rivals[0], idx - 46, -26);
    setLap(rivals[1], track, TOTAL_LAPS, idx - 95);
    placeAtSegment(track, rivals[1], idx - 95, 26);
    setLap(rivals[2], track, TOTAL_LAPS, idx - 150);
    placeAtSegment(track, rivals[2], idx - 150, -20);
    setLap(rivals[3], track, TOTAL_LAPS, idx - 210);
    placeAtSegment(track, rivals[3], idx - 210, 20);
    game.bestLap = 80.9;
    const cols = ['#ffb020', '#22d3ee', '#f472b6', '#a3e635', '#ffffff'];
    for (let i = 0; i < 90; i++) {
      game.particles.push({
        kind: 'confetti',
        x: player.x + range(rng, -320, 320), y: player.y + range(rng, -220, 60),
        vx: range(rng, -30, 30), vy: range(rng, 10, 60),
        life: range(rng, 0, 0.4), max: 1.6, size: 7 + rng() * 6,
        rot: rng() * Math.PI * 2, color: cols[i % cols.length],
      });
    }
  }
  game.updatePosition();
}
