// Copper Canyon Grand Prix — hud.js
// One job: everything drawn over the road — speedometer, lap + position,
// race timer, countdown lights, menus, minimap and the results table.
// The HUD stays off the road: top bar, corners, never the centre.

'use strict';

function drawTopBar(ctx, race) {
  const player = race.player;
  const pos = racePosition(race.cars, player);
  ctx.save();
  // Top-left cluster: lap, position, time.
  ctx.fillStyle = 'rgba(12,12,16,0.72)';
  ctx.beginPath(); ctx.roundRect(14, 12, 300, 64, 10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('LAP ' + Math.min(player.lap, RACE_LAPS) + '/' + RACE_LAPS, 28, 34);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('P' + pos + '/' + race.cars.length, 150, 34);
  ctx.fillStyle = '#cfd6dd';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('TIME ' + fmtTime(race.nowMs - race.raceStartMs), 28, 60);
  ctx.fillText('BEST ' + fmtTime(player.bestLapMs), 178, 60);
  // Last-lap flash.
  if (player.lap === RACE_LAPS && race.state === 'racing') {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('FINAL LAP', 330, 34);
  }
  ctx.restore();
}

function drawSpeedo(ctx, race) {
  const player = race.player;
  const kmh = fmtSpeed(Math.abs(player.speed));
  ctx.save();
  // Bottom-right speed block.
  ctx.fillStyle = 'rgba(12,12,16,0.72)';
  ctx.beginPath(); ctx.roundRect(VIEW_W - 214, VIEW_H - 108, 200, 94, 10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kmh), VIEW_W - 84, VIEW_H - 72);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#cfd6dd';
  ctx.fillText('km/h', VIEW_W - 30, VIEW_H - 72);
  // Speed bar.
  const frac = clamp(Math.abs(player.speed) / player.spec.topSpeed, 0, 1);
  ctx.fillStyle = '#33383f';
  ctx.fillRect(VIEW_W - 200, VIEW_H - 34, 172, 8);
  ctx.fillStyle = frac > 0.85 ? '#e63329' : '#37c978';
  ctx.fillRect(VIEW_W - 200, VIEW_H - 34, 172 * frac, 8);
  // Nitro pips.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('NITRO [SHIFT] ', VIEW_W - 200, VIEW_H - 44);
  for (let i = 0; i < PHYSICS.nitroCharges; i++) {
    ctx.fillStyle = i < player.nitroLeft ? '#ff9d00' : '#33383f';
    ctx.beginPath(); ctx.arc(VIEW_W - 96 + i * 18, VIEW_H - 48, 6, 0, Math.PI * 2); ctx.fill();
  }
  if (player.nitroActive) {
    ctx.fillStyle = '#ff9d00';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('BOOST!', VIEW_W - 200, VIEW_H - 88);
  }
  ctx.restore();
}

// Brake-zone hint: when a hard corner is coming, flash BRAKE on screen.
function drawBrakeHint(ctx, race) {
  if (race.state !== 'racing') return;
  const curve = curvatureAhead(race.track, race.player.trackIndex, 300);
  const speed = Math.abs(race.player.speed);
  if (curve > 0.55 && speed > 330) {
    const pulse = 0.6 + 0.4 * Math.sin(race.nowMs / 90);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#e63329';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('! BRAKE !', VIEW_W / 2, 120);
    ctx.restore();
  }
}

// Countdown lights: three reds, then green GO. The start that feels
// like a start.
function drawCountdown(ctx, race) {
  const elapsed = race.nowMs - race.countdownStartMs;
  const lit = clamp(Math.floor(elapsed / 1000) + 1, 0, 3);
  const go = race.state === 'racing' && elapsed < COUNTDOWN_MS + 900;
  ctx.save();
  ctx.textAlign = 'center';
  if (race.state === 'countdown') {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < lit ? '#e63329' : '#3a3a3a';
      ctx.beginPath(); ctx.arc(VIEW_W / 2 - 56 + i * 56, 120, 24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
    }
  } else if (go) {
    ctx.fillStyle = '#37c978';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('GO!', VIEW_W / 2, 150);
  }
  ctx.restore();
}

// Centre race messages: final lap, finish, position changes.
function drawCentreMessage(ctx, race) {
  if (!race.message || race.nowMs > race.messageUntil) return;
  ctx.save();
  ctx.globalAlpha = clamp((race.messageUntil - race.nowMs) / 400, 0, 1);
  ctx.fillStyle = race.messageColor || '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(race.message, VIEW_W / 2, 210);
  if (race.messageSub) {
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#e8e4dc';
    ctx.fillText(race.messageSub, VIEW_W / 2, 246);
  }
  ctx.restore();
}

// Minimap: the whole track shape, dots for every car, you in white.
function drawMinimap(ctx, race) {
  const track = race.track;
  const size = 168, pad = 14;
  const xs = track.centre.map((p) => p[0]), ys = track.centre.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = Math.min((size - pad * 2) / (maxX - minX), (size - pad * 2) / (maxY - minY));
  const ox = VIEW_W - size - 14 - minX * scale + (size - (maxX - minX) * scale) / 2 - pad / 2;
  const oy = VIEW_H - size - 130 - minY * scale + (size - (maxY - minY) * scale) / 2 - pad / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(12,12,16,0.72)';
  ctx.beginPath(); ctx.roundRect(VIEW_W - size - 14, VIEW_H - size - 130, size, size, 10); ctx.fill();
  ctx.strokeStyle = '#f5f0e6';
  ctx.lineWidth = 5; ctx.lineJoin = 'round';
  ctx.beginPath();
  track.centre.forEach((p, i) => {
    const x = ox + p[0] * scale, y = oy + p[1] * scale;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car.isPlayer ? '#ffffff' : car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car.isPlayer ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) { ctx.strokeStyle = '#111111'; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  ctx.fillStyle = '#cfd6dd';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(track.def.name.toUpperCase(), VIEW_W - size - 2, VIEW_H - size - 136);
  ctx.restore();
}

// Title + car/track select screen. Click a card or use arrow keys + Enter.
function drawMenu(ctx, race) {
  const sel = race.menu;
  ctx.save();
  ctx.fillStyle = 'rgba(20,14,10,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('COPPER CANYON', VIEW_W / 2, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('GRAND PRIX', VIEW_W / 2, 134);
  ctx.fillStyle = '#e8e4dc';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('3 laps · 6 cars · brake early, drift the hairpins, save nitro for the straight', VIEW_W / 2, 164);

  // Car cards.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('CHOOSE YOUR CAR  (← →)', 96, 206);
  CARS.forEach((car, i) => {
    const x = 96 + i * 368, y = 220, w = 344, h = 132;
    const hot = i === sel.car;
    ctx.fillStyle = hot ? 'rgba(255,210,62,0.22)' : 'rgba(12,12,16,0.66)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = hot ? '#ffd23e' : '#555b63';
    ctx.lineWidth = hot ? 3 : 1.5;
    ctx.stroke();
    // Car silhouette preview, drawn larger so the shape reads.
    ctx.save();
    ctx.translate(x + 62, y + 56);
    ctx.scale(1.7, 1.7);
    drawCar(ctx, { x: 0, y: 0, angle: 0, spec: car }, false);
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(car.name, x + 118, y + 40);
    ctx.fillStyle = '#cfd6dd';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('TOP ' + fmtSpeed(car.topSpeed) + ' km/h · GRIP ' + car.grip.toFixed(1), x + 118, y + 66);
    ctx.fillText('ACCEL ' + car.accel, x + 118, y + 88);
    ctx.fillStyle = '#e8e4dc';
    ctx.font = '13px system-ui, sans-serif';
    wrapText(ctx, car.tag, x + 16, y + 108, w - 32, 15);
  });

  // Track cards.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('CHOOSE YOUR TRACK  (↑ ↓)', 96, 392);
  TRACKS.forEach((tr, i) => {
    const x = 96 + i * 368, y = 406, w = 344, h = 86;
    const hot = i === sel.track;
    ctx.fillStyle = hot ? 'rgba(255,210,62,0.22)' : 'rgba(12,12,16,0.66)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = hot ? '#ffd23e' : '#555b63';
    ctx.lineWidth = hot ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(tr.name, x + 18, y + 32);
    ctx.fillStyle = '#e8e4dc';
    ctx.font = '13px system-ui, sans-serif';
    wrapText(ctx, tr.tag, x + 18, y + 54, w - 36, 15);
  });

  // Start button.
  const bx = VIEW_W / 2 - 150, by = 524, bw = 300, bh = 62;
  const hover = Input.mouseX >= bx && Input.mouseX <= bx + bw && Input.mouseY >= by && Input.mouseY <= by + bh;
  ctx.fillStyle = hover ? '#ffcf3d' : '#ffd23e';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 12); ctx.fill();
  ctx.fillStyle = '#1b1e24';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('START RACE', VIEW_W / 2, by + 40);
  ctx.fillStyle = '#e8e4dc';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD drive · SPACE drift · SHIFT nitro · P pause · M mute', VIEW_W / 2, by + 96);
  ctx.fillText('Click START or press Enter. Mouse works on every button.', VIEW_W / 2, by + 120);
  ctx.restore();
  return { startButton: { x: bx, y: by, w: bw, h: bh } };
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lineH; }
    else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
}

// Results table after the finish line: positions, laps, best lap.
function drawResults(ctx, race) {
  const ordered = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishMs - b.finishMs;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.distanceTotal - a.distanceTotal;
  });
  ctx.save();
  ctx.fillStyle = 'rgba(12,12,16,0.78)';
  ctx.beginPath(); ctx.roundRect(340, 84, 600, 470, 14); ctx.fill();
  ctx.textAlign = 'center';
  const playerPos = ordered.indexOf(race.player) + 1;
  ctx.fillStyle = playerPos === 1 ? '#ffd23e' : '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(playerPos === 1 ? 'YOU WIN!' : 'RACE OVER — P' + playerPos, VIEW_W / 2, 140);
  ctx.fillStyle = '#e8e4dc';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(race.track.def.name + ' · ' + race.carDef.name + ' · best lap ' + fmtTime(race.player.bestLapMs), VIEW_W / 2, 172);
  ctx.textAlign = 'left';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#cfd6dd';
  ctx.fillText('POS', 380, 206); ctx.fillText('DRIVER', 450, 206);
  ctx.fillText('BEST LAP', 700, 206); ctx.fillText('TIME', 830, 206);
  ordered.forEach((car, i) => {
    const y = 236 + i * 40;
    ctx.fillStyle = car.isPlayer ? '#ffd23e' : '#ffffff';
    ctx.font = (car.isPlayer ? 'bold ' : '') + '18px system-ui, sans-serif';
    ctx.fillText('P' + (i + 1), 380, y);
    ctx.fillStyle = car.color;
    ctx.fillRect(424, y - 12, 14, 14);
    ctx.fillStyle = car.isPlayer ? '#ffd23e' : '#ffffff';
    ctx.fillText((car.isPlayer ? 'YOU — ' : '') + car.name, 450, y);
    ctx.fillText(fmtTime(car.bestLapMs), 700, y);
    ctx.fillText(car.finished ? fmtTime(car.finishMs - race.raceStartMs) : '—', 830, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8e4dc';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press R or click to race again — same car, or pick another from the menu.', VIEW_W / 2, 510);
  ctx.restore();
}

// Pause overlay.
function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,10,14,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#e8e4dc';
  ctx.fillText('Press P to resume · R to restart · M to mute', VIEW_W / 2, VIEW_H / 2 + 28);
  ctx.restore();
}
