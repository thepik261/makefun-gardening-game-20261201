// Input: mouse clicks and keyboard for Sunpatch Garden.
// Clicks hit the regions render.js publishes; keys switch tools, cycle
// seeds, end the day, and toggle help/mute. Every action answers at once
// with particles, a sound and a toast line.

import { CROPS, cropById } from './crops.js';
import { buySeed, endDay, harvestAt, plantAt, refillCan, sellAll, shovelAt, waterAt } from './state.js';
import { hitRegions, hoverAt, plotRect } from './render.js';

function burst(ui, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 70;
    ui.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed - 40,
      life: 0.6 + Math.random() * 0.4,
      maxLife: 1,
      color,
      r: 2 + Math.random() * 3,
    });
  }
}

function say(ui, text) {
  ui.toast = { text, until: performance.now() + 2600 };
}

function cycleSeed(state, dir) {
  const i = CROPS.findIndex((c) => c.id === state.selectedSeed);
  const next = CROPS[(i + dir + CROPS.length) % CROPS.length];
  state.selectedTool = 'seeds';
  state.selectedSeed = next.id;
}

export function attachInput(canvas, state, ui, audio) {
  const regions = () => hitRegions(state);

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function doEndDay() {
    const result = endDay(state);
    say(ui, `Day ${state.day === 1 ? '1' : ''} — ${result.message}`);
    if (result.rain) audio.rain();
    else audio.dayEnd();
    if (result.seasonChanged) {
      say(ui, `A new season begins! ${result.message}`);
    }
  }

  function useToolOnPlot(index) {
    const plot = state.plots[index];
    const r = plotRect(index);
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    let result;
    if (state.selectedTool === 'water') {
      result = waterAt(state, index);
      if (result.ok) {
        burst(ui, cx, cy, '#3fa7e0', 14);
        audio.water();
      }
    } else if (state.selectedTool === 'seeds') {
      result = plantAt(state, index);
      if (result.ok) {
        burst(ui, cx, cy, '#8fe37e', 12);
        audio.plant();
      }
    } else if (state.selectedTool === 'shovel') {
      result = shovelAt(state, index);
      if (result.ok) {
        burst(ui, cx, cy, '#9a7b4f', 10);
        audio.shovel();
      }
    } else {
      result = harvestAt(state, index);
      if (result.ok) {
        burst(ui, cx, cy, '#f5b81e', 16);
        audio.harvest();
      }
    }
    if (!result.ok) audio.error();
    say(ui, result.message);
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toCanvas(event);
    ui.mouseX = p.x;
    ui.mouseY = p.y;
    ui.hover = hoverAt(state, p.x, p.y);
  });

  canvas.addEventListener('click', (event) => {
    audio.unlock();
    const p = toCanvas(event);
    ui.mouseX = p.x;
    ui.mouseY = p.y;
    const r = regions();
    const inRect = (rect) => p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;

    if (inRect(r.endDay)) {
      doEndDay();
      return;
    }
    if (inRect(r.sell)) {
      const result = sellAll(state);
      if (result.ok) {
        burst(ui, 1078, 572, '#f5b81e', 18);
        audio.coin();
      } else {
        audio.error();
      }
      say(ui, result.message);
      return;
    }
    for (const t of r.tools) {
      if (inRect(t.rect)) {
        state.selectedTool = t.tool;
        audio.plant();
        say(ui, `Tool: ${t.tool === 'water' ? 'Watering Can' : t.tool === 'seeds' ? 'Seeds' : t.tool === 'shovel' ? 'Shovel' : 'Harvest Hand'}.`);
        return;
      }
    }
    for (const s of r.seedRows) {
      if (inRect(s.rect)) {
        const result = buySeed(state, s.id);
        if (result.ok) audio.buy();
        else audio.error();
        say(ui, result.message);
        return;
      }
    }
    for (const p2 of r.plots) {
      if (inRect(p2.rect)) {
        useToolOnPlot(p2.index);
        return;
      }
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === ' ') {
      event.preventDefault();
      audio.unlock();
      doEndDay();
      return;
    }
    if (key === '1' || key === '2' || key === '3' || key === '4') {
      const tools = ['water', 'seeds', 'shovel', 'harvest'];
      state.selectedTool = tools[Number(key) - 1];
      audio.plant();
      return;
    }
    if (key === 'q') {
      cycleSeed(state, -1);
      say(ui, `Seed: ${cropById(state.selectedSeed).name}.`);
      return;
    }
    if (key === 'e') {
      cycleSeed(state, 1);
      say(ui, `Seed: ${cropById(state.selectedSeed).name}.`);
      return;
    }
    if (key === 'h') {
      ui.help = !ui.help;
      return;
    }
    if (key === 'r') {
      const result = refillCan(state);
      say(ui, result.message);
      audio.water();
      return;
    }
    if (key === 'm') {
      const muted = audio.toggleMute();
      say(ui, muted ? 'Sound off.' : 'Sound on.');
    }
  });
}
