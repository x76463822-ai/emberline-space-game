// EMBERLINE — shots.js
// The ?shot= demo states: title / cruise / scan / complete. Each one sets
// up a real game state and renders through the exact same drawScene the
// player sees — no mock canvas, no composited image. The simulation is
// frozen after setup so a screenshot is deterministic.

import { FUEL } from './config.js';
import { siteById } from './world.js';
import { addLog, unlockFeat } from './log.js';
import { computeScore } from './render.js';

// Mark a list of sites surveyed and pay their yields into the state.
function presetSurveys(state, ids) {
  for (const id of ids) {
    const site = siteById(state.system, id);
    if (!site) continue;
    site.surveyed = true;
    site.scanned = true;
    site.revealed = true;
    for (const [key, amount] of Object.entries(site.yield)) {
      state.resources[key] = Math.min(99, (state.resources[key] || 0) + amount);
    }
    state.surveyedCount += 1;
  }
}

function presetLog(state, lines) {
  for (const text of lines) addLog(state, text);
}

// The title screen: a fresh run waiting to launch.
function shotTitle(state) {
  state.screen = 'menu';
}

// Cruise: mid-run, ship burning past Halcyon Ring with a scan ring out,
// five sites charted, the log full, fuel at 68, storm at 4:00 left.
function shotCruise(state) {
  state.screen = 'playing';
  presetSurveys(state, ['furnace', 'halcyon', 'pale', 'geode', 'beacons']);
  state.navUplink = true;
  state.ship.x = 880;
  state.ship.y = 235;
  state.ship.vx = 170;
  state.ship.vy = -30;
  state.ship.thrusting = true;
  state.ship.fuel = 68;
  state.stormElapsed = 120;
  state.elapsed = 121;
  // A visible engine trail behind the ship, as if it just burned in.
  state.trail = [];
  for (let i = 0; i < 26; i++) {
    state.trail.push({ x: 880 - i * 7, y: 235 + i * 1.2 });
  }
  state.pulses.push({ x: 880, y: 235, r: 230, max: 300, t: 0.65 });
  presetLog(state, [
    'Twin Beacons — NAV UPLINK online',
    'Geode Rock — XENO +12',
    'Pale Comet — ICE +16',
    'Halcyon Ring — He-3 +18',
    'Furnace Moon — ALLOY +14',
  ]);
}

// Scan: the pulse is hitting the Wreck of the Kestrel and the discovery
// card is up, with the wreck's story line in the log.
function shotScan(state) {
  state.screen = 'playing';
  presetSurveys(state, ['furnace', 'halcyon', 'beacons']);
  state.navUplink = true;
  state.ship.x = 760;
  state.ship.y = 520;
  state.ship.vx = 60;
  state.ship.vy = 20;
  state.ship.thrusting = true;
  state.ship.fuel = 74;
  state.stormElapsed = 150;
  state.elapsed = 151;
  const wreck = siteById(state.system, 'kestrel');
  state.pulses.push({ x: 760, y: 520, r: 150, max: 300, t: 0.45 });
  state.card = {
    site: wreck,
    line: 'ALLOY +18 · log recovered — a fuel cache is buried nearby',
    t: 0.4,
  };
  wreck.surveyed = true;
  wreck.scanned = true;
  state.surveyedCount += 1;
  for (const [key, amount] of Object.entries(wreck.yield)) {
    state.resources[key] = Math.min(99, (state.resources[key] || 0) + amount);
  }
  siteById(state.system, 'cache').revealed = true;
  unlockFeat(state, 'wreck');
  presetLog(state, [
    'Wreck of the Kestrel — ALLOY +18',
    'FEAT — WRECK DIVER',
    'Kestrel log: "cache buried at 1010, 640"',
    'Twin Beacons — NAV UPLINK online',
    'Halcyon Ring — He-3 +18',
  ]);
}

// Complete: the full chart, 12/12, rank S, all eight achievements.
function shotComplete(state) {
  state.screen = 'over';
  presetSurveys(state, [
    'emberport', 'furnace', 'halcyon', 'pale', 'kestrel', 'geode',
    'beacons', 'shallows', 'twilight', 'anomaly', 'cache', 'stormeye',
  ]);
  state.navUplink = true;
  state.ship.x = 180;
  state.ship.y = 130;
  state.ship.fuel = 57;
  state.stormElapsed = 298;
  state.elapsed = 298;
  state.resources = { HE3: 64, ICE: 52, ALLOY: 45, XENO: 58 };
  for (const id of ['first', 'slingshot', 'wreck', 'beacons', 'stormeye', 'full', 'saver', 'calm']) {
    unlockFeat(state, id);
  }
  presetLog(state, [
    "Storm's Eye — XENO +16, He-3 +12",
    'Fuel Cache Alpha — FUEL +40',
    'Anomaly Nine — a gift cache',
    'Twin Beacons — NAV UPLINK online',
    'Wreck of the Kestrel — ALLOY +18',
  ]);
  const { score, rank, totalResources } = computeScore(state, 'complete');
  state.over = {
    ending: 'complete',
    subtitle: 'All twelve sites charted — the Ember Belt is mapped before the storm.',
    rank,
    score,
    surveyed: 12,
    totalResources,
    fuel: state.ship.fuel,
    timeUsed: '4:58',
    newBest: true,
  };
}

const SHOTS = { title: shotTitle, cruise: shotCruise, scan: shotScan, complete: shotComplete };

// Apply a demo state by name. Returns true when the name was known.
export function applyShot(state, name) {
  const fn = SHOTS[name];
  if (!fn) return false;
  fn(state);
  state.frozen = true;
  return true;
}

export function shotNames() {
  return Object.keys(SHOTS);
}
