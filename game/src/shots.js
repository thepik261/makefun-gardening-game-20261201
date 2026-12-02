// Shots: deterministic preset states for the four screenshots (?shot=...).
// Every preset keeps the full HUD on screen: beds at several growth stages,
// the watering can in hand, stocked seed and harvest inventories, and the
// season calendar. Presets only arrange state — they never change rules.

import { plotRect } from './render.js';

// Fill plots from a compact spec: [cropId, progress, moisture].
function arrangePlots(state, spec) {
  for (let i = 0; i < state.plots.length; i++) {
    const entry = spec[i];
    if (!entry) {
      state.plots[i] = { crop: null, progress: 0, moisture: 0, weed: false };
      continue;
    }
    const [crop, progress, moisture] = entry;
    state.plots[i] = { crop, progress, moisture: moisture || 0, weed: false };
  }
}

function stockSeeds(state, counts) {
  for (const [id, n] of Object.entries(counts)) state.seeds[id] = n;
}

function stockHarvest(state, counts) {
  for (const [id, n] of Object.entries(counts)) state.harvest[id] = n;
}

// Park the watering can in the bed's lower-right corner so it reads as
// "in hand" without covering the plant or its RIPE badge.
function parkCanOver(ui, plotIndex) {
  const r = plotRect(plotIndex);
  ui.mouseX = r.x + r.w - 42;
  ui.mouseY = r.y + r.h - 42;
}

export function applyShot(state, ui, name) {
  state.selectedTool = 'water';
  state.forecast = ['sunny', 'cloudy', 'sunny', 'rainy', 'sunny', 'cloudy', 'sunny'];

  if (name === 'cover') {
    // Spring day 3: beds at every stage, two ripe crops, stocked shelves.
    state.season = 0;
    state.day = 3;
    state.coins = 87;
    state.seasonEarned = 64;
    state.forecast = ['sunny', 'cloudy', 'sunny', 'rainy', 'sunny', 'cloudy', 'sunny'];
    arrangePlots(state, [
      ['lettuce', 2, 1], ['tomato', 2, 2], ['strawberry', 2, 1], ['pea', 1, 0],
      ['carrot', 2, 2], ['sunflower', 3, 1], ['pumpkin', 4, 2], ['chili', 3, 0],
      ['lettuce', 1, 2], ['radish', 2, 1], ['blueberry', 2, 2], ['frostberry', 1, 0],
    ]);
    stockSeeds(state, { lettuce: 6, radish: 5, pea: 4, strawberry: 4, carrot: 4, tomato: 3, sunflower: 3, corn: 2, chili: 2, pumpkin: 2, blueberry: 2, frostberry: 2 });
    stockHarvest(state, { lettuce: 3, tomato: 2, strawberry: 4, radish: 2, pea: 2 });
    ui.toast = { text: 'Welcome to Sunpatch Garden — water the thirsty beds!', until: performance.now() + 60000 };
    parkCanOver(ui, 0);
  } else if (name === 'plant') {
    // Spring day 1: freshly planted seeds and first sprouts, damp soil.
    state.season = 0;
    state.day = 1;
    state.coins = 40;
    state.seasonEarned = 0;
    state.forecast = ['sunny', 'sunny', 'cloudy', 'rainy', 'sunny', 'cloudy', 'sunny'];
    arrangePlots(state, [
      ['lettuce', 0, 2], ['radish', 0, 2], ['strawberry', 1, 2], ['pea', 0, 1],
      ['tomato', 1, 2], ['sunflower', 0, 2], ['chili', 0, 2], null,
      ['lettuce', 1, 2], ['radish', 1, 1], ['frostberry', 0, 2], null,
    ]);
    stockSeeds(state, { lettuce: 3, radish: 3, pea: 3, strawberry: 1, carrot: 2, tomato: 1, sunflower: 2, corn: 1, chili: 1, pumpkin: 1, blueberry: 1, frostberry: 2 });
    ui.toast = { text: 'Planted Lettuce. Water it!', until: performance.now() + 60000 };
    parkCanOver(ui, 2);
  } else if (name === 'harvest') {
    // Summer day 5: several ripe summer crops and a full basket.
    state.season = 1;
    state.day = 5;
    state.coins = 120;
    state.seasonEarned = 112;
    state.forecast = ['sunny', 'sunny', 'cloudy', 'sunny', 'rainy', 'sunny', 'cloudy'];
    arrangePlots(state, [
      ['tomato', 4, 1], ['sunflower', 5, 0], ['corn', 5, 2], ['chili', 7, 1],
      ['tomato', 3, 2], ['sunflower', 4, 1], ['corn', 4, 0], ['pumpkin', 5, 1],
      ['strawberry', 3, 0], ['carrot', 3, 2], ['tomato', 4, 1], ['chili', 5, 2],
    ]);
    stockSeeds(state, { lettuce: 2, radish: 2, pea: 2, strawberry: 1, carrot: 2, tomato: 1, sunflower: 1, corn: 1, chili: 1, pumpkin: 1, blueberry: 1, frostberry: 1 });
    stockHarvest(state, { lettuce: 2, tomato: 5, sunflower: 4, corn: 3, strawberry: 3, carrot: 2, pumpkin: 1, chili: 2 });
    ui.toast = { text: 'Harvested a Tomato! Sell the basket before the season ends.', until: performance.now() + 60000 };
    parkCanOver(ui, 0);
  } else if (name === 'seasons') {
    // Autumn day 6: autumn crops, calendar on day 6, goal nearly met.
    state.season = 2;
    state.day = 6;
    state.coins = 95;
    state.seasonEarned = 138;
    state.forecast = ['cloudy', 'rainy', 'sunny', 'cloudy', 'rainy', 'sunny', 'cloudy'];
    arrangePlots(state, [
      ['pumpkin', 6, 1], ['carrot', 3, 0], ['pumpkin', 4, 2], ['blueberry', 6, 1],
      ['lettuce', 2, 2], ['tomato', 4, 0], ['carrot', 3, 1], ['pumpkin', 3, 2],
      ['radish', 2, 1], ['blueberry', 4, 0], ['carrot', 1, 2], ['pumpkin', 5, 1],
    ]);
    stockSeeds(state, { lettuce: 2, radish: 3, pea: 2, strawberry: 1, carrot: 3, tomato: 1, sunflower: 1, corn: 1, chili: 1, pumpkin: 2, blueberry: 2, frostberry: 1 });
    stockHarvest(state, { carrot: 4, pumpkin: 2, lettuce: 1, radish: 2, blueberry: 3 });
    ui.toast = { text: 'Autumn, day 6 — one day left to hit the season goal!', until: performance.now() + 60000 };
    parkCanOver(ui, 0);
  }
  // Unknown ?shot= values fall through to the plain fresh game.
}
