// Starfall Survey — config.js
// Every tunable number of the game lives here, so a balance change is one edit.

export const CONFIG = {
  // Canvas the game draws into.
  viewWidth: 1280,
  viewHeight: 720,

  // The sector the ship flies in.
  worldWidth: 5200,
  worldHeight: 3600,
  worldSeed: 7,

  // The ship.
  shipRadius: 14,
  thrustAccel: 260, // world units per second squared
  turnSpeed: 3.4, // radians per second
  drag: 0.12, // velocity lost per second while coasting
  maxSpeed: 430,
  brakeAccel: 300,

  // Fuel: the resource every route spends.
  fuelMax: 100,
  thrustBurn: 3.4, // per second of full thrust
  brakeBurn: 1.6, // per second of braking
  scanCost: 2, // fuel a scan spends
  refuelRate: 14, // per second while docked at a station or scooping
  lowFuelAt: 25, // the gauge turns amber below this

  // The mission clock: a survey has one window.
  missionSeconds: 720, // 12:00 on the clock
  lowTimeAt: 120, // the clock turns red below this

  // Scanning.
  scanRange: 270, // world units from the ship
  scanSeconds: 1.2, // how long a scan pulse takes to answer
  scanCooldown: 0.6,

  // What a survey pays.
  anomalyCredit: 40,
  mineralCredit: 25,
  derelictCredit: 30,
  ruinCredit: 60,
  anomaliesToWin: 6,

  // Autopilot: click a point and the ship flies there itself.
  autopilotArrive: 26, // world units from the target where it stops
  autopilotSlow: 180, // slow down inside this distance

  // Colours of the fiction.
  colors: {
    spaceTop: '#040614',
    spaceBottom: '#0a1030',
    hudPanel: 'rgba(6, 14, 34, 0.78)',
    hudLine: 'rgba(120, 190, 255, 0.55)',
    hudText: '#cfe8ff',
    hudDim: '#7fa3c9',
    fuelGood: '#4ade80',
    fuelLow: '#fbbf24',
    fuelEmpty: '#f87171',
    credit: '#facc15',
    anomaly: '#e879f9',
    scanRing: '#67e8f9',
    banner: '#fde68a',
    danger: '#f87171',
  },
};
