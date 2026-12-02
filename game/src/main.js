// Main: boot Sunpatch Garden and run the frame loop.
// Reads ?seed=N (deterministic year) and ?shot=cover|plant|harvest|seasons
// (screenshot presets). Exposes window.__sunpatch for play-testing.

import { createGame } from './state.js';
import { drawGame, hitRegions } from './render.js';
import { attachInput } from './input.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) ? Math.floor(seedParam) : 20261201;

const state = createGame(seed);
const audio = createAudio();
const ui = {
  mouseX: 640,
  mouseY: 360,
  hover: null,
  toast: null,
  particles: [],
  help: false,
};

const shot = params.get('shot');
if (shot) applyShot(state, ui, shot);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
attachInput(canvas, state, ui, audio);

// Test hook: the play-test reads state and hit regions through this.
window.__sunpatch = { state, ui, version: 'sunpatch-1.0.0' };

function stepParticles(dt) {
  for (const p of ui.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 120 * dt;
    p.life -= dt;
  }
  ui.particles = ui.particles.filter((p) => p.life > 0);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  stepParticles(dt);
  drawGame(ctx, state, ui);
  window.__sunpatch.regions = hitRegions(state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
