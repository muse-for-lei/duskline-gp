// Track geometry: the closed centreline of the Amber Coast Circuit, sampled
// from the control points with Catmull-Rom, plus every query the race needs:
// nearest centreline point, lap progress, checkpoints, off-track tests.

import { CONTROL_POINTS, SAMPLES_PER_SEGMENT, ROAD_HALF_WIDTH, OFF_TRACK_LIMIT } from './config.js';

function catmullRom(points, samples) {
  const n = points.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < samples; j++) {
      const t = j / samples;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  return out;
}

export class Track {
  constructor() {
    this.points = catmullRom(CONTROL_POINTS, SAMPLES_PER_SEGMENT);
    this.count = this.points.length;
    // Tangents, normals and cumulative length along the loop.
    this.tangent = [];
    this.normal = [];
    this.cum = [0];
    for (let i = 0; i < this.count; i++) {
      const a = this.points[(i - 1 + this.count) % this.count];
      const b = this.points[(i + 1) % this.count];
      let tx = b.x - a.x;
      let ty = b.y - a.y;
      const len = Math.hypot(tx, ty) || 1;
      tx /= len; ty /= len;
      this.tangent.push({ x: tx, y: ty });
      this.normal.push({ x: -ty, y: tx });
      if (i > 0) this.cum.push(this.cum[i - 1] + Math.hypot(this.points[i].x - this.points[i - 1].x, this.points[i].y - this.points[i - 1].y));
    }
    this.length = this.cum[this.count - 1] + Math.hypot(this.points[0].x - this.points[this.count - 1].x, this.points[0].y - this.points[this.count - 1].y);
    // Checkpoints at the quarter marks of a lap; a lap only counts after all
    // three are crossed in order, so cutting the infield earns nothing.
    this.checkpoints = [0.25, 0.5, 0.75].map((f) => Math.floor(f * this.count));
    this.startIndex = 0;
  }

  wrap(i) {
    return ((i % this.count) + this.count) % this.count;
  }

  // Nearest centreline index to (x, y), searched in a window around a hint.
  // The window is small on purpose: a car can never teleport its progress.
  nearestIndex(x, y, hint, window = 26) {
    let best = hint;
    let bestD = Infinity;
    for (let k = -window; k <= window; k++) {
      const i = this.wrap(hint + k);
      const p = this.points[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  // Index nearest to a world point, full scan (used once, for shot staging).
  nearestIndexGlobal(x, y) {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.count; i++) {
      const p = this.points[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  // Signed step from a to b along the loop, in [-count/2, count/2].
  delta(a, b) {
    let d = b - a;
    if (d > this.count / 2) d -= this.count;
    if (d < -this.count / 2) d += this.count;
    return d;
  }

  isOffTrack(dist) {
    return dist > OFF_TRACK_LIMIT;
  }

  roadHalfWidth() {
    return ROAD_HALF_WIDTH;
  }
}
