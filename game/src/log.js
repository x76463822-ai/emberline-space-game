// EMBERLINE — log.js
// The discovery log (right-hand panel) and the eight achievements.
// Log lines are short on purpose: at contact-sheet size, a long sentence
// is unreadable, a short one still lands.

import { FEATS } from './config.js';

// Add a line to the discovery log. Keeps the last 40; the panel shows 5.
export function addLog(state, text, kind = 'info') {
  const t = Math.max(0, Math.floor(state.elapsed));
  const mm = String(Math.floor(t / 60)).padStart(2, '0');
  const ss = String(t % 60).padStart(2, '0');
  state.log.push({ time: `${mm}:${ss}`, text, kind });
  if (state.log.length > 40) state.log.shift();
}

// Unlock an achievement once; returns it when it is new, else null.
export function unlockFeat(state, id) {
  if (state.feats.has(id)) return null;
  state.feats.add(id);
  const feat = FEATS.find((f) => f.id === id);
  if (feat) addLog(state, `FEAT — ${feat.name}`, 'feat');
  return feat;
}

// The feats the run has earned, in FEATS order.
export function earnedFeats(state) {
  return FEATS.filter((f) => state.feats.has(f.id));
}

// Floating "DISCOVERED" text that rises and fades above a site.
export function addFloatText(state, x, y, text, color) {
  state.floats.push({ x, y, text, color: color || '#ffd166', t: 0, life: 1.6 });
}

export function stepFloats(state, dt) {
  for (const f of state.floats) f.t += dt;
  state.floats = state.floats.filter((f) => f.t < f.life);
}
