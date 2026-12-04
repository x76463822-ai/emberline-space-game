// EMBERLINE — config.js
// Every tuning number and colour in one place, so the balance and the look
// can be read (and changed) without hunting through the game code.

export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const WORLD_SEED = 20261204;

// --- ship ---
export const SHIP = {
  startX: 540,
  startY: 512, // just outside Emberport's survey range: the first survey is earned
  thrustAccel: 150, // px per second^2 while a thrust key is held
  maxSpeed: 265, // px per second, before the nav-uplink bonus
  navBonus: 1.4, // speed multiplier once Twin Beacons is surveyed
  drag: 0.12, // gentle space drag per second, keeps drift readable
  radius: 12,
  turnRate: 0, // the sail always points along its velocity; no turning stat
};

// --- fuel ---
export const FUEL = {
  start: 100,
  max: 100,
  thrustPerSec: 4.5, // fuel burned per second of thrust
  scanCost: 2, // fuel per scan pulse
  cacheBonus: 40, // fuel from Fuel Cache Alpha
  dockRate: 3, // fuel per second regained while docked at Emberport
  slingshotRefund: 3, // fuel saved by a gravity slingshot
};

// --- storm ---
export const STORM = {
  durationSec: 360, // seconds from the edge to the centre
  startRadius: 950, // the storm wall starts outside the whole map
  warnBand: 70, // px inside the wall where the warning shows
  graceSec: 3, // seconds outside the wall before the run is lost
};

// --- scan ---
export const SCAN = {
  range: 300, // px the pulse reaches
  revealRange: 130, // px: a site this close is named even without a scan
  cooldownSec: 1.2,
  pulseSec: 0.9, // how long the ring takes to expand
};

// --- resources ---
export const RESOURCES = ['HE3', 'ICE', 'ALLOY', 'XENO'];
export const RESOURCE_LABELS = {
  HE3: 'He-3',
  ICE: 'ICE',
  ALLOY: 'ALLOY',
  XENO: 'XENO',
};
export const RESOURCE_COLORS = {
  HE3: '#ffd166',
  ICE: '#7dd3fc',
  ALLOY: '#f0abfc',
  XENO: '#5eead4',
};

// --- scoring ---
export const SCORE = {
  perSite: 100,
  perResource: 5,
  perFuel: 2,
  perSecondLeft: 1, // time bonus on a full survey
};

// --- palette: deep indigo space, amber + cyan as the two lead colours ---
export const PALETTE = {
  spaceTop: '#05070f',
  spaceBottom: '#0a1024',
  star: '#fff7e0',
  amber: '#ffb454',
  amberDeep: '#ff7a1a',
  cyan: '#67e8f9',
  cyanDeep: '#0ea5b7',
  white: '#f8fafc',
  dim: '#94a3b8',
  faint: '#475569',
  panel: 'rgba(5, 10, 24, 0.78)',
  panelEdge: 'rgba(148, 163, 184, 0.35)',
  storm: '#ff3b30',
  stormGlow: 'rgba(255, 59, 48, 0.55)',
  good: '#4ade80',
  danger: '#f87171',
};

// --- nebulae: three soft colour washes, seeded positions ---
export const NEBULAE = [
  { x: 0.16, y: 0.22, r: 300, color: 'rgba(124, 58, 237, 0.20)' },
  { x: 0.84, y: 0.30, r: 280, color: 'rgba(14, 165, 183, 0.16)' },
  { x: 0.62, y: 0.82, r: 320, color: 'rgba(255, 122, 26, 0.13)' },
  { x: 0.30, y: 0.78, r: 240, color: 'rgba(124, 58, 237, 0.12)' },
];

// --- achievements: id, name, one-line description ---
export const FEATS = [
  { id: 'first', name: 'FIRST LIGHT', desc: 'Survey your first site' },
  { id: 'slingshot', name: 'SLINGSHOT', desc: 'Ride a gravity assist' },
  { id: 'wreck', name: 'WRECK DIVER', desc: 'Survey the Wreck of the Kestrel' },
  { id: 'beacons', name: 'WAYFINDER', desc: 'Survey Twin Beacons, unlock the nav uplink' },
  { id: 'stormeye', name: "STORM'S EDGE", desc: 'Survey the Storm\'s Eye' },
  { id: 'full', name: 'FULL CHART', desc: 'Survey all 12 sites' },
  { id: 'saver', name: 'FUEL SAVER', desc: 'Finish with 50+ fuel' },
  { id: 'calm', name: 'STEADY HAND', desc: 'Finish without ever touching the storm wall' },
];
