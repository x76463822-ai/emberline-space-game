// EMBERLINE — render.js
// Every pixel of the game: deep-space background, the twelve sites, the
// solar-sail ship, the scan pulse, the HUD (resources, fuel, storm clock,
// discovery log) and the menu / pause / results screens. One render path
// serves both play and the ?shot= demo states.

import {
  CANVAS_W, CANVAS_H, PALETTE, NEBULAE, RESOURCE_LABELS, RESOURCE_COLORS,
  STORM, FEATS, SCORE, SCAN,
} from './config.js';
import { STAR, siteDistance } from './world.js';
import { shipAngle } from './physics.js';
import { earnedFeats } from './log.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight, align) {
  ctx.font = `${weight || 600} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// --- background: gradient, nebula washes, twinkling starfield ---
function drawBackground(ctx, state, t) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, PALETTE.spaceTop);
  g.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  for (const n of NEBULAE) {
    const ng = ctx.createRadialGradient(
      n.x * CANVAS_W, n.y * CANVAS_H, 0,
      n.x * CANVAS_W, n.y * CANVAS_H, n.r,
    );
    ng.addColorStop(0, n.color);
    ng.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ng;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  for (const s of state.system.stars) {
    const a = s.a * (0.75 + 0.25 * Math.sin(t * 1.4 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
    if (s.flare) {
      ctx.strokeStyle = `rgba(255,247,224,${a * 0.8})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x - 6, s.y); ctx.lineTo(s.x + 6, s.y);
      ctx.moveTo(s.x, s.y - 6); ctx.lineTo(s.x, s.y + 6);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

// --- the storm wall: a closing ring, red at the rim, with a warning band ---
function drawStorm(ctx, state) {
  const radius = stormRadius(state);
  const cx = STAR.x;
  const cy = STAR.y;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, CANVAS_W, CANVAS_H);
  ctx.arc(cx, cy, radius, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(255, 40, 20, 0.14)';
  ctx.fill('evenodd');
  ctx.restore();

  const pulse = 0.5 + 0.5 * Math.sin(state.renderTime * 4);
  ctx.strokeStyle = `rgba(255, 80, 50, ${0.45 + 0.35 * pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 120, 60, 0.25)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  const shipDist = Math.hypot(state.ship.x - cx, state.ship.y - cy);
  if (radius - shipDist < STORM.warnBand && state.screen === 'playing') {
    text(ctx, '⚠ STORM WALL CLOSING — FLY INWARD', CANVAS_W / 2, 44, 20,
      PALETTE.danger, 800, 'center');
  }

  // Late-run pressure: the edges of the screen burn red as the storm closes.
  const stormFrac = state.stormElapsed / STORM.durationSec;
  if (stormFrac > 0.55 && state.screen !== 'menu') {
    const edge = Math.min(0.5, (stormFrac - 0.55) * 1.1) * (0.7 + 0.3 * Math.sin(state.renderTime * 3));
    const vg = ctx.createRadialGradient(
      CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.42,
      CANVAS_W / 2, CANVAS_H / 2, CANVAS_H * 0.95,
    );
    vg.addColorStop(0, 'rgba(255, 40, 20, 0)');
    vg.addColorStop(1, `rgba(255, 40, 20, ${edge})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }
}

export function stormRadius(state) {
  const frac = Math.max(0, 1 - state.stormElapsed / STORM.durationSec);
  return STORM.startRadius * frac;
}

// --- the star: bright core, amber corona ---
function drawStar(ctx, t) {
  const flicker = 1 + 0.04 * Math.sin(t * 2.1);
  const glow = ctx.createRadialGradient(STAR.x, STAR.y, 0, STAR.x, STAR.y, STAR.r * 3.4);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.55)');
  glow.addColorStop(0.5, 'rgba(255, 122, 26, 0.18)');
  glow.addColorStop(1, 'rgba(255, 122, 26, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(STAR.x, STAR.y, STAR.r * 3.4, 0, Math.PI * 2);
  ctx.fill();

  const core = ctx.createRadialGradient(
    STAR.x - 8, STAR.y - 8, 2, STAR.x, STAR.y, STAR.r * flicker,
  );
  core.addColorStop(0, '#fff7d6');
  core.addColorStop(0.55, '#ffb454');
  core.addColorStop(1, '#ff7a1a');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(STAR.x, STAR.y, STAR.r * flicker, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'EMBER PRIME', STAR.x, STAR.y + STAR.r + 16, 13, PALETTE.amber, 700, 'center');
}

// --- one site, drawn by kind ---
function drawSite(ctx, state, site, t) {
  const { x, y, r } = site;
  const surveyed = site.surveyed;
  const glow = surveyed ? 0.9 : 0.55;

  ctx.save();
  if (site.kind === 'ringed') {
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#fde68a');
    g.addColorStop(0.6, '#d97706');
    g.addColorStop(1, '#78350f');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(253, 230, 138, 0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.95, r * 0.52, -0.35, 0, Math.PI * 2); ctx.stroke();
  } else if (site.kind === 'lava') {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, '#ffedd5');
    g.addColorStop(0.45, '#f97316');
    g.addColorStop(1, '#7c2d12');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(255, 220, 120, ${0.5 + 0.3 * Math.sin(t * 3 + site.pulse)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.6, y - r * 0.2); ctx.lineTo(x - r * 0.1, y + r * 0.3); ctx.lineTo(x + r * 0.4, y - r * 0.1);
    ctx.moveTo(x + r * 0.1, y - r * 0.6); ctx.lineTo(x + r * 0.5, y + r * 0.2);
    ctx.stroke();
  } else if (site.kind === 'comet') {
    const tail = ctx.createLinearGradient(x, y, x - 90, y + 40);
    tail.addColorStop(0, 'rgba(186, 230, 253, 0.7)');
    tail.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(x, y - 8); ctx.lineTo(x - 90, y + 40); ctx.lineTo(x, y + 8);
    ctx.closePath(); ctx.fill();
    const g = ctx.createRadialGradient(x - 4, y - 4, 1, x, y, r);
    g.addColorStop(0, '#f0f9ff');
    g.addColorStop(1, '#7dd3fc');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === 'wreck') {
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 22, y - 8, 44, 16);
    ctx.strokeRect(x - 8, y - 16, 16, 32);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(x - 22, y - 8, 10, 16);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.9)';
    ctx.beginPath(); ctx.moveTo(x + 22, y); ctx.lineTo(x + 34, y - 8); ctx.stroke();
    ctx.fillStyle = `rgba(255, 80, 60, ${0.4 + 0.4 * Math.sin(t * 5)})`;
    ctx.beginPath(); ctx.arc(x + 26, y + 10, 3, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === 'geode') {
    const g = ctx.createRadialGradient(x - 6, y - 6, 2, x, y, r);
    g.addColorStop(0, '#ccfbf1');
    g.addColorStop(0.5, '#2dd4bf');
    g.addColorStop(1, '#134e4a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.9, y - r * 0.3); ctx.lineTo(x + r * 0.6, y + r * 0.8);
    ctx.lineTo(x - r * 0.6, y + r * 0.8); ctx.lineTo(x - r * 0.9, y - r * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(x - 4, y - 2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === 'beacons') {
    for (const dx of [-14, 14]) {
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath(); ctx.arc(x + dx, y, 6, 0, Math.PI * 2); ctx.fill();
      const pulse = (t * 0.7 + site.pulse) % 1;
      ctx.strokeStyle = `rgba(103, 232, 249, ${0.8 * (1 - pulse)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x + dx, y, 6 + pulse * 16, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.6)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.moveTo(x - 14, y); ctx.lineTo(x + 14, y); ctx.stroke();
    ctx.setLineDash([]);
  } else if (site.kind === 'nebula') {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.6);
    g.addColorStop(0, 'rgba(168, 85, 247, 0.35)');
    g.addColorStop(0.6, 'rgba(88, 28, 135, 0.22)');
    g.addColorStop(1, 'rgba(88, 28, 135, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(233, 213, 255, 0.8)';
    for (let i = 0; i < 5; i++) {
      const a = site.pulse + i * 1.3;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a * 1.2) * r * 0.5, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.kind === 'twilight') {
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, 2, x, y, r);
    g.addColorStop(0, '#fef3c7');
    g.addColorStop(0.5, '#94a3b8');
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255, 180, 84, 0.5)';
    ctx.beginPath(); ctx.arc(x, y, r, -1.2, 1.2); ctx.stroke();
  } else if (site.kind === 'anomaly') {
    const s = r * (1 + 0.12 * Math.sin(t * 2.4));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.4);
    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-s * 0.7, -s * 0.7, s * 1.4, s * 1.4);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = 'rgba(240, 171, 252, 0.6)';
    ctx.strokeRect(-s * 0.5, -s * 0.5, s, s);
    ctx.restore();
    ctx.fillStyle = '#fdf4ff';
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === 'cache') {
    ctx.fillStyle = '#78350f';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.amber;
    ctx.font = '700 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('⛽', x, y + 1);
  } else if (site.kind === 'stormeye') {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, '#fee2e2');
    g.addColorStop(0.5, '#f87171');
    g.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(254, 226, 226, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r * 0.6, t, t + Math.PI * 1.4); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.85, t + 2, t + 2 + Math.PI * 1.2); ctx.stroke();
  } else if (site.kind === 'port') {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(x, y, r - 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('H', x, y);
  }

  // Survey ring: a site already charted wears a green check ring.
  if (surveyed) {
    ctx.strokeStyle = `rgba(74, 222, 128, ${glow})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(x, y, r + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = PALETTE.good;
    ctx.beginPath(); ctx.arc(x + r * 0.75, y - r * 0.75, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#052e16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + r * 0.75 - 4, y - r * 0.75);
    ctx.lineTo(x + r * 0.75 - 1, y - r * 0.75 + 3);
    ctx.lineTo(x + r * 0.75 + 4, y - r * 0.75 - 3);
    ctx.stroke();
  } else if (site.scanned) {
    ctx.strokeStyle = `rgba(103, 232, 249, ${glow})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(x, y, r + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // Name label: big and readable, with distance when scanned or near.
  const shipD = Math.hypot(state.ship.x - x, state.ship.y - y);
  const known = site.scanned || site.surveyed || shipD < 130;
  if (known) {
    const label = site.surveyed
      ? `✓ ${site.name.toUpperCase()}`
      : site.name.toUpperCase();
    text(ctx, label, x, y - r - 16, 15, site.surveyed ? PALETTE.good : PALETTE.white, 800, 'center');
    if (!site.surveyed) {
      text(ctx, `${siteDistance(state.ship, site)} km`, x, y - r + 2, 11, PALETTE.dim, 600, 'center');
    }
  } else {
    text(ctx, '? ? ?', x, y - r - 16, 14, PALETTE.faint, 700, 'center');
  }
}

// --- the ship: an amber-sailed triangle with a cyan flame when burning ---
function drawShip(ctx, state, t) {
  const ship = state.ship;
  const angle = shipAngle(ship);
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(angle);
  // Drawn 1.3x its collision size: the silhouette must read at thumbnail scale.
  ctx.scale(1.3, 1.3);

  // Sail glow.
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 34);
  glow.addColorStop(0, 'rgba(255, 180, 84, 0.35)');
  glow.addColorStop(1, 'rgba(255, 180, 84, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();

  // Flame, flickering while thrusting — long and bright so the burn reads
  // even at contact-sheet size.
  if (ship.thrusting) {
    const fl = 24 + 9 * Math.sin(t * 32) + Math.random() * 5;
    const fg = ctx.createLinearGradient(-10, 0, -10 - fl, 0);
    fg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    fg.addColorStop(0.35, 'rgba(103, 232, 249, 0.9)');
    fg.addColorStop(1, 'rgba(103, 232, 249, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-10, -6); ctx.lineTo(-10 - fl, 0); ctx.lineTo(-10, 6);
    ctx.closePath(); ctx.fill();
  }

  // Hull: a solar-sail dart, amber sail, white hull.
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(16, 0); ctx.lineTo(-12, -13); ctx.lineTo(-6, 0); ctx.lineTo(-12, 13);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(18, 0); ctx.lineTo(-8, -6); ctx.lineTo(-4, 0); ctx.lineTo(-8, 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0ea5b7';
  ctx.beginPath(); ctx.arc(2, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Engine trail: the last second of flight, fading — drift you can see.
  if (state.trail && state.trail.length > 1) {
    for (let i = 0; i < state.trail.length; i++) {
      const p = state.trail[i];
      const a = (i / state.trail.length) * 0.5;
      ctx.fillStyle = `rgba(103, 232, 249, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5 * (i / state.trail.length) + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Slingshot hint: a curved dotted arc toward the nearest gravity body,
  // labelled, so the assist is discoverable without a manual.
  if (state.screen === 'playing' && !state.ship.slingshotDone) {
    const bodies = [
      { x: STAR.x, y: STAR.y, r: STAR.r, name: 'EMBER PRIME' },
      ...state.system.sites.filter((s) => s.gravity > 0),
    ];
    let best = null;
    let bestD = 280;
    for (const b of bodies) {
      const d = Math.hypot(ship.x - b.x, ship.y - b.y);
      if (d < bestD) { bestD = d; best = b; }
    }
    if (best) {
      const mx = (ship.x + best.x) / 2;
      const my = (ship.y + best.y) / 2;
      const dx = best.x - ship.x;
      const dy = best.y - ship.y;
      const len = Math.hypot(dx, dy) || 1;
      const cxp = mx - (dy / len) * 46;
      const cyp = my + (dx / len) * 46;
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.5)';
      ctx.setLineDash([3, 7]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ship.x, ship.y);
      ctx.quadraticCurveTo(cxp, cyp, best.x, best.y);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, 'GRAVITY ASSIST — FLY PAST FAST', cxp, cyp - 12, 11, PALETTE.cyan, 700, 'center');
    }
  }
}

// --- scan pulses and floating discovery text ---
function drawPulses(ctx, state) {
  for (const p of state.pulses) {
    const a = Math.max(0, 1 - p.t / SCAN.pulseSec);
    ctx.strokeStyle = `rgba(103, 232, 249, ${0.85 * a})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = `rgba(103, 232, 249, ${0.35 * a})`;
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
  }
  for (const f of state.floats) {
    const a = 1 - f.t / f.life;
    ctx.globalAlpha = a;
    text(ctx, f.text, f.x, f.y - f.t * 34, 17, f.color, 800, 'center');
    ctx.globalAlpha = 1;
  }
}

// --- HUD: resources top-left, storm clock top-right, fuel bottom-left,
//     discovery log bottom-right, hints bottom-centre ---
function drawHud(ctx, state, hideLog = false) {
  // Resources: four big-number boxes.
  const resKeys = ['HE3', 'ICE', 'ALLOY', 'XENO'];
  resKeys.forEach((key, i) => {
    const x = 16 + i * 108;
    const y = 14;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, 100, 52, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    roundRect(ctx, x, y, 100, 52, 8);
    ctx.stroke();
    ctx.fillStyle = RESOURCE_COLORS[key];
    ctx.beginPath(); ctx.arc(x + 14, y + 15, 5, 0, Math.PI * 2); ctx.fill();
    text(ctx, RESOURCE_LABELS[key], x + 26, y + 15, 12, PALETTE.dim, 700);
    text(ctx, String(state.resources[key] || 0), x + 12, y + 40, 22, PALETTE.white, 800);
  });
  text(ctx, 'RESOURCES', 16, 78, 11, PALETTE.dim, 700);

  // Storm clock, top-right.
  const remain = Math.max(0, STORM.durationSec - state.stormElapsed);
  const mm = String(Math.floor(remain / 60)).padStart(1, '0');
  const ss = String(Math.floor(remain % 60)).padStart(2, '0');
  const clockX = CANVAS_W - 236;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, clockX, 14, 220, 52, 8);
  ctx.fill();
  ctx.strokeStyle = remain < 60 ? PALETTE.storm : PALETTE.panelEdge;
  ctx.lineWidth = 1;
  roundRect(ctx, clockX, 14, 220, 52, 8);
  ctx.stroke();
  text(ctx, 'STORM IN', clockX + 14, 30, 12, PALETTE.dim, 700);
  text(ctx, `${mm}:${ss}`, clockX + 14, 52, 24, remain < 60 ? PALETTE.danger : PALETTE.white, 800);
  const frac = remain / STORM.durationSec;
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  roundRect(ctx, clockX + 96, 24, 110, 8, 4); ctx.fill();
  ctx.fillStyle = remain < 60 ? PALETTE.storm : PALETTE.amber;
  roundRect(ctx, clockX + 96, 24, 110 * frac, 8, 4); ctx.fill();
  text(ctx, `${state.surveyedCount}/12 SURVEYED`, clockX + 96, 48, 12, PALETTE.white, 700);

  // Next target: the nearest site still uncharted, so the route is always
  // a decision the player can see, not a guess.
  const next = state.system.sites
    .filter((s) => s.revealed && !s.surveyed)
    .map((s) => ({ s, d: Math.hypot(state.ship.x - s.x, state.ship.y - s.y) }))
    .sort((a, b) => a.d - b.d)[0];
  if (next && state.screen === 'playing') {
    text(ctx, `NEXT: ${next.s.name.toUpperCase()} · ${Math.round(next.d)} km`,
      CANVAS_W - 16, 84, 13, PALETTE.cyan, 700, 'right');
  }

  // Fuel bar, bottom-left.
  const fuel = state.ship.fuel;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 16, CANVAS_H - 58, 260, 42, 8);
  ctx.fill();
  ctx.strokeStyle = fuel < 20 ? PALETTE.danger : PALETTE.panelEdge;
  roundRect(ctx, 16, CANVAS_H - 58, 260, 42, 8);
  ctx.stroke();
  text(ctx, 'FUEL', 28, CANVAS_H - 37, 12, PALETTE.dim, 700);
  ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
  roundRect(ctx, 76, CANVAS_H - 44, 150, 14, 7); ctx.fill();
  ctx.fillStyle = fuel < 20 ? PALETTE.danger : PALETTE.amber;
  roundRect(ctx, 76, CANVAS_H - 44, 150 * (fuel / 100), 14, 7); ctx.fill();
  text(ctx, String(Math.round(fuel)), 236, CANVAS_H - 37, 16, PALETTE.white, 800);
  if (state.navUplink) {
    text(ctx, 'NAV UPLINK ×1.4 SPEED', 16, CANVAS_H - 68, 12, PALETTE.cyan, 700);
  }

  // Discovery log, bottom-right (hidden on the results screen, where the
  // achievements row takes that corner).
  if (!hideLog) {
  const logW = 340;
  const logX = CANVAS_W - logW - 16;
  const logY = CANVAS_H - 178;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, logX, logY, logW, 162, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  roundRect(ctx, logX, logY, logW, 162, 8);
  ctx.stroke();
  text(ctx, 'DISCOVERY LOG', logX + 14, logY + 16, 12, PALETTE.amber, 800);
  const entries = state.log.slice(-5);
  entries.forEach((e, i) => {
    const y = logY + 42 + i * 24;
    text(ctx, e.time, logX + 14, y, 12, PALETTE.dim, 600);
    const color = e.kind === 'feat' ? PALETTE.cyan : e.kind === 'warn' ? PALETTE.danger : PALETTE.white;
    text(ctx, e.text, logX + 58, y, 12, color, 600);
  });
  if (entries.length === 0) {
    text(ctx, 'No discoveries yet — fly to a site, press SPACE to scan.', logX + 14, logY + 42, 12, PALETTE.dim, 600);
  }
  }

  // Hints, bottom-centre.
  if (state.screen === 'playing') {
    text(ctx, 'WASD / ARROWS thrust · SPACE scan · E dock at Emberport · P pause · M mute',
      CANVAS_W / 2, CANVAS_H - 16, 12, PALETTE.dim, 600, 'center');
  }
}

// --- discovery card: pops up when a site is surveyed ---
function drawDiscoveryCard(ctx, state) {
  if (!state.card || state.card.t > 3.2) return;
  const card = state.card;
  const a = Math.min(1, (3.2 - card.t) / 0.6);
  ctx.globalAlpha = a;
  const w = 420;
  const x = (CANVAS_W - w) / 2;
  const y = 84;
  ctx.fillStyle = 'rgba(5, 10, 24, 0.92)';
  roundRect(ctx, x, y, w, 108, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 108, 10);
  ctx.stroke();
  text(ctx, 'DISCOVERED', x + 20, y + 22, 12, PALETTE.amber, 800);
  text(ctx, card.site.name.toUpperCase(), x + 20, y + 50, 22, PALETTE.white, 800);
  text(ctx, card.line, x + 20, y + 80, 14, PALETTE.cyan, 600);
  ctx.globalAlpha = 1;
}

// --- title screen ---
function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'EMBERLINE', CANVAS_W / 2, 150, 84, PALETTE.amber, 900, 'center');
  text(ctx, '— 余烬航线 —', CANVAS_W / 2, 205, 22, PALETTE.cyan, 700, 'center');
  text(ctx, 'Survey the Ember Belt before the solar storm swallows it.',
    CANVAS_W / 2, 248, 20, PALETTE.white, 600, 'center');
  text(ctx, '12 SITES · 4 RESOURCES · GRAVITY SLINGSHOTS · 18 DISCOVERIES · 3 ENDINGS',
    CANVAS_W / 2, 282, 16, PALETTE.dim, 700, 'center');

  const bx = CANVAS_W / 2 - 260;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, bx, 316, 520, 148, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  roundRect(ctx, bx, 316, 520, 148, 10);
  ctx.stroke();
  const lines = [
    'WASD / ARROWS — thrust (drift is real, plan your burns)',
    'SPACE — scan pulse: reveal sites within 300 km',
    'Fly onto a site to survey it and collect its resources',
    'E — dock at Emberport to return home · P — pause · M — mute',
  ];
  lines.forEach((line, i) => text(ctx, line, CANVAS_W / 2, 342 + i * 30, 15, PALETTE.white, 600, 'center'));

  const blink = 0.55 + 0.45 * Math.sin(state.renderTime * 3);
  ctx.globalAlpha = blink;
  text(ctx, 'PRESS ENTER OR CLICK TO LAUNCH', CANVAS_W / 2, 512, 20, PALETTE.amber, 800, 'center');
  ctx.globalAlpha = 1;
  if (state.best) {
    text(ctx, `BEST: ${state.best.score} pts · ${state.best.surveyed}/12 sites · rank ${state.best.rank}`,
      CANVAS_W / 2, 552, 14, PALETTE.dim, 600, 'center');
  }
  text(ctx, 'The storm reaches the centre in 6:00. Fuel is 100. Choose your route.',
    CANVAS_W / 2, 590, 14, PALETTE.dim, 600, 'center');
}

// --- pause overlay ---
function drawPause(ctx, state) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'PAUSED', CANVAS_W / 2, 320, 56, PALETTE.white, 900, 'center');
  text(ctx, 'P / ESC to resume · R to restart · M to mute',
    CANVAS_W / 2, 380, 16, PALETTE.dim, 600, 'center');
}

// --- results screen ---
function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(3, 5, 12, 0.86)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const over = state.over;
  const title = over.ending === 'complete'
    ? 'EMBER BELT CHARTED'
    : over.ending === 'return'
      ? 'SAFE RETURN'
      : 'LOST TO THE STORM';
  const titleColor = over.ending === 'lost' ? PALETTE.danger : PALETTE.amber;
  text(ctx, title, CANVAS_W / 2, 110, 52, titleColor, 900, 'center');
  text(ctx, over.subtitle, CANVAS_W / 2, 152, 18, PALETTE.white, 600, 'center');

  // Rank badge.
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(CANVAS_W / 2, 225, 44, 0, Math.PI * 2); ctx.stroke();
  text(ctx, over.rank, CANVAS_W / 2, 227, 44, PALETTE.amber, 900, 'center');
  text(ctx, 'RANK', CANVAS_W / 2, 282, 12, PALETTE.dim, 700, 'center');

  // Stats, on their own panel so the starfield never fights the numbers.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 430, 306, 420, 168, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  roundRect(ctx, 430, 306, 420, 168, 10);
  ctx.stroke();
  const stats = [
    [`Sites surveyed`, `${over.surveyed}/12`],
    [`Resources gathered`, `${over.totalResources}`],
    [`Fuel remaining`, `${Math.round(over.fuel)}`],
    [`Time used`, `${over.timeUsed}`],
    [`Score`, `${over.score}`],
  ];
  stats.forEach(([label, value], i) => {
    const y = 330 + i * 30;
    text(ctx, label, CANVAS_W / 2 - 150, y, 16, PALETTE.dim, 600);
    text(ctx, value, CANVAS_W / 2 + 150, y, 16, PALETTE.white, 800, 'right');
  });

  // Achievements earned.
  const feats = earnedFeats(state);
  text(ctx, `ACHIEVEMENTS ${feats.length}/8`, CANVAS_W / 2, 500, 14, PALETTE.cyan, 800, 'center');
  feats.forEach((f, i) => {
    const x = CANVAS_W / 2 - ((feats.length - 1) * 105) / 2 + i * 105;
    ctx.fillStyle = 'rgba(103, 232, 249, 0.12)';
    roundRect(ctx, x - 48, 516, 96, 34, 8); ctx.fill();
    ctx.strokeStyle = PALETTE.cyan;
    roundRect(ctx, x - 48, 516, 96, 34, 8); ctx.stroke();
    text(ctx, f.name, x, 533, 11, PALETTE.cyan, 700, 'center');
  });
  if (feats.length === 0) {
    text(ctx, 'No achievements this run — survey a site to earn the first.',
      CANVAS_W / 2, 533, 13, PALETTE.dim, 600, 'center');
  }

  const blink = 0.55 + 0.45 * Math.sin(state.renderTime * 3);
  ctx.globalAlpha = blink;
  text(ctx, 'PRESS R TO FLY AGAIN', CANVAS_W / 2, 600, 18, PALETTE.amber, 800, 'center');
  ctx.globalAlpha = 1;
  if (over.newBest) {
    text(ctx, '★ NEW BEST SCORE ★', CANVAS_W / 2, 632, 16, PALETTE.good, 800, 'center');
  }
}

// --- the whole frame ---
export function drawScene(ctx, state) {
  const t = state.renderTime;
  drawBackground(ctx, state, t);
  drawStorm(ctx, state);
  drawStar(ctx, t);
  for (const site of state.system.sites) {
    if (site.revealed) drawSite(ctx, state, site, t);
  }
  drawPulses(ctx, state);
  drawShip(ctx, state, t);
  if (state.screen === 'playing' || state.screen === 'paused' || state.screen === 'over') {
    drawHud(ctx, state, state.screen === 'over');
  }
  drawDiscoveryCard(ctx, state);
  if (state.screen === 'menu') drawTitle(ctx, state);
  if (state.screen === 'paused') drawPause(ctx, state);
  if (state.screen === 'over') drawResults(ctx, state);
}

// Score math, shared by the results screen and the shots demo.
export function computeScore(state, ending) {
  const totalResources = Object.values(state.resources).reduce((a, b) => a + b, 0);
  const timeLeft = Math.max(0, STORM.durationSec - state.stormElapsed);
  let score = state.surveyedCount * SCORE.perSite
    + totalResources * SCORE.perResource
    + Math.round(state.ship.fuel) * SCORE.perFuel;
  if (ending === 'complete') score += Math.round(timeLeft) * SCORE.perSecondLeft;
  const rank = ending === 'lost'
    ? 'C'
    : state.surveyedCount >= 12 ? 'S'
    : state.surveyedCount >= 9 ? 'A'
    : state.surveyedCount >= 6 ? 'B'
    : 'C';
  return { score, rank, totalResources, timeLeft };
}
