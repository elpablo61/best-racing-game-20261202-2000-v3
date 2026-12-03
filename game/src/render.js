// Copper Canyon Grand Prix — render.js
// One job: draw the world — desert, asphalt, curbs, start line, cars and
// particles — through a camera that follows the player.

'use strict';

// Draw one car top-down at (x, y, angle). Silhouette differs per body so
// rivals are told apart at a glance: sleek nose, boxy wing, wedge fins.
function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const body = car.spec.body || 'sleek';
  const L = 34, W = 17;
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.roundRect(-L / 2 + 2, -W / 2 + 3, L, W, 6); ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  ctx.beginPath();
  if (body === 'wedge') {
    ctx.moveTo(L / 2, 0); ctx.lineTo(L / 2 - 12, -W / 2); ctx.lineTo(-L / 2 + 4, -W / 2 + 2);
    ctx.lineTo(-L / 2, 0); ctx.lineTo(-L / 2 + 4, W / 2 - 2); ctx.lineTo(L / 2 - 12, W / 2); ctx.closePath();
  } else if (body === 'boxy') {
    ctx.roundRect(-L / 2, -W / 2, L, W, 4);
  } else {
    ctx.moveTo(L / 2, 0); ctx.lineTo(L / 2 - 8, -W / 2 + 2); ctx.lineTo(-L / 2 + 6, -W / 2 + 1);
    ctx.lineTo(-L / 2, -W / 2 + 5); ctx.lineTo(-L / 2, W / 2 - 5); ctx.lineTo(-L / 2 + 6, W / 2 - 1);
    ctx.lineTo(L / 2 - 8, W / 2 - 2); ctx.closePath();
  }
  ctx.fill();
  // Nose stripe + cockpit.
  ctx.fillStyle = car.accent;
  ctx.fillRect(-2, -2.5, L / 2 - 2, 5);
  ctx.fillStyle = '#1b1e24';
  ctx.beginPath(); ctx.roundRect(-6, -6.5, 12, 13, 4); ctx.fill();
  // Rear wing.
  ctx.fillStyle = car.dark;
  if (body === 'boxy') ctx.fillRect(-L / 2 - 2, -W / 2 - 2, 5, W + 4);
  else ctx.fillRect(-L / 2 - 1, -W / 2 + 1, 4, W - 2);
  // Twin fins on the wedge.
  if (body === 'wedge') {
    ctx.fillRect(-L / 2 - 3, -W / 2 - 3, 6, 3);
    ctx.fillRect(-L / 2 - 3, W / 2, 6, 3);
  }
  // Headlights.
  ctx.fillStyle = '#fff8c0';
  ctx.fillRect(L / 2 - 2, -W / 2 + 3, 2, 3);
  ctx.fillRect(L / 2 - 2, W / 2 - 6, 2, 3);
  // Player marker: white ring + arrow so your car is never lost in the pack.
  if (isPlayer) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(-6, -24); ctx.lineTo(6, -24); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Checkered start line across the road at the track's sample 0.
function drawStartLine(ctx, track) {
  const p = track.centre[0];
  const h = track.heading[0];
  const nx = -Math.sin(h), ny = Math.cos(h);
  const hw = track.halfWidth;
  const rows = 2, cols = 8;
  const cellW = (hw * 2) / cols, cellH = 7;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(h);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f0e6';
      ctx.fillRect(-hw + c * cellW, -cellH + r * cellH, cellW, cellH);
    }
  }
  ctx.restore();
}

// The whole track: sand, asphalt ribbon, red/white curbs, centre dashes.
function drawTrack(ctx, track, view) {
  const def = track.def;
  // Sand base.
  ctx.fillStyle = def.sand;
  ctx.fillRect(view.x - 40, view.y - 40, view.w + 80, view.h + 80);
  // Speckled sand texture, deterministic from world position.
  ctx.fillStyle = def.sandDark;
  const step = 90;
  const x0 = Math.floor((view.x - 40) / step) * step;
  const y0 = Math.floor((view.y - 40) / step) * step;
  for (let x = x0; x < view.x + view.w + 40; x += step) {
    for (let y = y0; y < view.y + view.h + 40; y += step) {
      const h = ((x * 31 + y * 17) % 97) / 97;
      if (h < 0.5) { ctx.globalAlpha = 0.25; ctx.fillRect(x + (h * 60), y + ((x + y) % 50), 7, 4); }
    }
  }
  ctx.globalAlpha = 1;
  // Outer sand halo then asphalt.
  strokePolyline(ctx, track.centre, def.width + 26, def.sandDark);
  strokePolyline(ctx, track.centre, def.width, def.asphalt);
  // Curbs: thin red/white dashed lines along each edge of the road.
  for (const side of [-1, 1]) {
    const edge = edgeLine(track, side * (track.halfWidth - 1));
    ctx.setLineDash([26, 26]);
    strokePolyline(ctx, edge, 5, def.curbA);
    ctx.lineDashOffset = 26;
    strokePolyline(ctx, edge, 5, def.curbB);
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
  }
  // Centre dashes.
  ctx.setLineDash([30, 46]);
  ctx.strokeStyle = 'rgba(245,240,230,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.centre.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); });
  ctx.closePath(); ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine(ctx, track);
}

function strokePolyline(ctx, pts, width, color) {  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); });
  ctx.closePath(); ctx.stroke();
}

// Centreline points shifted sideways by `offset` px along the normal:
// the road's left/right edges for the curbs.
function edgeLine(track, offset) {
  return track.centre.map((pt, i) => {
    const h = track.heading[i];
    return [pt[0] + -Math.sin(h) * offset, pt[1] + Math.cos(h) * offset];
  });
}

// Skid marks, smoke, dust, flames, confetti — all in world space.
function drawParticles(ctx, p) {
  ctx.save();
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(20,16,12,0.35)';
  for (const s of p.skids) {
    ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
  }
  for (const d of p.dust) {
    ctx.globalAlpha = Math.max(0, d.life / d.max) * 0.5;
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  for (const s of p.smoke) {
    ctx.globalAlpha = Math.max(0, s.life / s.max) * 0.45;
    ctx.fillStyle = '#e8e4dc';
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
  }
  for (const f of p.flames) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    ctx.fillStyle = f.life > f.max * 0.5 ? '#ffb400' : '#e63329';
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const c of p.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.globalAlpha = Math.max(0, c.life / c.max);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 0.6);
    ctx.restore();
  }
  ctx.restore();
}

// Speed lines at the screen edges when the player is flat out.
function drawSpeedLines(ctx, speedFrac, w, h) {
  if (speedFrac < 0.72) return;
  const a = (speedFrac - 0.72) / 0.28;
  ctx.save();
  ctx.globalAlpha = a * 0.35;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const edge = i % 4;
    const t = (i * 97) % 100 / 100;
    const len = 40 + a * 60;
    ctx.beginPath();
    if (edge === 0) { ctx.moveTo(t * w, 0); ctx.lineTo(t * w, len); }
    else if (edge === 1) { ctx.moveTo(t * w, h); ctx.lineTo(t * w, h - len); }
    else if (edge === 2) { ctx.moveTo(0, t * h); ctx.lineTo(len, t * h); }
    else { ctx.moveTo(w, t * h); ctx.lineTo(w - len, t * h); }
    ctx.stroke();
  }
  ctx.restore();
}

// Camera: follows the player, zooms out a touch with speed, shakes on scrape.
function cameraFor(player, shake) {
  const speedFrac = clamp(Math.abs(player.speed) / 560, 0, 1);
  const zoom = 1.05 - speedFrac * 0.18;
  const lookX = Math.cos(player.angle) * player.speed * 0.22;
  const lookY = Math.sin(player.angle) * player.speed * 0.22;
  const sx = shake > 0 ? (Math.random() - 0.5) * shake * 9 : 0;
  const sy = shake > 0 ? (Math.random() - 0.5) * shake * 9 : 0;
  return {
    x: player.x + lookX + sx - VIEW_W / 2 / zoom,
    y: player.y + lookY + sy - VIEW_H / 2 / zoom,
    w: VIEW_W / zoom, h: VIEW_H / zoom, zoom,
  };
}
