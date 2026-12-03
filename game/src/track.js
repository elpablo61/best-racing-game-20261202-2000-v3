// Copper Canyon Grand Prix — track.js
// One job: turn a track's control points into a drivable loop and answer
// "where am I on the track" (progress, lateral offset, curvature ahead).

'use strict';

// Catmull-Rom sample of a closed loop of control points.
function sampleLoop(points, samplesPerSegment) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < samplesPerSegment; j++) {
      const t = j / samplesPerSegment;
      const t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  return out;
}

// Build the runtime form of a track definition: dense centreline, cumulative
// distances, per-sample headings, and the start line (sample 0).
function buildTrack(def) {
  const centre = sampleLoop(def.points, 14);
  const n = centre.length;
  const cum = new Array(n + 1);
  cum[0] = 0;
  for (let i = 0; i < n; i++) {
    const a = centre[i], b = centre[(i + 1) % n];
    cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const total = cum[n];
  const heading = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = centre[(i - 1 + n) % n], b = centre[(i + 1) % n];
    heading[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  // Checkpoints at 25/50/75% stop shortcut lap counting.
  const checkpoints = [0.25, 0.5, 0.75].map((f) => Math.floor(f * n));
  return {
    def, centre, cum, heading, total, n, checkpoints,
    startX: centre[0][0], startY: centre[0][1], startAngle: heading[0],
    halfWidth: def.width / 2,
  };
}

// Nearest centreline sample to (x, y), searched around a hint index so it
// stays cheap and never jumps across the loop. Returns {index, dist, lateral}.
function nearestOnTrack(track, x, y, hint) {
  const n = track.n;
  let best = hint | 0, bestD = Infinity;
  const span = 48;
  for (let k = -span; k <= span; k++) {
    const i = (((hint + k) % n) + n) % n;
    const dx = track.centre[i][0] - x, dy = track.centre[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the hint was stale (teleport / first frame), fall back to a full scan.
  if (bestD > 120 * 120) {
    for (let i = 0; i < n; i++) {
      const dx = track.centre[i][0] - x, dy = track.centre[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const h = track.heading[best];
  const nx = -Math.sin(h), ny = Math.cos(h); // left normal
  const lateral = (x - track.centre[best][0]) * nx + (y - track.centre[best][1]) * ny;
  return { index: best, dist: Math.sqrt(bestD), lateral };
}

// Distance along the loop for a sample index (0..total).
function distanceAt(track, index) { return track.cum[index % track.n]; }

// Point on the centreline `ahead` px past a sample, plus its heading.
function pointAhead(track, index, ahead) {
  const target = (distanceAt(track, index) + ahead) % track.total;
  let lo = 0, hi = track.n;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.cum[mid] < target) lo = mid + 1; else hi = mid;
  }
  const i = Math.max(0, lo - 1);
  const segLen = track.cum[i + 1] - track.cum[i] || 1;
  const t = clamp((target - track.cum[i]) / segLen, 0, 1);
  const a = track.centre[i], b = track.centre[(i + 1) % track.n];
  return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), heading: track.heading[i] };
}

// How sharply the road turns `ahead` px past a sample (0 = straight).
// Used by AI braking and by the brake-zone hint on the HUD.
function curvatureAhead(track, index, ahead) {
  const h0 = track.heading[index % track.n];
  const p = pointAhead(track, index, ahead);
  return Math.abs(wrapAngle(p.heading - h0));
}

// Grid slot i (0 = pole) behind the start line, two columns wide.
function gridSlot(track, slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2 === 0 ? -1 : 1;
  const back = 34 + row * 52;
  const p = pointAhead(track, 0, track.total - back);
  const nx = -Math.sin(p.heading), ny = Math.cos(p.heading);
  return {
    x: p.x + nx * col * 26,
    y: p.y + ny * col * 26,
    angle: p.heading,
  };
}
