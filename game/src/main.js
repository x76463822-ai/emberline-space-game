// EMBERLINE — main.js
// The game loop and the state machine: menu → playing ⇄ paused → over.
// It owns the run state, wires input to physics/scan/render/audio, and
// decides the three endings: full chart, safe return, lost to the storm.

import { CANVAS_W, CANVAS_H, WORLD_SEED, SHIP, FUEL, STORM, RESOURCE_LABELS } from './config.js';
import { mulberry32 } from './random.js';
import { buildSystem, siteById } from './world.js';
import { stepShip, isDocked } from './physics.js';
import { fireScan, stepPulses, checkSurveys, applySurveyResult } from './scan.js';
import { drawScene, computeScore, stormRadius } from './render.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { addLog, unlockFeat, addFloatText, stepFloats } from './log.js';
import { applyShot } from './shots.js';

const BEST_KEY = 'emberline-best-v1';

// A fresh run: ship at Emberport, full fuel, storm at the edge, log open.
export function newRun(seed) {
  const system = buildSystem(seed);
  return {
    system,
    rng: mulberry32(seed + 77),
    screen: 'menu', // menu | playing | paused | over
    ship: {
      x: SHIP.startX, y: SHIP.startY, vx: 0, vy: 0,
      angle: -Math.PI / 2, fuel: FUEL.start, thrusting: false,
      slingshotDone: false,
    },
    resources: { HE3: 0, ICE: 0, ALLOY: 0, XENO: 0 },
    surveyedCount: 0,
    trail: [], // recent ship positions, for the engine trail
    log: [],
    feats: new Set(),
    floats: [],
    pulses: [],
    newlyScanned: [],
    card: null,
    scanCooldown: 0,
    stormElapsed: 0,
    elapsed: 0,
    renderTime: 0,
    navUplink: false,
    frozen: false,
    stormTouched: false,
    over: null,
    best: loadBest(),
  };
}

function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveBest(state, score, rank) {
  const best = { score, rank, surveyed: state.surveyedCount };
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Private mode or file:// without storage: the run still counts.
  }
  state.best = best;
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function yieldLine(result) {
  const parts = [];
  for (const [key, amount] of Object.entries(result.yield)) {
    parts.push(`${RESOURCE_LABELS[key]} +${amount}`);
  }
  if (result.fuel) parts.push(`FUEL +${result.fuel}`);
  return parts.join(' · ') || 'charted';
}

// End the run with one of the three endings and fill the results screen.
function endRun(state, ending) {
  const { score, rank, totalResources } = computeScore(state, ending);
  const subtitle = ending === 'complete'
    ? 'All twelve sites charted — the Ember Belt is mapped before the storm.'
    : ending === 'return'
      ? 'You brought the survey home. The Belt keeps some secrets for next time.'
      : 'The storm wall caught the Sable. The chart is all that survives.';
  const newBest = !state.best || score > state.best.score;
  if (newBest && ending !== 'lost') saveBest(state, score, rank);
  if (ending === 'complete') unlockFeat(state, 'full');
  if (ending !== 'lost' && state.ship.fuel >= 50) unlockFeat(state, 'saver');
  if (ending !== 'lost' && !state.stormTouched) unlockFeat(state, 'calm');
  state.over = {
    ending, subtitle, rank, score,
    surveyed: state.surveyedCount,
    totalResources,
    fuel: state.ship.fuel,
    timeUsed: fmtTime(state.elapsed),
    newBest: newBest && ending !== 'lost',
  };
  state.screen = 'over';
}

// One survey, fully handled: resources, feats, card, log, float text.
function handleSurvey(state, result) {
  applySurveyResult(state, result);
  const site = result.site;
  const line = yieldLine(result);
  addLog(state, `${site.name} — ${line}`);
  addFloatText(state, site.x, site.y - site.r - 8, 'DISCOVERED', '#ffd166');
  addFloatText(state, site.x, site.y - site.r - 30, line, '#67e8f9');
  state.card = { site, line, t: 0 };
  state.audio.discoveryChime();
  if (state.surveyedCount === 1) unlockFeat(state, 'first');
  if (site.id === 'kestrel') {
    unlockFeat(state, 'wreck');
    addLog(state, 'Kestrel log: "cache buried at 1010, 640"', 'info');
  }
  if (site.id === 'beacons') {
    unlockFeat(state, 'beacons');
    addLog(state, 'NAV UPLINK online — cruise speed ×1.4', 'feat');
  }
  if (site.id === 'stormeye') unlockFeat(state, 'stormeye');
  if (site.id === 'cache') {
    addLog(state, 'Fuel Cache Alpha — tanks refilled +40', 'info');
    addLog(state, "Kestrel's crew would approve — the cache was theirs", 'info');
  }
  if (site.id === 'anomaly' && result.eventText) {
    addLog(state, result.eventText, 'warn');
  }
  if (state.surveyedCount >= 12) {
    endRun(state, 'complete');
  }
}

export function startGame() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number(params.get('seed')) || WORLD_SEED;
  const canvas = document.getElementById('game');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');

  let state = newRun(seed);
  const audio = createAudio();
  state.audio = audio;
  const { input, attach, consume } = createInput();
  attach(canvas);

  // Restart into a fresh run, keeping the audio engine and the best score.
  function resetRun() {
    state = newRun(seed);
    state.audio = audio;
  }

  const shot = params.get('shot');
  if (shot) {
    if (!applyShot(state, shot)) {
      console.warn(`unknown ?shot=${shot}`);
    }
  }

  let last = performance.now();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    state.renderTime += dt;

    // One-shot input, read before anything consumes it.
    const scanPressed = input.scanPressed;
    const pausePressed = input.pausePressed;
    const dockPressed = input.dockPressed;
    const mutePressed = input.mutePressed;
    const restartPressed = input.restartPressed;
    const startPressed = input.startPressed;
    const clicked = input.mouseDown;

    if (mutePressed) {
      const muted = audio.toggleMute();
      addLog(state, muted ? 'Sound muted (M)' : 'Sound on (M)');
    }

    if (state.screen === 'menu') {
      if (startPressed || clicked) {
        audio.ensure();
        state.screen = 'playing';
        addLog(state, 'Launched from Emberport — survey 12 sites before the storm');
      }
    } else if (state.screen === 'playing') {
      if (pausePressed) {
        state.screen = 'paused';
      } else if (!state.frozen) {
        state.elapsed += dt;
        state.stormElapsed += dt;
        if (state.scanCooldown > 0) state.scanCooldown -= dt;
        if (state.card) state.card.t += dt;

        const events = stepShip(state.ship, input, state.system, dt, state.navUplink);
        // Record the trail behind the ship (newest last, capped).
        state.trail.push({ x: state.ship.x, y: state.ship.y });
        if (state.trail.length > 26) state.trail.shift();
        for (const e of events) {
          if (e.type === 'slingshot') {
            unlockFeat(state, 'slingshot');
            addLog(state, 'SLINGSHOT — gravity assist, +3 fuel', 'feat');
            audio.featChime();
            addFloatText(state, state.ship.x, state.ship.y - 24, 'SLINGSHOT +3 FUEL', '#67e8f9');
          }
        }

        if (scanPressed) {
          const pulse = fireScan(state);
          if (pulse) audio.scanPing();
        }
        stepPulses(state, dt);
        for (const site of state.newlyScanned) {
          addLog(state, `Scanned: ${site.name} — ${yieldLine({ yield: site.yield })}`);
        }
        state.newlyScanned = [];

        const surveys = checkSurveys(state);
        for (const result of surveys) handleSurvey(state, result);
        stepFloats(state, dt);

        // Docked at Emberport: refuel, and E ends the run as a safe return.
        const port = siteById(state.system, 'emberport');
        if (isDocked(state.ship, port)) {
          state.ship.fuel = Math.min(FUEL.max, state.ship.fuel + FUEL.dockRate * dt);
          if (dockPressed && state.surveyedCount > 0) {
            audio.dockClunk();
            endRun(state, 'return');
          }
        } else if (dockPressed && state.surveyedCount === 0) {
          addLog(state, 'Dock at Emberport (E) after surveying at least one site', 'warn');
        }

        // Storm: touching the wall marks the run; staying out ends it.
        const radius = stormRadius(state);
        const shipDist = Math.hypot(state.ship.x - 640, state.ship.y - 360);
        if (shipDist > radius - 10) state.stormTouched = true;
        if (shipDist > radius) {
          state.stormGrace = (state.stormGrace || 0) + dt;
          if (state.stormGrace > STORM.graceSec) endRun(state, 'lost');
        } else {
          state.stormGrace = 0;
        }

        // Fuel out: drift on, then the run is lost.
        if (state.ship.fuel <= 0 && !state.fuelOut) {
          state.fuelOut = true;
          addLog(state, 'FUEL EMPTY — drifting. Call it in, or coast to Emberport', 'warn');
        }
        if (state.fuelOut && state.ship.fuel <= 0 && isDocked(state.ship, port)) {
          endRun(state, 'return');
        }

        // Storm alarm in the last minute.
        if (STORM.durationSec - state.stormElapsed < 60) {
          audio.alarmTimer += dt;
          if (audio.alarmTimer > 2) {
            audio.alarmTimer = 0;
            audio.stormAlarm();
          }
        }

        audio.setEngine(state.ship.thrusting, Math.min(1, Math.hypot(state.ship.vx, state.ship.vy) / 260));
      }
    } else if (state.screen === 'paused') {
      if (pausePressed) state.screen = 'playing';
      if (restartPressed) { resetRun(); state.screen = 'playing'; }
    } else if (state.screen === 'over') {
      if (restartPressed) { resetRun(); state.screen = 'playing'; }
    }

    if (restartPressed && state.screen === 'playing') {
      resetRun();
      state.screen = 'playing';
    }

    consume();
    drawScene(ctx, state);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

startGame();
