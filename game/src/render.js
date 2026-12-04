// Starfall Survey — render.js
// Everything the eye sees: the sector, the ship, the scan, the HUD and the
// screens. All drawing is canvas, so a screenshot is the game itself.

import { CONFIG } from './config.js';

const { viewWidth: W, viewHeight: H } = CONFIG;
const C = CONFIG.colors;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = C.hudPanel;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = C.hudLine;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, fraction, color, label) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(0, Math.min(1, fraction)) * (w - 4);
  if (fw > 2) {
    roundRect(ctx, x + 2, y + 2, fw, h - 4, 3);
    ctx.fill();
  }
  ctx.fillStyle = C.hudText;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

function fmtClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function drawBackground(ctx, camera, world, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, C.spaceTop);
  grad.addColorStop(1, C.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Nebula washes, painted in world space so they stay put.
  for (const n of world.nebulae) {
    const sx = n.x - camera.x + W / 2;
    const sy = n.y - camera.y + H / 2;
    if (sx < -n.radius || sx > W + n.radius || sy < -n.radius || sy > H + n.radius) continue;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, n.radius);
    g.addColorStop(0, n.color + '2e');
    g.addColorStop(1, n.color + '00');
    ctx.fillStyle = g;
    ctx.fillRect(sx - n.radius, sy - n.radius, n.radius * 2, n.radius * 2);
  }

  // Parallax star layers, twinkling gently.
  for (const layer of world.starLayers) {
    for (const star of layer.stars) {
      const spanX = W * 1.4;
      const spanY = H * 1.4;
      const sx = (((star.x - camera.x * layer.parallax) % spanX) + spanX) % spanX - W * 0.2;
      const sy = (((star.y - camera.y * layer.parallax) % spanY) + spanY) % spanY - H * 0.2;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.4 + star.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }
}

function drawPlanet(ctx, camera, p, time) {
  const sx = p.x - camera.x + W / 2;
  const sy = p.y - camera.y + H / 2;
  if (sx < -p.radius - 60 || sx > W + p.radius + 60 || sy < -p.radius - 60 || sy > H + p.radius + 60) return;
  const g = ctx.createRadialGradient(sx - p.radius * 0.35, sy - p.radius * 0.35, p.radius * 0.1, sx, sy, p.radius);
  g.addColorStop(0, p.light);
  g.addColorStop(0.55, p.base);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(sx, sy, p.radius, 0, Math.PI * 2);
  ctx.fill();
  if (p.kind === 'gas') {
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.ellipse(sx, sy + i * p.radius * 0.35, p.radius * 0.98, p.radius * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (p.kind === 'rocky' || p.kind === 'ember') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    const craters = [[-0.3, -0.2, 0.18], [0.25, 0.3, 0.14], [0.35, -0.35, 0.1]];
    for (const [dx, dy, r] of craters) {
      ctx.beginPath();
      ctx.arc(sx + dx * p.radius, sy + dy * p.radius, r * p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (p.ringed) {
    ctx.strokeStyle = 'rgba(220, 200, 160, 0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(sx, sy, p.radius * 1.7, p.radius * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = C.hudText;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(p.name, sx, sy + p.radius + 16);
}

function drawSite(ctx, camera, site, time, nearest) {
  const sx = site.x - camera.x + W / 2;
  const sy = site.y - camera.y + H / 2;
  if (sx < -80 || sx > W + 80 || sy < -80 || sy > H + 80) return;
  const pulse = 1 + 0.18 * Math.sin(site.pulse);
  ctx.save();
  ctx.translate(sx, sy);
  if (site.scanned) {
    ctx.strokeStyle = '#4ade80';
    ctx.fillStyle = 'rgba(74, 222, 128, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#4ade80';
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(-1, 5);
    ctx.lineTo(7, -5);
    ctx.stroke();
  } else {
    const color = site.kind === 'anomaly' ? C.anomaly : site.kind === 'ruin' ? '#fbbf24' : '#67e8f9';
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(site.pulse);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 20 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = color;
    const s = 9 * pulse;
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = '#0b1020';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 0.5);
  }
  ctx.restore();
  if (!site.scanned) {
    ctx.fillStyle = nearest ? '#ffffff' : C.hudDim;
    ctx.font = (nearest ? 'bold 12px' : '11px') + ' system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(nearest ? 'UNSCANNED SITE — press E' : '•', sx, sy + 34);
  } else {
    ctx.fillStyle = '#86efac';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(site.name, sx, sy + 34);
  }
}

function drawShip(ctx, camera, ship, time) {
  const sx = ship.x - camera.x + W / 2;
  const sy = ship.y - camera.y + H / 2;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(ship.angle + Math.PI / 2);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 8;
    const g = ctx.createLinearGradient(0, 10, 0, 10 + flick + 12);
    g.addColorStop(0, '#fde68a');
    g.addColorStop(0.5, '#f97316');
    g.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + flick + 12);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  // The hull: a sleek arrow the eye knows anywhere.
  ctx.fillStyle = '#dbeafe';
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(11, 11);
  ctx.lineTo(5, 7);
  ctx.lineTo(0, 10);
  ctx.lineTo(-5, 7);
  ctx.lineTo(-11, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, -4, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWorld(ctx, camera, world, ship, particles, scan, time, nearestSite) {
  // The star everything orbits.
  const sx = world.star.x - camera.x + W / 2;
  const sy = world.star.y - camera.y + H / 2;
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, world.star.radius * 2.4);
  glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
  glow.addColorStop(0.4, 'rgba(249, 115, 22, 0.18)');
  glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 400, sy - 400, 800, 800);
  const sg = ctx.createRadialGradient(sx - 40, sy - 40, 10, sx, sy, world.star.radius);
  sg.addColorStop(0, '#fef9c3');
  sg.addColorStop(0.6, '#f59e0b');
  sg.addColorStop(1, '#b45309');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sx, sy, world.star.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.hudText;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.star.name, sx, sy + world.star.radius + 16);

  for (const p of world.planets) drawPlanet(ctx, camera, p, time);
  drawPlanet(ctx, camera, world.gasGiant, time);

  // Asteroid belt.
  ctx.fillStyle = '#94a3b8';
  for (const a of world.asteroids) {
    const ax = a.x - camera.x + W / 2;
    const ay = a.y - camera.y + H / 2;
    if (ax < -20 || ax > W + 20 || ay < -20 || ay > H + 20) continue;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(a.spin);
    ctx.fillRect(-a.radius / 2, -a.radius / 2, a.radius, a.radius * 0.75);
    ctx.restore();
  }

  // Home station.
  const stx = world.station.x - camera.x + W / 2;
  const sty = world.station.y - camera.y + H / 2;
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 2;
  ctx.fillStyle = 'rgba(147, 197, 253, 0.2)';
  ctx.beginPath();
  ctx.arc(stx, sty, world.station.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(stx, sty, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#dbeafe';
  ctx.fill();
  ctx.fillStyle = C.hudText;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.station.name + ' — REFUEL', stx, sty + world.station.radius + 16);

  for (const site of world.sites) drawSite(ctx, camera, site, time, site === nearestSite);

  // The scan pulse: a ring that grows and answers.
  if (scan.active && scan.site) {
    const px = scan.site.x - camera.x + W / 2;
    const py = scan.site.y - camera.y + H / 2;
    const progress = scan.elapsed / CONFIG.scanSeconds;
    const radius = 20 + progress * 240;
    ctx.strokeStyle = `rgba(103, 232, 249, ${1 - progress})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.5)';
    ctx.beginPath();
    ctx.arc(px, py, 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Exhaust and discovery sparkles.
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x - camera.x + W / 2, p.y - camera.y + H / 2, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Autopilot target marker.
  if (ship.autopilot) {
    const tx = ship.autopilot.x - camera.x + W / 2;
    const ty = ship.autopilot.y - camera.y + H / 2;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(tx - 18, ty);
    ctx.lineTo(tx - 6, ty);
    ctx.moveTo(tx + 6, ty);
    ctx.lineTo(tx + 18, ty);
    ctx.moveTo(tx, ty - 18);
    ctx.lineTo(tx, ty - 6);
    ctx.moveTo(tx, ty + 6);
    ctx.lineTo(tx, ty + 18);
    ctx.stroke();
  }

  drawShip(ctx, camera, ship, time);
}

function drawMinimap(ctx, world, ship) {
  const mw = 208;
  const mh = 146;
  const mx = W - mw - 14;
  const my = 14;
  panel(ctx, mx, my, mw, mh);
  const kx = mw / CONFIG.worldWidth;
  const ky = mh / CONFIG.worldHeight;
  const dot = (x, y) => [mx + x * kx, my + y * ky];
  ctx.fillStyle = '#fde68a';
  const [sx, sy] = dot(world.star.x, world.star.y);
  ctx.beginPath();
  ctx.arc(sx, sy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  for (const p of world.planets) {
    const [px, py] = dot(p.x, p.y);
    ctx.beginPath();
    ctx.arc(px, py, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const site of world.sites) {
    const [px, py] = dot(site.x, site.y);
    ctx.fillStyle = site.scanned ? '#4ade80' : '#e879f9';
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-2.5, -2.5, 5, 5);
    ctx.restore();
  }
  ctx.fillStyle = '#93c5fd';
  const [tx, ty] = dot(world.station.x, world.station.y);
  ctx.fillRect(tx - 3, ty - 3, 6, 6);
  // The ship and the camera's view.
  const [hx, hy] = dot(ship.x, ship.y);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.strokeRect(hx - (W / 2) * kx, hy - (H / 2) * ky, W * kx, H * ky);
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(4.5, 5);
  ctx.lineTo(-4.5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = C.hudDim;
  ctx.font = '10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SECTOR MAP', mx + 8, my + mh - 8);
}

function drawHud(ctx, game) {
  const { ship, world } = game;
  // Top-left status block.
  panel(ctx, 14, 14, 330, 118);
  ctx.fillStyle = C.hudText;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('ISV KESTREL — VELA DRIFT SURVEY', 26, 36);
  const fuelColor = ship.fuel > CONFIG.lowFuelAt ? C.fuelGood : ship.fuel > 8 ? C.fuelLow : C.fuelEmpty;
  bar(ctx, 26, 46, 306, 18, ship.fuel / CONFIG.fuelMax, fuelColor, `FUEL ${Math.round(ship.fuel)}%`);
  ctx.fillStyle = C.credit;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`◈ ${game.credits} CR`, 26, 88);
  ctx.fillStyle = '#e879f9';
  ctx.fillText(`◆ ANOMALIES ${game.anomaliesFound}/${CONFIG.anomaliesToWin}`, 150, 88);
  const clockColor = game.clockLeft > CONFIG.lowTimeAt ? C.hudText : C.danger;
  ctx.fillStyle = clockColor;
  ctx.font = 'bold 15px system-ui, monospace';
  ctx.fillText(`◷ ${fmtClock(game.clockLeft)}`, 26, 114);

  drawMinimap(ctx, world, ship);

  // Discovery log, bottom-left.
  const entries = game.log.latest(6);
  panel(ctx, 14, H - 26 - entries.length * 20 - 34, 430, entries.length * 20 + 34);
  ctx.fillStyle = C.hudDim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('SURVEY LOG', 26, H - 26 - entries.length * 20 - 12);
  ctx.font = '12px system-ui, sans-serif';
  entries.forEach((entry, i) => {
    const y = H - 38 - (entries.length - 1 - i) * 20;
    ctx.fillStyle = C.hudDim;
    ctx.fillText(entry.stamp, 26, y);
    ctx.fillStyle = C.hudText;
    ctx.fillText(entry.text, 96, y);
  });

  // Hints, bottom-right.
  ctx.fillStyle = C.hudDim;
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD / arrows — thrust & turn · S — brake · E — scan · Click — autopilot · P — pause · M — mute', W - 14, H - 14);
  ctx.textAlign = 'left';

  // Refuel hint when docked.
  if (game.refuelHint) {
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⛽ REFUELLING…', W / 2, 150);
    ctx.textAlign = 'left';
  }
  if (ship.fuel <= 8 && ship.fuel > 0) {
    ctx.fillStyle = C.danger;
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ FUEL CRITICAL — REACH THE STATION OR GOLIATH', W / 2, 176);
    ctx.textAlign = 'left';
  }

  // A discovery banner lands in the middle of the screen.
  if (game.banner) {
    const age = game.bannerAge / 3.2;
    ctx.globalAlpha = age < 0.75 ? 1 : Math.max(0, 1 - (age - 0.75) / 0.25);
    panel(ctx, W / 2 - 320, 196, 640, 74);
    ctx.fillStyle = C.banner;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.banner.title, W / 2, 226);
    ctx.fillStyle = C.hudText;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(game.banner.sub, W / 2, 252);
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
}

function drawScreen(ctx, title, lines, foot, accent) {
  ctx.fillStyle = 'rgba(2, 4, 14, 0.72)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 360, H / 2 - 170, 720, 340);
  ctx.fillStyle = accent || C.hudText;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, W / 2, H / 2 - 96);
  ctx.fillStyle = C.hudText;
  ctx.font = '14px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H / 2 - 48 + i * 26));
  ctx.fillStyle = C.hudDim;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(foot, W / 2, H / 2 + 128);
  ctx.textAlign = 'left';
}

export function render(ctx, game, time) {
  const camera = game.camera;
  drawBackground(ctx, camera, game.world, time);
  if (game.mode !== 'title') {
    drawWorld(ctx, camera, game.world, game.ship, game.particles, game.scan, time, game.nearestSite);
    drawHud(ctx, game);
  } else {
    // The title still shows the sector drifting behind it.
    drawWorld(ctx, camera, game.world, game.ship, game.particles, game.scan, time, null);
  }

  if (game.mode === 'title') {
    drawScreen(
      ctx,
      'STARFALL SURVEY',
      [
        'You are the survey pilot of the ISV Kestrel, charting the unmapped Vela Drift.',
        'Scan all six anomalies before the mission clock runs out — and do not run dry.',
        'Thrust burns fuel. The station refuels you. Goliath the gas giant does too.',
        'Farther systems pay more. Every route is a decision.',
      ],
      'Press ENTER or click to begin  ·  WASD thrust & turn · E scan · Click autopilot',
      '#fde68a',
    );
  } else if (game.mode === 'paused') {
    drawScreen(ctx, 'PAUSED', ['The Kestrel holds position. The clock waits for no one else.'], 'Press P to resume', C.hudText);
  } else if (game.mode === 'win') {
    drawScreen(
      ctx,
      'SURVEY COMPLETE',
      [
        `All six anomalies logged. ${game.credits} credits of finds, ${game.log.count()} log entries.`,
        'The Vela Drift is on the charts now — because you flew it.',
      ],
      'Press R to fly it again',
      '#4ade80',
    );
  } else if (game.mode === 'over') {
    drawScreen(
      ctx,
      game.overReason === 'fuel' ? 'STRANDED' : 'TIME UP',
      [
        game.overReason === 'fuel'
          ? 'The tanks are dry and the Drift is very large. A rescue tug is on its way.'
          : 'The mission window closed with anomalies still unlogged.',
        `${game.anomaliesFound} of 6 anomalies logged · ${game.credits} credits · ${game.log.count()} log entries.`,
      ],
      'Press R to fly again',
      C.danger,
    );
  }
}
