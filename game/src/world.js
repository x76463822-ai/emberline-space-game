// EMBERLINE — world.js
// The Ember Belt: one star, twelve named sites, and the rules that tie
// discoveries to the next move. Positions are fixed by hand (not random)
// so the map reads the same every run and every screenshot is composed.

import { CANVAS_W, CANVAS_H, WORLD_SEED } from './config.js';
import { mulberry32 } from './random.js';

// The star at the middle of the map.
export const STAR = { x: 640, y: 360, r: 48, name: 'Ember Prime' };

// kind: how render.js draws the site; gravity: 0 means no pull.
// yield: resources granted on survey. hidden: not drawn until revealed.
const SITE_DEFS = [
  { id: 'emberport', name: 'Emberport', kind: 'port', x: 540, y: 450, r: 26, gravity: 0,
    yield: {}, blurb: 'Home port. Dock here (E) to end the run, refuel while docked.' },
  { id: 'furnace', name: 'Furnace Moon', kind: 'lava', x: 290, y: 190, r: 30, gravity: 60,
    yield: { ALLOY: 14 }, blurb: 'A lava moon. Alloy veins crackle under the crust.' },
  { id: 'halcyon', name: 'Halcyon Ring', kind: 'ringed', x: 960, y: 170, r: 64, gravity: 130,
    yield: { HE3: 18 }, blurb: 'A ringed giant. He-3 scoops clean from its upper bands.' },
  { id: 'pale', name: 'Pale Comet', kind: 'comet', x: 1100, y: 470, r: 22, gravity: 0,
    yield: { ICE: 16 }, blurb: 'A frozen comet, trailing pale ice dust.' },
  { id: 'kestrel', name: 'Wreck of the Kestrel', kind: 'wreck', x: 830, y: 580, r: 30, gravity: 0,
    yield: { ALLOY: 18 }, blurb: 'A dead survey ship. Its log names a hidden fuel cache.' },
  { id: 'geode', name: 'Geode Rock', kind: 'geode', x: 170, y: 540, r: 26, gravity: 40,
    yield: { XENO: 12 }, blurb: 'A split asteroid, glittering with xenocrystal.' },
  { id: 'beacons', name: 'Twin Beacons', kind: 'beacons', x: 640, y: 110, r: 24, gravity: 0,
    yield: { HE3: 6 }, blurb: 'Twin nav beacons. Survey them to unlock the nav uplink.' },
  { id: 'shallows', name: 'The Shallows', kind: 'nebula', x: 140, y: 320, r: 44, gravity: 0,
    yield: { XENO: 20 }, blurb: 'A dark reef nebula. Rich in xenocrystal, hard to read.' },
  { id: 'twilight', name: 'Twilight World', kind: 'twilight', x: 1130, y: 300, r: 34, gravity: 80,
    yield: { ICE: 12, HE3: 10 }, blurb: 'Tidally locked: one face burns, one face freezes.' },
  { id: 'anomaly', name: 'Anomaly Nine', kind: 'anomaly', x: 400, y: 620, r: 24, gravity: 0,
    yield: {}, blurb: 'A signal that should not exist. Something answers.' },
  { id: 'cache', name: 'Fuel Cache Alpha', kind: 'cache', x: 1010, y: 640, r: 22, gravity: 0,
    yield: {}, hidden: true, blurb: 'A buried fuel cache. +40 fuel when surveyed.' },
  { id: 'stormeye', name: "Storm's Eye", kind: 'stormeye', x: 180, y: 130, r: 30, gravity: 0,
    yield: { XENO: 16, HE3: 12 }, blurb: 'The last survey point before the storm front.' },
];

// The anomaly's three possible answers, rolled from the run seed.
export const ANOMALY_EVENTS = [
  { id: 'gift', text: 'Anomaly Nine answers with a gift cache', yield: { XENO: 10, ICE: 8 } },
  { id: 'fuel', text: 'Anomaly Nine vents fuel vapour — +15 fuel', yield: {}, fuel: 15 },
  { id: 'surge', text: 'Anomaly Nine surges — the storm jumps 20s closer', yield: {}, stormJump: 20 },
];

// Build a fresh system: sites with run state, plus the decorative starfield.
export function buildSystem(seed = WORLD_SEED) {
  const rng = mulberry32(seed);
  const sites = SITE_DEFS.map((def) => ({
    ...def,
    yield: { ...def.yield },
    surveyed: false,
    scanned: false,
    revealed: !def.hidden,
    pulse: rng() * Math.PI * 2,
  }));
  // Three parallax star layers: far (dim, small), mid, near (bright, some cross-flare).
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const count = [150, 90, 40][layer];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rng() * CANVAS_W,
        y: rng() * CANVAS_H,
        r: [0.7, 1.1, 1.8][layer] + rng() * 0.7,
        a: [0.35, 0.6, 0.95][layer],
        tw: rng() * Math.PI * 2,
        flare: layer === 2 && rng() < 0.25,
      });
    }
  }
  return { sites, stars, seed };
}

// Find a site by id.
export function siteById(system, id) {
  return system.sites.find((s) => s.id === id);
}

// Sites the player can see: revealed ones, plus the cache once the wreck is read.
export function visibleSites(system) {
  return system.sites.filter((s) => s.revealed);
}

// Distance between two points.
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// How far a site is from the ship, rounded, for its label.
export function siteDistance(ship, site) {
  return Math.round(dist(ship.x, ship.y, site.x, site.y));
}
