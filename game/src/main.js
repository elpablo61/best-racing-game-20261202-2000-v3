// Copper Canyon Grand Prix — main.js
// One job: own the game loop and the race state machine — menu, countdown,
// racing, paused, finished — and wire every module together.

'use strict';

// The single race object every module reads.
const race = {
  state: 'menu', // menu | countdown | racing | paused | finished
  menu: { car: 0, track: 0 },
  carDef: CARS[0],
  track: buildTrack(TRACKS[0]),
  cars: [],
  player: null,
  particles: makeParticles(),
  nowMs: 0, t0: 0, frozenNow: null,
  countdownStartMs: 0, raceStartMs: 0,
  message: null, messageSub: null, messageUntil: 0, messageColor: '#ffffff',
  shake: 0,
  lastBeep: 0,
  menuRects: null,
};

function showMessage(text, sub, ms, color) {
  race.message = text;
  race.messageSub = sub || null;
  race.messageUntil = race.nowMs + ms;
  race.messageColor = color || '#ffffff';
}

// (Re)build the grid for a race: player + 5 rivals, player starts P6 so
// there is a field to fight through.
function startRace(r, carIndex, trackIndex) {
  r.carDef = CARS[carIndex];
  r.carIndex = carIndex;
  r.trackIndex = trackIndex;
  r.track = buildTrack(TRACKS[trackIndex]);
  r.particles = makeParticles();
  r.cars = [];
  r.player = makeCar(r.carDef, true);
  r.cars.push(r.player);
  RIVALS.forEach((d) => r.cars.push(makeRival(d, CARS[0])));
  // Shuffle the grid order, player last.
  const rivals = r.cars.slice(1);
  for (let i = rivals.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = rivals[i]; rivals[i] = rivals[j]; rivals[j] = t;
  }
  r.cars = [r.player, ...rivals];
  r.cars.forEach((car, i) => placeCarOnGrid(car, r.track, GRID_CARS - 1 - i));
  r.state = 'countdown';
  r.countdownStartMs = r.nowMs;
  r.raceStartMs = r.nowMs + COUNTDOWN_MS;
  r.message = null; r.messageSub = null;
  r.shake = 0; r.lastBeep = 0;
  r.cars.forEach((car) => { car.lapStartMs = r.raceStartMs; });
}

// One countdown tick: beeps + the green light that starts the race.
function stepCountdown() {
  const elapsed = race.nowMs - race.countdownStartMs;
  const lit = Math.floor(elapsed / 1000) + 1;
  if (lit !== race.lastBeep && lit <= 3) {
    AudioEngine.countdownBeep(false);
    race.lastBeep = lit;
  }
  if (elapsed >= COUNTDOWN_MS) {
    race.state = 'racing';
    AudioEngine.countdownBeep(true);
    showMessage('GO!', '3 laps — fight through the field', 1200, '#37c978');
  }
}

// One racing tick: player input, rival AI, physics, effects, messages.
function stepRacing(dt) {
  const ctl = Input.driveControl();
  stepCar(race.player, ctl, race.track, dt, race.nowMs);
  for (const car of race.cars) {
    if (car.isPlayer) continue;
    const c = rivalControl(car, race.track, race.cars, race.player, race.nowMs);
    stepCar(car, c, race.track, dt, race.nowMs);
  }
  // Lap messages for the player.
  const p = race.player;
  if (p.lastLapMs != null && p.lapJustAnnounced !== p.lap) {
    p.lapJustAnnounced = p.lap;
    if (p.lap <= RACE_LAPS) {
      showMessage(
        p.lap === RACE_LAPS ? 'FINAL LAP' : 'LAP ' + p.lap,
        'last lap ' + fmtTime(p.lastLapMs),
        1800, '#ffd23e',
      );
    }
  }
  // Finish: player first, then the rest as they cross.
  if (p.finished && race.state === 'racing') {
    race.state = 'finished';
    const pos = racePosition(race.cars, p);
    showMessage(pos === 1 ? 'YOU WIN!' : 'FINISH — P' + pos, 'race time ' + fmtTime(p.finishMs - race.raceStartMs), 4000, '#ffd23e');
    AudioEngine.fanfare();
    burstConfetti(race.particles, p.x, p.y);
  }
  // Effects + audio.
  for (const car of race.cars) carEffects(race.particles, car, dt);
  stepParticles(race.particles, dt);
  if (p.offTrack && Math.abs(p.speed) > 80 && Math.random() < dt * 6) AudioEngine.scrapeBurst();
  race.shake = Math.max(0, race.shake - dt * 3);
  if (p.scrape > 0.6) race.shake = 0.8;
  AudioEngine.setEngine(clamp(Math.abs(p.speed) / p.spec.topSpeed, 0, 1), p.nitroActive);
  // Let finished rivals keep circulating behind the results screen.
  if (race.state === 'finished') {
    for (const car of race.cars) {
      if (!car.finished) {
        const c = rivalControl(car, race.track, race.cars, race.player, race.nowMs);
        stepCar(car, c, race.track, dt, race.nowMs);
        carEffects(race.particles, car, dt);
      }
    }
    stepParticles(race.particles, dt);
  }
}

// Menu input: arrow keys move the selection, Enter/click starts.
function stepMenu() {
  const click = Input.takeClick();
  const sel = race.menu;
  if (Input.takeKey('arrowleft') || Input.takeKey('a')) sel.car = (sel.car + CARS.length - 1) % CARS.length;
  if (Input.takeKey('arrowright') || Input.takeKey('d')) sel.car = (sel.car + 1) % CARS.length;
  if (Input.takeKey('arrowup') || Input.takeKey('w')) sel.track = (sel.track + TRACKS.length - 1) % TRACKS.length;
  if (Input.takeKey('arrowdown') || Input.takeKey('s')) sel.track = (sel.track + 1) % TRACKS.length;
  if (Input.takeKey('enter')) { AudioEngine.ensure(); AudioEngine.startMusic(); startRace(race, sel.car, sel.track); return; }
  if (click && race.menuRects) {
    const b = race.menuRects.startButton;
    if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
      AudioEngine.ensure(); AudioEngine.startMusic(); startRace(race, sel.car, sel.track); return;
    }
    // Clicking a car or track card selects it.
    CARS.forEach((car, i) => {
      const x = 96 + i * 368, y = 220;
      if (click.x >= x && click.x <= x + 344 && click.y >= y && click.y <= y + 132) sel.car = i;
    });
    TRACKS.forEach((tr, i) => {
      const x = 96 + i * 368, y = 406;
      if (click.x >= x && click.x <= x + 344 && click.y >= y && click.y <= y + 86) sel.track = i;
    });
  }
}

// Global keys: pause, restart, mute.
function stepGlobalKeys() {
  if (Input.takeKey('p') || Input.takeKey('escape')) {
    if (race.state === 'racing' || race.state === 'countdown') {
      race.pausedFrom = race.state;
      race.state = 'paused';
    } else if (race.state === 'paused') race.state = race.pausedFrom || 'racing';
  }
  if (Input.takeKey('m')) AudioEngine.toggleMute();
  if (Input.takeKey('r')) {
    if (race.state === 'finished' || race.state === 'paused' || race.state === 'racing') {
      startRace(race, race.carIndex, race.trackIndex);
    }
  }
  if (race.state === 'finished' && Input.takeClick()) {
    startRace(race, race.carIndex, race.trackIndex);
  }
}

// ---- render ----

let canvas, ctx;

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (race.state === 'menu') {
    // Menu backdrop: the track, slowly panned, so the menu shows the game.
    const cam = { x: -650, y: -560, w: VIEW_W, h: VIEW_H, zoom: 1 };
    ctx.save();
    drawTrack(ctx, race.track, cam);
    ctx.restore();
    race.menuRects = drawMenu(ctx, race);
    return;
  }
  const cam = cameraFor(race.player, race.shake);
  ctx.save();
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawTrack(ctx, race.track, cam);
  drawParticles(ctx, race.particles);
  // Cars furthest back first so overlaps read correctly.
  const sorted = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawCar(ctx, car, car.isPlayer);
  ctx.restore();
  drawSpeedLines(ctx, clamp(Math.abs(race.player.speed) / 560, 0, 1), VIEW_W, VIEW_H);
  drawTopBar(ctx, race);
  drawSpeedo(ctx, race);
  drawMinimap(ctx, race);
  drawBrakeHint(ctx, race);
  drawCountdown(ctx, race);
  drawCentreMessage(ctx, race);
  if (race.state === 'finished') drawResults(ctx, race);
  if (race.state === 'paused') drawPaused(ctx);
}

// ---- boot ----

let lastT = 0;

function frame(t) {
  const now = race.frozenNow != null ? race.frozenNow : t;
  if (race.frozenNow == null) race.t0 = race.t0 || t;
  race.nowMs = race.frozenNow != null ? race.frozenNow : t - race.t0;
  const dt = race.frozenNow != null ? 0 : clamp((t - lastT) / 1000, 0, 0.05);
  lastT = t;
  stepGlobalKeys();
  if (race.state === 'menu') stepMenu();
  else if (race.state === 'countdown') stepCountdown();
  else if (race.state === 'racing' || race.state === 'finished') stepRacing(dt);
  render();
  requestAnimationFrame(frame);
}

function boot() {
  canvas = document.getElementById('game');
  ctx = canvas.getContext('2d');
  Input.init(canvas);
  race.t0 = 0;
  const isShot = applyShotPreset(race);
  if (!isShot) race.state = 'menu';
  requestAnimationFrame(frame);
}

window.addEventListener('DOMContentLoaded', boot);
