// EMBERLINE — physics.js
// The ship: thrust with inertia, gentle drag, gravity wells you can ride,
// and the slingshot — a fast pass close to a heavy body that pays fuel back.

import { SHIP, FUEL, CANVAS_W, CANVAS_H } from './config.js';
import { dist } from './world.js';

// Gravity bodies: the star plus every site with a gravity value.
export function gravityBodies(system) {
  const bodies = [{ x: 640, y: 360, r: 48, gravity: 220, id: 'star' }];
  for (const site of system.sites) {
    if (site.gravity > 0) {
      bodies.push({ x: site.x, y: site.y, r: site.r, gravity: site.gravity, id: site.id });
    }
  }
  return bodies;
}

// Pull the ship toward each body inside its well (falloff with distance).
export function applyGravity(ship, system, dt) {
  for (const body of gravityBodies(system)) {
    const d = dist(ship.x, ship.y, body.x, body.y);
    const well = body.r + 200;
    if (d > body.r + 6 && d < well) {
      const pull = (body.gravity * (1 - d / well)) / Math.max(d, 40);
      const nx = (body.x - ship.x) / d;
      const ny = (body.y - ship.y) / d;
      ship.vx += nx * pull * dt * 60;
      ship.vy += ny * pull * dt * 60;
    }
  }
}

// One physics step: thrust, gravity, drag, speed cap, then move and clamp
// to the map with a soft bounce. Returns events the main loop should log.
export function stepShip(ship, input, system, dt, navUplink) {
  const events = [];
  const maxSpeed = SHIP.maxSpeed * (navUplink ? SHIP.navBonus : 1);

  // Thrust: keys or a held mouse click steering toward the pointer.
  let ax = 0;
  let ay = 0;
  if (input.up) ay -= 1;
  if (input.down) ay += 1;
  if (input.left) ax -= 1;
  if (input.right) ax += 1;
  if (input.mouseDown && input.mouseX !== null) {
    const dx = input.mouseX - ship.x;
    const dy = input.mouseY - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 24) {
      ax += dx / d;
      ay += dy / d;
    }
  }
  const mag = Math.hypot(ax, ay);
  ship.thrusting = mag > 0 && ship.fuel > 0;
  if (ship.thrusting) {
    ax /= mag;
    ay /= mag;
    ship.vx += ax * SHIP.thrustAccel * dt;
    ship.vy += ay * SHIP.thrustAccel * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL.thrustPerSec * dt);
  }

  applyGravity(ship, system, dt);

  // Drag: a slow bleed so a burn ends in a long, readable drift.
  const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;

  // Speed cap.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Soft bounce off the map edges.
  const m = 14;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.6; }
  if (ship.x > CANVAS_W - m) { ship.x = CANVAS_W - m; ship.vx = -Math.abs(ship.vx) * 0.6; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.6; }
  if (ship.y > CANVAS_H - m) { ship.y = CANVAS_H - m; ship.vy = -Math.abs(ship.vy) * 0.6; }

  // Slingshot: a fast pass (speed > 180) inside a body's close band.
  if (!ship.slingshotDone) {
    for (const body of gravityBodies(system)) {
      const d = dist(ship.x, ship.y, body.x, body.y);
      if (d < body.r + 90 && speed > 180) {
        ship.slingshotDone = true;
        ship.fuel = Math.min(FUEL.max, ship.fuel + FUEL.slingshotRefund);
        events.push({ type: 'slingshot', body: body.id });
        break;
      }
    }
  }
  return events;
}

// The ship's heading, from its velocity (or its last heading when drifting).
export function shipAngle(ship) {
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 12) return Math.atan2(ship.vy, ship.vx);
  return ship.angle ?? -Math.PI / 2;
}

// Is the ship close enough to a site to survey it?
export function inSurveyRange(ship, site) {
  return dist(ship.x, ship.y, site.x, site.y) < site.r + 30;
}

// Is the ship docked at Emberport (slow, close)?
export function isDocked(ship, port) {
  const speed = Math.hypot(ship.vx, ship.vy);
  return dist(ship.x, ship.y, port.x, port.y) < port.r + 24 && speed < 60;
}
