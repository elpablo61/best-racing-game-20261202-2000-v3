// Copper Canyon Grand Prix — rivals.js
// One job: the five AI drivers. Each follows a racing line, brakes for
// corners by reading the curvature ahead, and rubber-bands so the field
// stays close for a whole race.

'use strict';

// Build a rival from a RIVALS entry and a car spec (rivals share the
// balanced Comet spec but scale top speed by skill).
function makeRival(driver, spec) {
  const car = makeCar({
    id: 'rival-' + driver.name.toLowerCase(),
    name: driver.name,
    color: driver.color, dark: '#222222', accent: '#ffffff',
    topSpeed: spec.topSpeed * driver.skill,
    accel: spec.accel * (0.92 + driver.skill * 0.08),
    brake: spec.brake, grip: spec.grip + 0.6, steer: spec.steer,
    body: 'sleek',
  }, false);
  car.driver = driver;
  car.lineOffset = (driver.aggression - 0.5) * 44; // own line across the road
  car.wobble = Math.random() * Math.PI * 2;
  car.overtake = 0;
  return car;
}

// Steer + throttle for one rival this step. `field` is all cars, `player`
// is the human car (rubber-band target).
function rivalControl(car, track, field, player, nowMs) {
  const lookAhead = 130 + Math.abs(car.speed) * 0.55;
  const target = pointAhead(track, car.trackIndex, lookAhead);
  const curve = curvatureAhead(track, car.trackIndex, 260);

  // Racing line: centreline shifted by this driver's offset, plus a weave
  // when hunting the car ahead.
  let aimX = target.x, aimY = target.y;
  const nx = -Math.sin(target.heading), ny = Math.cos(target.heading);
  aimX += nx * car.lineOffset;
  aimY += ny * car.lineOffset;

  // Overtake: if a car is just ahead and close, aim for its open side.
  let ahead = null, aheadGap = Infinity;
  for (const other of field) {
    if (other === car || other.finished) continue;
    const gap = other.distanceTotal - car.distanceTotal;
    if (gap > 0 && gap < 160 && gap < aheadGap) { ahead = other; aheadGap = gap; }
  }
  if (ahead && car.driver.aggression > 0.55) {
    const side = ahead.lateral >= 0 ? -1 : 1;
    aimX += nx * side * 30;
    aimY += ny * side * 30;
  }

  // Steering: angle to the aim point, in car space.
  const dx = aimX - car.x, dy = aimY - car.y;
  const want = Math.atan2(dy, dx);
  let steer = clamp(wrapAngle(want - car.angle) * 1.9, -1, 1);

  // Corner speed: slow for the bend ahead; faster drivers brake later.
  const cornerSpeed = 560 - curve * 620 * (1.15 - car.driver.skill * 0.25);
  let top = Math.min(car.spec.topSpeed, Math.max(190, cornerSpeed));

  // Rubber-band: rivals behind the player gain, rivals ahead ease off,
  // so the pack never strings out and the race stays a race.
  const gapToPlayer = player.distanceTotal - car.distanceTotal;
  if (!player.finished && !car.finished) {
    if (gapToPlayer > 240) top *= 1.10;       // chasing: +10%
    else if (gapToPlayer > 90) top *= 1.05;
    else if (gapToPlayer < -320) top *= 0.94; // leading: ease off
    else if (gapToPlayer < -140) top *= 0.97;
  }
  // And rivals bunch with each other: nobody runs away alone.
  for (const other of field) {
    if (other === car) continue;
    const gap = other.distanceTotal - car.distanceTotal;
    if (gap > 300) { top *= 1.06; break; }
  }

  const throttle = car.speed < top ? 1 : 0.15;
  const brake = car.speed > top + 60 ? 1 : 0;
  // Small human wobble so rivals do not look like trains on rails.
  car.wobble += 0.016;
  steer += Math.sin(car.wobble * 1.7) * 0.03;

  return {
    throttle, brake,
    steer: clamp(steer, -1, 1),
    handbrake: false,
    nitro: false,
  };
}
