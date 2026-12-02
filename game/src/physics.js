// Car physics: one arcade velocity model shared by the player and the AI.
// A car has a heading and a velocity vector; lateral grip is strong on the
// road and weak while drifting, which is what makes slides feel like slides.

import {
  PLAYER_MAX_SPEED, PLAYER_ACCEL, PLAYER_BRAKE, PLAYER_REVERSE_MAX,
  OFF_TRACK_MAX_SPEED, TURN_RATE, DRIFT_SPEED, CAR_RADIUS,
  AI_LAP_BONUS, AI_RUBBER_BAND, TOTAL_LAPS,
} from './config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function makeCar(def, track, slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2 === 0 ? -1 : 1;
  const back = 62 + row * 58;
  const t = track.tangent[0];
  const n = track.normal[0];
  const p = track.points[0];
  const avgSeg = track.length / track.count;
  return {
    def,
    x: p.x - t.x * back + n.x * col * 30,
    y: p.y - t.y * back + n.y * col * 30,
    angle: Math.atan2(t.y, t.x),
    vx: 0, vy: 0,
    seg: 0,
    total: -back / avgSeg, // progress in centreline steps; lap 1 starts at 0
    dist: 0,
    lap: 1,
    lapStartTotal: 0,
    nextCp: 0,
    lapTimes: [],
    lapStartTime: 0,
    finished: false,
    finishTime: 0,
    offTrack: false,
    drifting: false,
    latOffset: (slot - 2) * 14, // AI cars hold their own line through corners
    wobblePhase: slot * 1.7,
    speedKmh: 0,
  };
}

// Place a car at a centreline index with a lateral offset (shot staging).
export function placeAtSegment(track, car, index, lateral) {
  const p = track.points[track.wrap(index)];
  const n = track.normal[track.wrap(index)];
  const t = track.tangent[track.wrap(index)];
  car.x = p.x + n.x * lateral;
  car.y = p.y + n.y * lateral;
  car.angle = Math.atan2(t.y, t.x);
  car.vx = t.x * 300;
  car.vy = t.y * 300;
  car.seg = track.wrap(index);
  car.total = index;
  car.dist = Math.abs(lateral);
  car.lapStartTotal = 0;
  car.nextCp = 0;
}

// Advance centreline tracking + lap/checkpoint bookkeeping. Returns the lap
// number the car completed this frame, or 0.
export function advanceTrack(track, car, raceTime, onCheckpoint) {
  const found = track.nearestIndex(car.x, car.y, car.seg);
  let d = track.delta(car.seg, found.index);
  d = clamp(d, -8, 8);
  car.seg = track.wrap(car.seg + d);
  car.total += d;
  car.dist = found.dist;
  car.offTrack = track.isOffTrack(found.dist);
  let completedLap = 0;
  if (!car.finished) {
    const intoLap = car.total - car.lapStartTotal;
    if (car.nextCp < 3 && intoLap >= track.checkpoints[car.nextCp]) {
      car.nextCp++;
      if (onCheckpoint) onCheckpoint(car);
    }
    if (car.nextCp === 3 && intoLap >= track.count) {
      car.lapTimes.push(raceTime - car.lapStartTime);
      car.lapStartTime = raceTime;
      car.lap++;
      car.lapStartTotal += track.count;
      car.nextCp = 0;
      completedLap = car.lap - 1;
      if (car.lap > TOTAL_LAPS) {
        car.finished = true;
        car.finishTime = raceTime;
      }
    }
  }
  return completedLap;
}

function integrate(car, steer, throttle, brake, dt, maxSpeed) {
  let fx = Math.cos(car.angle);
  let fy = Math.sin(car.angle);
  let rx = -fy;
  let ry = fx;
  let vF = car.vx * fx + car.vy * fy;
  let vL = car.vx * rx + car.vy * ry;
  const drifting = Math.abs(steer) > 0.65 && Math.abs(vF) > DRIFT_SPEED && throttle > 0;
  car.drifting = drifting;
  if (throttle > 0) vF += PLAYER_ACCEL * dt;
  if (brake > 0) {
    if (vF > 30) vF -= PLAYER_BRAKE * dt;
    else vF -= PLAYER_ACCEL * 0.55 * dt;
  }
  if (throttle <= 0 && brake <= 0) vF -= vF * 0.35 * dt;
  if (vF > maxSpeed) vF = Math.max(maxSpeed, vF - 900 * dt);
  if (vF < -PLAYER_REVERSE_MAX) vF = -PLAYER_REVERSE_MAX;
  const authority = clamp(vF / 200, -1, 1);
  car.angle += steer * TURN_RATE * dt * authority * (0.35 + 0.65 * Math.min(1, Math.abs(vF) / 320));
  const grip = drifting ? 2.4 : 9.5;
  vL *= Math.exp(-grip * dt);
  if (car.offTrack) {
    vF *= Math.exp(-0.9 * dt);
    vL *= Math.exp(-2 * dt);
  }
  if (drifting) vF *= Math.exp(-0.1 * dt);
  fx = Math.cos(car.angle);
  fy = Math.sin(car.angle);
  rx = -fy;
  ry = fx;
  car.vx = fx * vF + rx * vL;
  car.vy = fy * vF + ry * vL;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speedKmh = Math.round(Math.abs(vF) * 0.42);
}

export function updatePlayer(car, input, dt) {
  const maxSpeed = car.offTrack ? OFF_TRACK_MAX_SPEED : PLAYER_MAX_SPEED;
  // Smooth the digital steering so a tap doesn't yank the car off the road.
  car.steerSmooth = (car.steerSmooth ?? 0) + (input.steer - (car.steerSmooth ?? 0)) * Math.min(1, 7 * dt);
  integrate(car, car.steerSmooth, input.up ? 1 : 0, input.down ? 1 : 0, dt, maxSpeed);
}

export function updateAI(car, track, player, dt, time) {
  const lookIndex = track.wrap(car.seg + 18);
  const look = track.points[lookIndex];
  const n = track.normal[lookIndex];
  const tx = look.x + n.x * car.latOffset - car.x;
  const ty = look.y + n.y * car.latOffset - car.y;
  const want = Math.atan2(ty, tx);
  const diff = normAngle(want - car.angle);
  const steer = clamp(diff * 2.4, -1, 1);
  const lapFactor = 1 + AI_LAP_BONUS * (car.lap - 1);
  let target = car.def.aiBase * lapFactor;
  // Rubber-band: a rival far behind the player hurries, one far ahead eases.
  const avgSeg = track.length / track.count;
  const gapPx = (player.total - car.total) * avgSeg;
  if (gapPx > 500) target += AI_RUBBER_BAND;
  else if (gapPx < -600) target -= 55;
  if (Math.abs(diff) > 0.85) target *= 0.62;
  if (car.offTrack) target = Math.min(target, OFF_TRACK_MAX_SPEED);
  // Gentle wobble so rivals never look glued to the line.
  const wob = Math.sin(time * 0.7 + car.wobblePhase) * 0.06;
  const brake = Math.abs(diff) > 1.1 ? 1 : 0;
  integrate(car, steer + wob, 1, brake, dt, Math.min(target, PLAYER_MAX_SPEED));
}

// Circle collisions between cars; returns the hardest impact speed (0 if none).
export function resolveCollisions(cars) {
  let hardest = 0;
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CAR_RADIUS * 2;
      if (d > 0.01 && d < min) {
        const nx = dx / d;
        const ny = dy / d;
        const overlap = (min - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const imp = -rel * 0.55;
          a.vx -= nx * imp; a.vy -= ny * imp;
          b.vx += nx * imp; b.vy += ny * imp;
          hardest = Math.max(hardest, -rel);
        }
      }
    }
  }
  return hardest;
}
