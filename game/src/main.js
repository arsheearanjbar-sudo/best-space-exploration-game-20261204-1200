// Starfall Survey — main.js
// The game loop and its state machine: title, playing, paused, win, over.
// Scanning, the mission clock, the win and the loss all live here.

import { CONFIG } from './config.js';
import { buildWorld, updateWorld } from './world.js';
import { createInput, keyDown } from './input.js';
import { createShip, stepShip, distance } from './physics.js';
import { createAudio } from './audio.js';
import { createLog } from './log.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.viewWidth, window.innerHeight / CONFIG.viewHeight);
  canvas.width = CONFIG.viewWidth;
  canvas.height = CONFIG.viewHeight;
  canvas.style.width = `${Math.floor(CONFIG.viewWidth * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.viewHeight * scale)}px`;
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || CONFIG.worldSeed) || CONFIG.worldSeed;
const shotName = params.get('shot');

const input = createInput(canvas);
const audio = createAudio();
const world = buildWorld(seed);

const game = {
  mode: 'title',
  world,
  ship: createShip(world),
  log: createLog(),
  camera: { x: 0, y: 0 },
  particles: [],
  scan: { active: false, site: null, elapsed: 0, cooldown: 0 },
  credits: 0,
  anomaliesFound: 0,
  clockLeft: CONFIG.missionSeconds,
  banner: null,
  bannerAge: 0,
  overReason: null,
  nearestSite: null,
  refuelHint: false,
  time: 0,
  warnedLowFuel: false,
  warnedLowTime: false,
};

function resetCamera() {
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
}
resetCamera();

function showBanner(title, sub) {
  game.banner = { title, sub };
  game.bannerAge = 0;
}

function nearestUnscannedSite() {
  let best = null;
  let bestDist = Infinity;
  for (const site of world.sites) {
    if (site.scanned) continue;
    const d = distance(game.ship.x, game.ship.y, site.x, site.y);
    if (d < bestDist) {
      bestDist = d;
      best = site;
    }
  }
  return bestDist <= CONFIG.scanRange ? best : null;
}

function startScan(site) {
  if (game.scan.cooldown > 0 || game.ship.fuel < CONFIG.scanCost) return;
  game.scan.active = true;
  game.scan.site = site;
  game.scan.elapsed = 0;
  game.scan.cooldown = CONFIG.scanCooldown + CONFIG.scanSeconds;
  game.ship.fuel = Math.max(0, game.ship.fuel - CONFIG.scanCost);
  audio.scanPing();
}

function finishScan(site) {
  site.scanned = true;
  const credit = site.kind === 'anomaly' ? CONFIG.anomalyCredit
    : site.kind === 'mineral' ? CONFIG.mineralCredit
    : site.kind === 'derelict' ? CONFIG.derelictCredit
    : CONFIG.ruinCredit;
  game.credits += credit;
  game.log.add(game.clockLeft, `${site.name} — ${site.text}`);
  if (site.kind === 'anomaly') {
    game.anomaliesFound += 1;
    showBanner(`ANOMALY LOGGED — ${site.name.toUpperCase()}`, `+${credit} CR · ${game.anomaliesFound} of ${CONFIG.anomaliesToWin} anomalies on the charts`);
  } else {
    showBanner(`${site.name.toUpperCase()} SURVEYED`, `${site.text} (+${credit} CR)`);
  }
  audio.discovery();
  // A burst of sparkles where the discovery happened.
  for (let i = 0; i < 26; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 90;
    game.particles.push({
      x: site.x, y: site.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life: 0.9, maxLife: 0.9, size: 2 + Math.random() * 2.5,
      color: site.kind === 'anomaly' ? '#e879f9' : '#67e8f9',
    });
  }
  if (game.anomaliesFound >= CONFIG.anomaliesToWin) {
    game.mode = 'win';
    audio.fanfare();
  }
}

function resetGame() {
  input.consumeClick(); // A stale click must not become an autopilot order.
  game.ship = createShip(world);
  for (const site of world.sites) site.scanned = false;
  game.log = createLog();
  game.particles = [];
  game.scan = { active: false, site: null, elapsed: 0, cooldown: 0 };
  game.credits = 0;
  game.anomaliesFound = 0;
  game.clockLeft = CONFIG.missionSeconds;
  game.banner = null;
  game.bannerAge = 0;
  game.overReason = null;
  game.warnedLowFuel = false;
  game.warnedLowTime = false;
  resetCamera();
  game.mode = 'playing';
  game.log.add(game.clockLeft, 'Survey begun. Six anomalies somewhere in the Drift.');
}

function step(dt) {
  game.time += dt;
  updateWorld(world, dt);

  if (game.mode === 'title') {
    // Drift the camera slowly across the sector behind the title.
    game.camera.x = world.centerX + Math.cos(game.time * 0.05) * 700;
    game.camera.y = world.centerY + Math.sin(game.time * 0.04) * 420;
    // A click on the title starts the survey too.
    if (input.consumeClick()) resetGame();
    return;
  }
  if (game.mode === 'paused' || game.mode === 'win' || game.mode === 'over') return;

  // The mission clock only runs while playing.
  game.clockLeft -= dt;
  if (game.clockLeft <= CONFIG.lowTimeAt && !game.warnedLowTime) {
    game.warnedLowTime = true;
    audio.warn();
  }
  if (game.clockLeft <= 0) {
    game.clockLeft = 0;
    game.mode = 'over';
    game.overReason = 'time';
    audio.warn();
    return;
  }

  const keys = {
    thrust: keyDown(input, 'KeyW', 'ArrowUp'),
    left: keyDown(input, 'KeyA', 'ArrowLeft'),
    right: keyDown(input, 'KeyD', 'ArrowRight'),
    brake: keyDown(input, 'KeyS', 'ArrowDown'),
  };
  const { nearStation, nearGiant } = stepShip(game.ship, world, input, keys, dt);
  // A staged shot keeps its engine lit for the camera.
  if (game.stageThrust) game.ship.thrusting = true;
  game.refuelHint = nearStation || nearGiant;
  audio.setThrust(game.ship.thrusting);

  if (game.ship.fuel <= CONFIG.lowFuelAt && !game.warnedLowFuel) {
    game.warnedLowFuel = true;
    audio.warn();
  }
  if (game.ship.fuel <= 0 && !nearStation && !nearGiant) {
    const speed = Math.hypot(game.ship.vx, game.ship.vy);
    if (speed < 12) {
      game.mode = 'over';
      game.overReason = 'fuel';
      audio.warn();
      return;
    }
  }

  // Exhaust particles while thrusting.
  if (game.ship.thrusting) {
    const back = game.ship.angle + Math.PI;
    game.particles.push({
      x: game.ship.x + Math.cos(back) * 14,
      y: game.ship.y + Math.sin(back) * 14,
      vx: Math.cos(back) * 60 + (Math.random() - 0.5) * 30,
      vy: Math.sin(back) * 60 + (Math.random() - 0.5) * 30,
      life: 0.5, maxLife: 0.5, size: 2 + Math.random() * 2,
      color: '#fb923c',
    });
  }
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) game.particles.splice(i, 1);
  }

  // The scan in progress answers after its pulse (a staged shot holds it mid-pulse).
  if (game.scan.cooldown > 0) game.scan.cooldown -= dt;
  if (game.scan.active && game.scan.site && !game.holdScan) {
    game.scan.elapsed += dt;
    if (game.scan.elapsed >= CONFIG.scanSeconds) {
      const site = game.scan.site;
      game.scan.active = false;
      game.scan.site = null;
      finishScan(site);
    }
  }
  game.nearestSite = nearestUnscannedSite();

  // A click sets the autopilot; E (or a click on a site in range) scans.
  const click = input.consumeClick();
  if (click) {
    const scaleX = canvas.width / canvas.getBoundingClientRect().width;
    const scaleY = canvas.height / canvas.getBoundingClientRect().height;
    const wx = game.camera.x + (click.x * scaleX - CONFIG.viewWidth / 2);
    const wy = game.camera.y + (click.y * scaleY - CONFIG.viewHeight / 2);
    let clickedSite = null;
    for (const site of world.sites) {
      if (distance(wx, wy, site.x, site.y) < 34) { clickedSite = site; break; }
    }
    if (clickedSite && !clickedSite.scanned && distance(game.ship.x, game.ship.y, clickedSite.x, clickedSite.y) <= CONFIG.scanRange) {
      startScan(clickedSite);
    } else {
      game.ship.autopilot = { x: wx, y: wy };
    }
  }
  if (keyDown(input, 'KeyE') && game.nearestSite) startScan(game.nearestSite);

  if (game.banner) {
    game.bannerAge += dt;
    if (game.bannerAge > 3.2) game.banner = null;
  }

  // The camera chases the ship, eased.
  game.camera.x += (game.ship.x - game.camera.x) * Math.min(1, dt * 4);
  game.camera.y += (game.ship.y - game.camera.y) * Math.min(1, dt * 4);
}

function handleKeys() {
  if (keyDown(input, 'Enter') && game.mode === 'title') resetGame();
  if (keyDown(input, 'KeyR') && (game.mode === 'win' || game.mode === 'over')) resetGame();
  if (keyDown(input, 'KeyP') && (game.mode === 'playing' || game.mode === 'paused')) {
    game.mode = game.mode === 'playing' ? 'paused' : 'playing';
    audio.setThrust(false);
  }
  if (keyDown(input, 'KeyM')) {
    audio.muted = !audio.muted;
    if (audio.muted) audio.setThrust(false);
  }
  if (keyDown(input, 'Enter') && game.mode === 'win') resetGame();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  step(dt);
  render(ctx, game, game.time);
  requestAnimationFrame(frame);
}

// A staged shot (?shot=cover|scan|discovery|far) sets the scene deterministically
// for screenshots, then the game runs as normal from that state.
if (shotName) {
  game.mode = 'playing';
  stageShot(game, shotName);
  resetCamera();
  // Keep the camera exactly on the staged ship for the shot.
  game.camera.x = game.ship.x;
  game.camera.y = game.ship.y;
}

requestAnimationFrame(frame);
