// Starfall Survey — shots.js
// Deterministic scene staging for screenshots (?shot=cover|scan|discovery|far).
// Each shot sets the game state the way a player would reach it after a few
// minutes of play, so the screenshot is the game itself, mid-flight. The
// staged state then runs as normal — nothing here is a mock or an edit.

import { CONFIG } from './config.js';

function markScanned(game, count) {
  let done = 0;
  for (const site of game.world.sites) {
    if (done >= count) break;
    if (site.kind === 'anomaly' || done < 2) {
      site.scanned = true;
      done += 1;
    }
  }
}

function seedLog(game, lines) {
  for (const text of lines) game.log.add(game.clockLeft, text);
}

function placeShip(game, x, y, angle, vx, vy) {
  game.ship.x = x;
  game.ship.y = y;
  game.ship.angle = angle;
  game.ship.vx = vx;
  game.ship.vy = vy;
  game.ship.autopilot = null;
}

export function stageShot(game, name) {
  const world = game.world;
  const cx = world.centerX;
  const cy = world.centerY;

  if (name === 'cover') {
    // Mid-survey, mid-flight: ship cruising past two planets, a scan answering.
    game.clockLeft = 492; // 08:12 left
    game.ship.fuel = 62;
    game.credits = 130;
    game.anomaliesFound = 3;
    markScanned(game, 3);
    seedLog(game, [
      'The Choir Stones — Six stones hum one note each.',
      'Palladium Field — Rich ore, easy scoop.',
      'Glass Rain — Frozen rain hangs in a perfect ring.',
    ]);
    const p0 = world.planets[0];
    const p1 = world.planets[1];
    placeShip(game, (p0.x + p1.x) / 2 + 120, (p0.y + p1.y) / 2 - 60, -0.5, 90, 40);
    game.stageThrust = true;
    // A scan pulse halfway to its answer on the unscanned site nearest the ship.
    let next = null;
    let nextDist = Infinity;
    for (const s of world.sites) {
      if (s.scanned) continue;
      const d = Math.hypot(s.x - game.ship.x, s.y - game.ship.y);
      if (d < nextDist) { nextDist = d; next = s; }
    }
    if (next && nextDist < 600) {
      game.scan = { active: true, site: next, elapsed: 0.6, cooldown: 0 };
      game.holdScan = true;
    }
    game.nearestSite = next && nextDist < 600 ? next : null;
  } else if (name === 'scan') {
    // Nose to a site, the scan ring blooming.
    game.clockLeft = 610; // 10:10 left
    game.ship.fuel = 78;
    game.credits = 40;
    game.anomaliesFound = 1;
    markScanned(game, 1);
    seedLog(game, ['The Choir Stones — Six stones hum one note each.']);
    const target = world.sites.find((s) => !s.scanned);
    placeShip(game, target.x - 190, target.y + 60, 0.35, 30, -10);
    game.scan = { active: true, site: target, elapsed: 0.7, cooldown: 0 };
    game.holdScan = true;
    game.nearestSite = target;
  } else if (name === 'discovery') {
    // The moment a discovery lands: banner up, sparkles, a full log.
    game.clockLeft = 355; // 05:55 left
    game.ship.fuel = 54;
    game.credits = 205;
    game.anomaliesFound = 4;
    markScanned(game, 4);
    seedLog(game, [
      'The Choir Stones — Six stones hum one note each.',
      'Palladium Field — Rich ore, easy scoop.',
      'Glass Rain — Frozen rain hangs in a perfect ring.',
      'ISV Meridian — A survey ship, cold for eleven years.',
      'The Long Echo — A signal arrives 40 years late.',
    ]);
    const found = world.sites.find((s) => s.id === 'anomaly-3');
    placeShip(game, found.x - 240, found.y - 40, 0.2, 20, 15);
    game.banner = { title: 'ANOMALY LOGGED — THE LONG ECHO', sub: '+40 CR · 4 of 6 anomalies on the charts' };
    game.bannerAge = 0.4;
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2;
      game.particles.push({
        x: found.x + Math.cos(angle) * 40,
        y: found.y + Math.sin(angle) * 40,
        vx: Math.cos(angle) * 20, vy: Math.sin(angle) * 20,
        life: 3.0, maxLife: 3.0, size: 3, color: '#e879f9',
      });
    }
  } else if (name === 'far') {
    // Deep in the Drift: low fuel, a long way from the station, rich ground ahead.
    game.clockLeft = 220; // 03:40 left
    game.ship.fuel = 22;
    game.credits = 260;
    game.anomaliesFound = 5;
    markScanned(game, 5);
    seedLog(game, [
      'The Choir Stones — Six stones hum one note each.',
      'Glass Rain — Frozen rain hangs in a perfect ring.',
      'The Long Echo — A signal arrives 40 years late.',
      'Hollow Moon — The moon rings like a bell.',
      'Helium Drift — A slow river of helium-3.',
    ]);
    const giant = world.gasGiant;
    placeShip(game, giant.x - 320, giant.y + 120, -2.4, -40, 20);
    game.stageThrust = true;
  } else {
    // Unknown shot name: plain mid-game state.
    game.clockLeft = 600;
    placeShip(game, cx - 300, cy + 100, -0.5, 60, 20);
  }
}
