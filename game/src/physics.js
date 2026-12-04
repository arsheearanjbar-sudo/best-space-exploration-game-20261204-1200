// Starfall Survey — physics.js
// The ship flies on inertia: thrust adds velocity, drag bleeds it, and the
// ship keeps drifting when the engines stop. Fuel is spent by thrust, brake
// and scan; the ship refuels only at the station or while scooping a giant.

import { CONFIG } from './config.js';

export function createShip(world) {
  return {
    // Parked beside the home station when a survey begins.
    x: world.station.x + 90,
    y: world.station.y + 40,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    fuel: CONFIG.fuelMax,
    thrusting: false,
    braking: false,
    autopilot: null, // { x, y } in world units, or null
  };
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clampSpeed(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CONFIG.maxSpeed) {
    ship.vx = (ship.vx / speed) * CONFIG.maxSpeed;
    ship.vy = (ship.vy / speed) * CONFIG.maxSpeed;
  }
}

export function stepShip(ship, world, input, keys, dt) {
  const { thrust, left, right, brake } = keys;
  ship.thrusting = false;
  ship.braking = false;

  // Autopilot steers itself until the pilot takes the stick back.
  if (ship.autopilot && (thrust || left || right || brake)) ship.autopilot = null;
  if (ship.autopilot) {
    const dx = ship.autopilot.x - ship.x;
    const dy = ship.autopilot.y - ship.y;
    const dist = Math.hypot(dx, dy);
    const target = Math.atan2(dy, dx);
    let diff = target - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = Math.max(-CONFIG.turnSpeed * dt, Math.min(CONFIG.turnSpeed * dt, diff));
    ship.angle += turn;
    const slow = dist < CONFIG.autopilotSlow ? dist / CONFIG.autopilotSlow : 1;
    if (dist > CONFIG.autopilotArrive && Math.abs(diff) < 0.6 && ship.fuel > 0) {
      const a = CONFIG.thrustAccel * slow;
      ship.vx += Math.cos(ship.angle) * a * dt;
      ship.vy += Math.sin(ship.angle) * a * dt;
      ship.fuel = Math.max(0, ship.fuel - CONFIG.thrustBurn * slow * dt);
      ship.thrusting = true;
    }
    if (dist <= CONFIG.autopilotArrive) ship.autopilot = null;
  } else {
    if (left) ship.angle -= CONFIG.turnSpeed * dt;
    if (right) ship.angle += CONFIG.turnSpeed * dt;
    if (thrust && ship.fuel > 0) {
      ship.vx += Math.cos(ship.angle) * CONFIG.thrustAccel * dt;
      ship.vy += Math.sin(ship.angle) * CONFIG.thrustAccel * dt;
      ship.fuel = Math.max(0, ship.fuel - CONFIG.thrustBurn * dt);
      ship.thrusting = true;
    }
    if (brake && ship.fuel > 0) {
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 1) {
        const cut = Math.min(speed, CONFIG.brakeAccel * dt);
        ship.vx -= (ship.vx / speed) * cut;
        ship.vy -= (ship.vy / speed) * cut;
        ship.fuel = Math.max(0, ship.fuel - CONFIG.brakeBurn * dt);
        ship.braking = true;
      }
    }
  }

  // Drag, then move, then keep the ship inside the sector.
  const dragFactor = Math.max(0, 1 - CONFIG.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  clampSpeed(ship);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < CONFIG.shipRadius) { ship.x = CONFIG.shipRadius; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > CONFIG.worldWidth - CONFIG.shipRadius) { ship.x = CONFIG.worldWidth - CONFIG.shipRadius; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < CONFIG.shipRadius) { ship.y = CONFIG.shipRadius; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > CONFIG.worldHeight - CONFIG.shipRadius) { ship.y = CONFIG.worldHeight - CONFIG.shipRadius; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Planets are solid: slide around them instead of passing through.
  const bodies = [...world.planets, world.gasGiant, world.star];
  for (const body of bodies) {
    const d = distance(ship.x, ship.y, body.x, body.y);
    const min = body.radius + CONFIG.shipRadius + 4;
    if (d < min && d > 0.01) {
      const push = (min - d) / d;
      ship.x += (ship.x - body.x) * push;
      ship.y += (ship.y - body.y) * push;
      const nx = (ship.x - body.x) / min;
      const ny = (ship.y - body.y) / min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= into * nx * 1.4;
        ship.vy -= into * ny * 1.4;
      }
    }
  }

  // Refuel at the station, or by scooping the giant's upper air.
  const nearStation = distance(ship.x, ship.y, world.station.x, world.station.y) < world.station.radius + 70;
  const nearGiant = distance(ship.x, ship.y, world.gasGiant.x, world.gasGiant.y) < world.gasGiant.radius + 90;
  if (nearStation || nearGiant) {
    ship.fuel = Math.min(CONFIG.fuelMax, ship.fuel + CONFIG.refuelRate * dt);
  }
  return { nearStation, nearGiant };
}
