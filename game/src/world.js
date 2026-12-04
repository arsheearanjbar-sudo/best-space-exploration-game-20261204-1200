// Starfall Survey — world.js
// Builds the Vela Drift sector from a seed: one star, six planets on their
// orbits, ten survey sites, an asteroid belt and the nebulae that colour it.
// Nothing here is random at play time — the same seed is the same sector.

import { CONFIG } from './config.js';
import { mulberry32, range, pick } from './random.js';

const PLANET_TYPES = [
  { kind: 'rocky', base: '#b45309', light: '#f59e0b', dark: '#451a03' },
  { kind: 'gas', base: '#c2703d', light: '#fcd34d', dark: '#7c2d12' },
  { kind: 'ice', base: '#7dd3fc', light: '#e0f2fe', dark: '#0c4a6e' },
  { kind: 'ember', base: '#dc2626', light: '#fca5a5', dark: '#450a0a' },
  { kind: 'verdant', base: '#16a34a', light: '#86efac', dark: '#052e16' },
  { kind: 'violet', base: '#7c3aed', light: '#c4b5fd', dark: '#2e1065' },
];

const SITE_DEFS = [
  { id: 'anomaly-1', kind: 'anomaly', name: 'The Choir Stones', text: 'Six stones hum one note each. Together they play a chord no one wrote.' },
  { id: 'anomaly-2', kind: 'anomaly', name: 'Glass Rain', text: 'Frozen rain hangs in a perfect ring, lit from inside by its own weather.' },
  { id: 'anomaly-3', kind: 'anomaly', name: 'The Long Echo', text: 'A signal arrives 40 years late and still answers to its own name.' },
  { id: 'anomaly-4', kind: 'anomaly', name: 'Hollow Moon', text: 'The moon rings like a bell when the dust hits it. It should not ring.' },
  { id: 'anomaly-5', kind: 'anomaly', name: 'Cartographer’s Ghost', text: 'A star chart of a system that was never here, drawn in light.' },
  { id: 'anomaly-6', kind: 'anomaly', name: 'The Quiet Garden', text: 'Plants grow in vacuum here, slowly, in rows, facing the sun.' },
  { id: 'mineral-1', kind: 'mineral', name: 'Palladium Field', text: 'Rich ore, easy scoop. The claim buoy is dead; the ore is not.' },
  { id: 'mineral-2', kind: 'mineral', name: 'Helium Drift', text: 'A slow river of helium-3 between the orbits. Worth the detour.' },
  { id: 'derelict-1', kind: 'derelict', name: 'ISV Meridian', text: 'A survey ship, cold for eleven years. Her log ends mid-sentence.' },
  { id: 'ruin-1', kind: 'ruin', name: 'The First Beacon', text: 'Older than any chart. It still points at home, wherever home was.' },
];

export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const cx = CONFIG.worldWidth / 2;
  const cy = CONFIG.worldHeight / 2;

  // The star everything orbits.
  const star = { x: cx, y: cy, radius: 150, name: 'Vela Prime' };

  // Six planets, each on its own orbit with its own look.
  const planets = [];
  const orbitRadii = [430, 640, 880, 1150, 1450, 1780];
  const shuffled = [...PLANET_TYPES].sort(() => rng() - 0.5);
  for (let i = 0; i < 6; i++) {
    const type = shuffled[i];
    const angle = rng() * Math.PI * 2;
    const orbit = orbitRadii[i];
    planets.push({
      name: pick(rng, ['Kestrel', 'Tarn', 'Ivo', 'Sable', 'Mira', 'Ostro', 'Venn', 'Lark']) + '-' + (i + 1),
      kind: type.kind,
      base: type.base,
      light: type.light,
      dark: type.dark,
      orbit,
      angle,
      radius: Math.round(range(rng, 42, 92)),
      speed: range(rng, 0.008, 0.02) * (rng() > 0.5 ? 1 : -1),
      ringed: i === 2 || i === 4,
      x: cx + Math.cos(angle) * orbit,
      y: cy + Math.sin(angle) * orbit,
    });
  }

  // The gas giant doubles as a refuelling stop.
  const gasGiant = {
    name: 'Goliath',
    kind: 'gas',
    base: '#d97706',
    light: '#fde68a',
    dark: '#451a03',
    orbit: 2050,
    angle: rng() * Math.PI * 2,
    radius: 120,
    speed: 0.006,
    ringed: true,
    x: 0,
    y: 0,
  };
  gasGiant.x = cx + Math.cos(gasGiant.angle) * gasGiant.orbit;
  gasGiant.y = cy + Math.sin(gasGiant.angle) * gasGiant.orbit;

  // Ten survey sites: six anomalies to win, plus paying stops.
  const sites = SITE_DEFS.map((def, i) => {
    const angle = (i / SITE_DEFS.length) * Math.PI * 2 + rng() * 0.5;
    const dist = range(rng, 520, 2100);
    return {
      ...def,
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      scanned: false,
      pulse: rng() * Math.PI * 2,
    };
  });

  // The home station, parked near the star: the only free refuel.
  const station = {
    name: 'Waystation Kestrel',
    x: cx + 260,
    y: cy - 190,
    radius: 46,
  };

  // An asteroid belt for texture and for the ship to thread through.
  const asteroids = [];
  for (let i = 0; i < 90; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = range(rng, 980, 1080);
    asteroids.push({
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist,
      radius: range(rng, 4, 13),
      spin: range(rng, 0, Math.PI * 2),
    });
  }

  // Five nebulae, painted as soft colour washes behind everything.
  const nebulae = [];
  const nebulaColors = ['#7c3aed', '#0ea5e9', '#db2777', '#059669', '#d97706'];
  for (let i = 0; i < 5; i++) {
    nebulae.push({
      x: range(rng, 300, CONFIG.worldWidth - 300),
      y: range(rng, 300, CONFIG.worldHeight - 300),
      radius: range(rng, 420, 760),
      color: nebulaColors[i % nebulaColors.length],
    });
  }

  // Three parallax star layers, fixed to the sky.
  const starLayers = [0.15, 0.35, 0.6].map((parallax, layer) => {
    const stars = [];
    const count = 90 - layer * 25;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * CONFIG.viewWidth * 1.4,
        y: rng() * CONFIG.viewHeight * 1.4,
        size: range(rng, 0.6, 1.6 + layer * 0.6),
        twinkle: rng() * Math.PI * 2,
      });
    }
    return { parallax, stars };
  });

  return { star, planets, gasGiant, sites, station, asteroids, nebulae, starLayers, centerX: cx, centerY: cy };
}

// Planets drift along their orbits; call once a frame with the elapsed time.
export function updateWorld(world, dt) {
  for (const p of world.planets) {
    p.angle += p.speed * dt;
    p.x = world.centerX + Math.cos(p.angle) * p.orbit;
    p.y = world.centerY + Math.sin(p.angle) * p.orbit;
  }
  const g = world.gasGiant;
  g.angle += g.speed * dt;
  g.x = world.centerX + Math.cos(g.angle) * g.orbit;
  g.y = world.centerY + Math.sin(g.angle) * g.orbit;
  for (const s of world.sites) s.pulse += dt * 1.6;
}
