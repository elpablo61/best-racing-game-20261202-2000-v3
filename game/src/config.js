// Copper Canyon Grand Prix — config.js
// One job: every tunable number, car and track definition. No logic lives here.

'use strict';

// Canvas the game draws into (fixed internal resolution; CSS scales it).
const VIEW_W = 1280;
const VIEW_H = 720;

// Race setup.
const RACE_LAPS = 3;
const GRID_CARS = 6; // player + 5 rivals
const COUNTDOWN_MS = 3000; // 3 red lights, then green

// Physics tuning (speeds in pixels per second).
const PHYSICS = {
  maxReverse: 140,
  drag: 0.35,          // per-second velocity bleed at speed
  offTrackDrag: 1.6,   // extra bleed on sand
  offTrackTopFactor: 0.55,
  steerRate: 2.6,      // radians per second at full lock, scaled by speed
  grip: 7.5,           // how fast velocity aligns to heading (lower = driftier)
  handbrakeGrip: 2.2,
  handbrakeSteer: 1.45,
  nitroBoost: 260,     // extra px/s while boosting
  nitroSeconds: 2.2,
  nitroCharges: 3,
  scrapeSlow: 0.86,    // speed kept after a wall scrape tick
};

// The three playable cars. Each plays differently: top speed vs grip vs launch.
const CARS = [
  {
    id: 'comet',
    name: 'Comet S',
    tag: 'Top speed king — long straights are yours, brake early for hairpins.',
    color: '#e63329', dark: '#8f1d16', accent: '#ffd23e',
    topSpeed: 560, accel: 300, brake: 620, grip: 7.0, steer: 2.45,
    body: 'sleek', // long nose, low spoiler
  },
  {
    id: 'badger',
    name: 'Badger GT',
    tag: 'Grip monster — sticks to the asphalt, carries speed through corners.',
    color: '#0fa3a3', dark: '#075e5e', accent: '#ffffff',
    topSpeed: 500, accel: 340, brake: 680, grip: 9.5, steer: 2.85,
    body: 'boxy', // square shoulders, big wing
  },
  {
    id: 'falcon',
    name: 'Falcon X',
    tag: 'Rocket launch — quickest off the line, tail-happy in the drift.',
    color: '#f5a800', dark: '#9a6800', accent: '#222222',
    topSpeed: 530, accel: 400, brake: 600, grip: 5.4, steer: 2.7,
    body: 'wedge', // sharp nose, twin fins
  },
];

// Rival drivers: name, colour, skill (top-speed factor) and aggression (overtake urge).
const RIVALS = [
  { name: 'MIRA', color: '#7b5cff', skill: 0.985, aggression: 0.85 },
  { name: 'KOBO', color: '#ff5fa2', skill: 0.965, aggression: 0.7 },
  { name: 'DUSTY', color: '#8a6d3b', skill: 0.945, aggression: 0.9 },
  { name: 'NOVA', color: '#37c978', skill: 0.925, aggression: 0.6 },
  { name: 'PIKE', color: '#5b8cff', skill: 0.905, aggression: 0.75 },
];

// Two tracks that play differently. Control points are sampled into a smooth loop.
const TRACKS = [
  {
    id: 'canyon',
    name: 'Copper Canyon Loop',
    tag: 'Fast and sweeping — 3.4 km of desert canyon, one late-braking hairpin.',
    lengthKm: 3.4,
    width: 96,
    sky: '#f7c873', sand: '#d9a55f', sandDark: '#c78f4b',
    grass: '#c98f4b', asphalt: '#3d3a38', curbA: '#e63329', curbB: '#f5f0e6',
    points: [
      [0, -620], [420, -600], [760, -430], [880, -120], [760, 180],
      [430, 330], [120, 300], [-160, 430], [-520, 380], [-780, 160],
      [-820, -160], [-620, -420], [-300, -560],
    ],
  },
  {
    id: 'harbor',
    name: 'Harbor Hairpins',
    tag: 'Tight and technical — 2.2 km, five hairpins, brake early or eat the wall.',
    lengthKm: 2.2,
    width: 88,
    sky: '#7fc4d8', sand: '#cbb98a', sandDark: '#b3a173',
    grass: '#b3a173', asphalt: '#3a3d42', curbA: '#f5a800', curbB: '#f5f0e6',
    points: [
      [0, -420], [330, -430], [560, -260], [520, 20], [300, 130],
      [330, 330], [60, 430], [-260, 380], [-480, 210], [-430, -40],
      [-620, -220], [-420, -400], [-180, -470],
    ],
  },
];

// Small numeric helpers shared by every module.
function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
function angleLerp(a, b, t) { return a + wrapAngle(b - a) * t; }
function fmtTime(ms) {
  if (ms == null || !isFinite(ms)) return '--:--.---';
  const total = Math.max(0, ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const mm = Math.floor(total % 1000);
  return m + ':' + String(s).padStart(2, '0') + '.' + String(mm).padStart(3, '0');
}
function fmtSpeed(pxPerSec) { return Math.round(pxPerSec * 0.36); } // px/s -> km/h feel
