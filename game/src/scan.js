// EMBERLINE — scan.js
// The scan pulse: one press sends a ring out from the ship. Sites inside
// the ring are revealed by name and yield; flying onto a site surveys it,
// pays its resources, and can change what happens next.

import { SCAN, FUEL } from './config.js';
import { dist, siteById, ANOMALY_EVENTS } from './world.js';
import { inSurveyRange } from './physics.js';
import { pickOne } from './random.js';

// Fire a scan pulse if the cooldown has passed and fuel remains.
// Returns the pulse object, or null when the scan could not fire.
export function fireScan(state) {
  if (state.scanCooldown > 0) return null;
  if (state.ship.fuel < FUEL.scanCost) return null;
  state.ship.fuel -= FUEL.scanCost;
  state.scanCooldown = SCAN.cooldownSec;
  const pulse = { x: state.ship.x, y: state.ship.y, r: 0, max: SCAN.range, t: 0 };
  state.pulses.push(pulse);
  return pulse;
}

// Grow pulses; when a pulse's ring passes a site, mark it scanned.
export function stepPulses(state, dt) {
  for (const pulse of state.pulses) {
    pulse.t += dt;
    pulse.r = (pulse.t / SCAN.pulseSec) * pulse.max;
    for (const site of state.system.sites) {
      if (!site.revealed || site.scanned || site.surveyed) continue;
      const d = dist(pulse.x, pulse.y, site.x, site.y);
      if (Math.abs(d - pulse.r) < 26) {
        site.scanned = true;
        state.newlyScanned.push(site);
      }
    }
  }
  state.pulses = state.pulses.filter((p) => p.t < SCAN.pulseSec + 0.25);
}

// Check every site for a survey: the ship flying into its range.
// Returns a list of survey results for the main loop to log and score.
export function checkSurveys(state) {
  const results = [];
  for (const site of state.system.sites) {
    if (!site.revealed || site.surveyed) continue;
    if (!inSurveyRange(state.ship, site)) continue;
    site.surveyed = true;
    site.scanned = true;
    const result = { site, yield: { ...site.yield }, fuel: 0, stormJump: 0, special: null };
    if (site.id === 'cache') {
      result.fuel = FUEL.cacheBonus;
      result.special = 'fuel-cache';
    }
    if (site.id === 'beacons') {
      state.navUplink = true;
      result.special = 'nav-uplink';
    }
    if (site.id === 'kestrel') {
      const cache = siteById(state.system, 'cache');
      cache.revealed = true;
      result.special = 'cache-revealed';
    }
    if (site.id === 'anomaly') {
      const event = pickOne(state.rng, ANOMALY_EVENTS);
      result.yield = { ...event.yield };
      result.fuel = event.fuel || 0;
      result.stormJump = event.stormJump || 0;
      result.special = 'anomaly';
      result.eventText = event.text;
    }
    results.push(result);
  }
  return results;
}

// Apply a survey result to the run: resources, fuel, storm, counts.
export function applySurveyResult(state, result) {
  for (const [key, amount] of Object.entries(result.yield)) {
    state.resources[key] = Math.min(99, (state.resources[key] || 0) + amount);
  }
  if (result.fuel) {
    state.ship.fuel = Math.min(FUEL.max, state.ship.fuel + result.fuel);
  }
  if (result.stormJump) {
    state.stormElapsed += result.stormJump;
  }
  state.surveyedCount += 1;
}

// How many sites are surveyed out of the twelve.
export function surveyProgress(state) {
  return { done: state.surveyedCount, total: state.system.sites.length };
}
