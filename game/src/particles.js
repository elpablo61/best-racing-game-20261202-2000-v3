// Copper Canyon Grand Prix — particles.js
// One job: the visible speed feedback — drift smoke, sand dust, nitro
// flames, skid marks on the asphalt, and the confetti when you finish.

'use strict';

function makeParticles() {
  return { smoke: [], dust: [], flames: [], skids: [], confetti: [] };
}

function puffSmoke(p, x, y, vx, vy, big) {
  p.smoke.push({ x, y, vx: vx * 0.3, vy: vy * 0.3, r: big ? 9 : 6, life: 0.7, max: 0.7 });
  if (p.smoke.length > 220) p.smoke.shift();
}

function puffDust(p, x, y, vx, vy) {
  p.dust.push({ x, y, vx: vx * 0.2 + (Math.random() - 0.5) * 40, vy: vy * 0.2 + (Math.random() - 0.5) * 40, r: 5 + Math.random() * 5, life: 0.9, max: 0.9 });
  if (p.dust.length > 220) p.dust.shift();
}

function puffFlame(p, x, y, angle) {
  p.flames.push({ x, y, vx: -Math.cos(angle) * 160, vy: -Math.sin(angle) * 160, r: 7, life: 0.28, max: 0.28 });
  if (p.flames.length > 120) p.flames.shift();
}

function addSkid(p, x1, y1, x2, y2) {
  p.skids.push({ x1, y1, x2, y2, life: 6 });
  if (p.skids.length > 400) p.skids.shift();
}

function burstConfetti(p, x, y) {
  const colors = ['#e63329', '#f5a800', '#0fa3a3', '#7b5cff', '#ff5fa2', '#ffffff'];
  for (let i = 0; i < 160; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 120 + Math.random() * 320;
    p.confetti.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
      color: colors[i % colors.length], size: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 9, life: 2.4, max: 2.4,
    });
  }
}

function stepParticles(p, dt) {
  for (const list of [p.smoke, p.dust, p.flames]) {
    for (let i = list.length - 1; i >= 0; i--) {
      const q = list[i];
      q.life -= dt;
      q.x += q.vx * dt; q.y += q.vy * dt;
      q.r += dt * 14;
      if (q.life <= 0) list.splice(i, 1);
    }
  }
  for (let i = p.skids.length - 1; i >= 0; i--) {
    p.skids[i].life -= dt;
    if (p.skids[i].life <= 0) p.skids.splice(i, 1);
  }
  for (let i = p.confetti.length - 1; i >= 0; i--) {
    const c = p.confetti[i];
    c.life -= dt;
    c.vy += 420 * dt;
    c.x += c.vx * dt; c.y += c.vy * dt;
    c.rot += c.vr * dt;
    if (c.life <= 0 || c.y > 4000) p.confetti.splice(i, 1);
  }
}

// Drift + off-track effects for one car this step: smoke from the rear
// wheels while drifting, dust while on sand, skid lines on the road.
function carEffects(p, car, dt) {
  if (car.drift) {
    const back = -1;
    const hx = Math.cos(car.angle), hy = Math.sin(car.angle);
    const px = -Math.sin(car.angle), py = Math.cos(car.angle);
    for (const side of [-1, 1]) {
      const wx = car.x + hx * back * 16 + px * side * 9;
      const wy = car.y + hy * back * 16 + py * side * 9;
      puffSmoke(p, wx, wy, car.vx, car.vy, false);
      if (car.prevWheel) addSkid(p, car.prevWheel[(side + 1) / 2][0], car.prevWheel[(side + 1) / 2][1], wx, wy);
    }
    car.prevWheel = [
      [car.x + hx * back * 16 + px * -9, car.y + hy * back * 16 + py * -9],
      [car.x + hx * back * 16 + px * 9, car.y + hy * back * 16 + py * 9],
    ];
  } else {
    car.prevWheel = null;
  }
  if (car.offTrack && Math.abs(car.speed) > 60 && Math.random() < 0.7) {
    puffDust(p, car.x - Math.cos(car.angle) * 14, car.y - Math.sin(car.angle) * 14, car.vx, car.vy);
  }
  if (car.nitroActive) {
    const hx = Math.cos(car.angle), hy = Math.sin(car.angle);
    puffFlame(p, car.x - hx * 20, car.y - hy * 20, car.angle);
  }
}
