// Copper Canyon Grand Prix — car.js
// One job: the player car's arcade physics — throttle, braking, steering,
// drift (handbrake), nitro, off-track slowdown and lap/checkpoint tracking.

'use strict';

function makeCar(spec, isPlayer) {
  return {
    spec, isPlayer: !!isPlayer,
    name: spec.name || spec.id,
    color: spec.color, dark: spec.dark, accent: spec.accent,
    x: 0, y: 0, angle: 0,
    vx: 0, vy: 0, speed: 0,
    steer: 0, // smoothed steering input -1..1
    trackIndex: 0, progress: 0, lateral: 0, offTrack: false,
    lap: 1, checkpoint: 0, finished: false, finishMs: null,
    lapStartMs: 0, lastLapMs: null, bestLapMs: null, raceMs: 0,
    nitroLeft: PHYSICS.nitroCharges, nitroUntil: 0, nitroActive: false,
    drift: false, scrape: 0, // scrape flash 0..1 for render/audio
    distanceTotal: 0, // laps * track length + progress, for positions
  };
}

function placeCarOnGrid(car, track, slot) {
  const s = gridSlot(track, slot);
  car.x = s.x; car.y = s.y; car.angle = s.angle;
  // Grid order must read in positions before the first physics step:
  // front row sits closest to the line, so it starts ahead.
  const back = 34 + Math.floor(slot / 2) * 52;
  car.distanceTotal = -back;
  car.vx = 0; car.vy = 0; car.speed = 0; car.steer = 0;
  car.trackIndex = 0; car.progress = 0; car.lateral = 0; car.offTrack = false;
  car.lap = 1; car.checkpoint = 0; car.finished = false; car.finishMs = null;
  car.lapStartMs = 0; car.lastLapMs = null; car.bestLapMs = null; car.raceMs = 0;
  car.nitroLeft = PHYSICS.nitroCharges; car.nitroUntil = 0; car.nitroActive = false;
  car.drift = false; car.scrape = 0;
  car.prevIndex = 0; car.lapJustAnnounced = 0;
}

// One physics step. `ctl` = {throttle 0..1, brake 0..1, steer -1..1,
// handbrake bool, nitro bool}. `nowMs` is the race clock.
function stepCar(car, ctl, track, dt, nowMs) {
  const spec = car.spec;
  if (ctl.nitro && car.nitroLeft > 0 && car.nitroUntil <= nowMs && car.speed > 40) {
    car.nitroLeft -= 1;
    car.nitroUntil = nowMs + PHYSICS.nitroSeconds * 1000;
  }
  car.nitroActive = nowMs < car.nitroUntil;

  const topSpeed = spec.topSpeed * (car.offTrack ? PHYSICS.offTrackTopFactor : 1)
    + (car.nitroActive ? PHYSICS.nitroBoost : 0);

  // Longitudinal: throttle, brake, reverse, drag.
  if (ctl.throttle > 0) car.speed += spec.accel * ctl.throttle * dt;
  if (ctl.brake > 0) {
    if (car.speed > 20) car.speed -= spec.brake * ctl.brake * dt;
    else car.speed -= spec.accel * 0.55 * ctl.brake * dt; // reverse
  }
  car.speed -= car.speed * PHYSICS.drag * dt;
  if (car.offTrack) car.speed -= car.speed * PHYSICS.offTrackDrag * dt;
  car.speed = clamp(car.speed, -PHYSICS.maxReverse, topSpeed);

  // Steering: less lock at speed, more while drifting; smooth the input.
  const speedFactor = clamp(Math.abs(car.speed) / 240, 0, 1);
  const steerTarget = ctl.steer * (1 - 0.55 * speedFactor) * (ctl.handbrake ? PHYSICS.handbrakeSteer : 1);
  car.steer = lerp(car.steer, steerTarget, clamp(dt * 9, 0, 1));
  const turning = car.speed >= 0 ? 1 : -1;
  car.angle += car.steer * spec.steer * turning * dt * clamp(Math.abs(car.speed) / 90, 0, 1);
  car.drift = ctl.handbrake && Math.abs(car.speed) > 120;

  // Velocity follows the heading, with grip deciding how tightly.
  // Handbrake loosens grip so the tail steps out: a real drift.
  const grip = (ctl.handbrake ? PHYSICS.handbrakeGrip : spec.grip) * dt;
  const hx = Math.cos(car.angle), hy = Math.sin(car.angle);
  const fwdSpeed = car.vx * hx + car.vy * hy;
  const latX = car.vx - hx * fwdSpeed, latY = car.vy - hy * fwdSpeed;
  const keep = Math.exp(-grip);
  car.vx = hx * car.speed + latX * keep;
  car.vy = hy * car.speed + latY * keep;

  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy) * (car.speed < 0 ? -1 : 1);
  if (car.speed < 0 && Math.abs(car.speed) < 4) car.speed = 0;

  // Where are we on the track? Off-track = sand: slow, dusty, loud.
  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.lateral = near.lateral;
  car.progress = distanceAt(track, near.index);
  const wasOff = car.offTrack;
  car.offTrack = Math.abs(near.lateral) > track.halfWidth - 8;
  if (car.offTrack && !wasOff) { car.scrape = 1; car.speed *= PHYSICS.scrapeSlow; }
  car.scrape = Math.max(0, car.scrape - dt * 2.2);

  // Finished cars freeze their total at the finish line: they have covered
  // all RACE_LAPS laps, so their distance stays ahead of anyone still racing.
  if (!car.finished) car.distanceTotal = (car.lap - 1) * track.total + car.progress;
  updateLap(car, track, nowMs);
}

// Lap + checkpoint bookkeeping. A lap only counts after all three
// checkpoints (25/50/75%) were passed, so cutting the loop cannot cheat.
function updateLap(car, track, nowMs) {
  if (car.finished) return;
  const idx = car.trackIndex;
  const nextCp = track.checkpoints[car.checkpoint];
  const crossedCp = nextCp != null &&
    ((car.prevIndex != null && car.prevIndex < nextCp && idx >= nextCp) ||
     (car.prevIndex != null && car.prevIndex > idx + track.n / 2 && nextCp < track.n / 4));
  if (crossedCp) car.checkpoint += 1;
  // Crossed the start line (index wrapped past the end) with all checkpoints.
  const wrapped = car.prevIndex != null && car.prevIndex > track.n * 0.9 && idx < track.n * 0.1;
  if (wrapped && car.checkpoint >= track.checkpoints.length) {
    const lapMs = nowMs - car.lapStartMs;
    car.lastLapMs = lapMs;
    if (car.bestLapMs == null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
    car.lap += 1;
    car.checkpoint = 0;
    car.lapStartMs = nowMs;
    if (car.lap > RACE_LAPS) {
      car.finished = true;
      car.finishMs = nowMs;
      car.lap = RACE_LAPS;
      car.distanceTotal = RACE_LAPS * track.total + car.progress;
    }
  }
  car.prevIndex = idx;
}

// Position of a car in the field. Finished cars rank by finish time;
// everyone else by total distance covered.
function racePosition(cars, car) {
  let pos = 1;
  for (const other of cars) {
    if (other === car) continue;
    if (car.finished && other.finished) {
      if (other.finishMs < car.finishMs) pos += 1;
    } else if (other.finished && !car.finished) pos += 1;
    else if (!other.finished && !car.finished && other.distanceTotal > car.distanceTotal) pos += 1;
  }
  return pos;
}
