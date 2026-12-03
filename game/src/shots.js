// Copper Canyon Grand Prix — shots.js
// One job: deterministic screenshot setups. `?shot=start|race|finish|menu`
// drops the game straight into that moment so the maker can capture real
// renders of the game's own code running — no staging, no editing.
// Shot mode freezes the race clock (race.frozenNow) so the staged moment
// holds still while the browser renders it.

'use strict';

// Read the shot preset from the URL, if any.
function shotPreset() {
  try {
    const q = new URLSearchParams(window.location.search);
    const s = q.get('shot');
    return ['start', 'race', 'finish', 'menu'].includes(s) ? s : null;
  } catch (e) { return null; }
}

// Build a race already in progress: lap 2, mid-pack, flat out, a rival
// alongside and drift smoke in the air — the cover shot.
function setupRaceShot(race) {
  startRace(race, 0, 0); // Comet S on Copper Canyon Loop
  race.state = 'racing';
  race.frozenNow = 65000;
  race.raceStartMs = 0;
  race.countdownStartMs = -COUNTDOWN_MS - 1000;
  // Player mid-pack on lap 2, just past the hairpin, at speed.
  const player = race.player;
  const idx = Math.floor(race.track.n * 0.62);
  const p = pointAhead(race.track, idx, 0);
  player.x = p.x; player.y = p.y; player.angle = p.heading;
  player.trackIndex = idx;
  player.speed = 430; player.vx = Math.cos(p.heading) * 430; player.vy = Math.sin(p.heading) * 430;
  player.lap = 2; player.checkpoint = 2; player.prevIndex = idx;
  player.lapStartMs = 23000; player.bestLapMs = 61234; player.lastLapMs = 62480;
  player.distanceTotal = race.track.total + distanceAt(race.track, idx);
  player.drift = true;
  // Rivals around: one just ahead, one alongside, the rest behind.
  let ri = 0;
  race.cars.forEach((car) => {
    if (car.isPlayer) return;
    const k = ri++;
    const j = Math.floor(race.track.n * (0.62 + (k === 0 ? 0.012 : k === 1 ? -0.004 : -0.02 - k * 0.015)));
    const q = pointAhead(race.track, j, 0);
    const lat = k === 1 ? 30 : (k % 2 === 0 ? -24 : 24);
    const nx = -Math.sin(q.heading), ny = Math.cos(q.heading);
    car.x = q.x + nx * lat; car.y = q.y + ny * lat; car.angle = q.heading;
    car.trackIndex = j;
    car.speed = 400 + k * 8; car.vx = Math.cos(q.heading) * car.speed; car.vy = Math.sin(q.heading) * car.speed;
    car.lap = 2; car.checkpoint = 2; car.prevIndex = j;
    car.distanceTotal = race.track.total + distanceAt(race.track, j);
    car.bestLapMs = 61800 + k * 900;
  });
  // Pre-laid skid marks + smoke so the drift reads in one still frame.
  for (let k = 0; k < 26; k++) {
    const j = idx - k * 2;
    const q = pointAhead(race.track, j, 0);
    addSkid(race.particles, q.x - 8, q.y + 14, q.x - 6, q.y + 16);
    addSkid(race.particles, q.x - 8, q.y - 14, q.x - 6, q.y - 16);
    if (k % 3 === 0) puffSmoke(race.particles, q.x, q.y + 12, 0, 0, true);
  }
  race.message = null;
}

// Grid at the start line, first red light on — the start shot.
function setupStartShot(race) {
  startRace(race, 0, 0);
  race.state = 'countdown';
  race.frozenNow = 350;
  race.countdownStartMs = 0;
}

// Finished race with the results table up — the finish shot.
function setupFinishShot(race) {
  startRace(race, 1, 0); // Badger GT, for a different look
  race.state = 'finished';
  race.frozenNow = 187400;
  race.raceStartMs = 0;
  race.cars.forEach((car, i) => {
    car.finished = true;
    car.finishMs = 184400 + i * 2400;
    car.lap = RACE_LAPS;
    car.bestLapMs = 58900 + i * 1400;
    car.distanceTotal = RACE_LAPS * race.track.total;
    if (car.isPlayer) { car.finishMs = 182000; car.bestLapMs = 58900; }
  });
  // Player wins: put the player first in finish order.
  race.cars.sort((a, b) => a.finishMs - b.finishMs);
  burstConfetti(race.particles, race.player.x, race.player.y);
}

// Apply the ?shot= preset, if the URL names one.
function applyShotPreset(race) {
  const shot = shotPreset();
  if (!shot) return false;
  if (shot === 'race') setupRaceShot(race);
  else if (shot === 'start') setupStartShot(race);
  else if (shot === 'finish') setupFinishShot(race);
  else if (shot === 'menu') race.state = 'menu';
  return true;
}
