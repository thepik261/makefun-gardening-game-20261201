// State: the garden's data, seasons, calendar, weather and economy.
// Pure data and rules — no drawing, no input, no sound. A seeded RNG
// (mulberry32) drives weather and weeds so ?seed=N replays the same year.

import { CROPS, cropById, growthStage, isMature, salePrice } from './crops.js';

export const DAYS_PER_SEASON = 7;
export const SEASON_GOAL = 150; // coins to earn from sales before the season ends
export const PLOT_COUNT = 12;
export const WEATHERS = ['sunny', 'cloudy', 'rainy'];

// Per-season weather odds: [sunny, cloudy, rainy].
const WEATHER_ODDS = [
  [0.55, 0.30, 0.15], // Spring
  [0.65, 0.25, 0.10], // Summer
  [0.45, 0.35, 0.20], // Autumn
  [0.25, 0.45, 0.30], // Winter
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function emptyPlot() {
  return { crop: null, progress: 0, moisture: 0, weed: false };
}

function rollWeather(rng, seasonIndex) {
  const [sunny, cloudy] = WEATHER_ODDS[seasonIndex];
  const r = rng();
  if (r < sunny) return 'sunny';
  if (r < sunny + cloudy) return 'cloudy';
  return 'rainy';
}

function rollForecast(rng, seasonIndex) {
  const days = [];
  for (let i = 0; i < DAYS_PER_SEASON; i++) days.push(rollWeather(rng, seasonIndex));
  return days;
}

export function createGame(seed) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    rng,
    season: 0, // 0 Spring, 1 Summer, 2 Autumn, 3 Winter
    day: 1, // 1..7 inside the season
    coins: 40,
    seasonEarned: 0, // coins earned from sales this season (season goal)
    selectedTool: 'water', // 'water' | 'seeds' | 'shovel' | 'harvest'
    selectedSeed: 'lettuce',
    seeds: { lettuce: 4, radish: 4, strawberry: 2, carrot: 2, tomato: 2, sunflower: 2, corn: 1, pumpkin: 1 },
    harvest: {},
    plots: [],
    forecast: [],
    year: 1,
  };
  for (const c of CROPS) state.harvest[c.id] = 0;
  for (let i = 0; i < PLOT_COUNT; i++) state.plots.push(emptyPlot());
  state.forecast = rollForecast(rng, state.season);
  return state;
}

export function weatherToday(state) {
  return state.forecast[state.day - 1];
}

export function yearDay(state) {
  return state.season * DAYS_PER_SEASON + state.day;
}

export function seasonGoalProgress(state) {
  return Math.min(1, state.seasonEarned / SEASON_GOAL);
}

// --- Tool actions: each returns { ok, message } for the toast line. ---

export function plantAt(state, index) {
  const plot = state.plots[index];
  if (!plot) return { ok: false, message: 'No bed there.' };
  if (plot.weed) return { ok: false, message: 'Weeds! Clear them with the shovel first.' };
  if (plot.crop) return { ok: false, message: 'Something already grows here.' };
  const id = state.selectedSeed;
  if ((state.seeds[id] || 0) <= 0) {
    return { ok: false, message: `Out of ${cropById(id).name} seeds — buy more in the Seed Shop.` };
  }
  state.seeds[id] -= 1;
  plot.crop = id;
  plot.progress = 0;
  return { ok: true, message: `Planted ${cropById(id).name}. Water it!`, kind: 'plant' };
}

export function waterAt(state, index) {
  const plot = state.plots[index];
  if (!plot) return { ok: false, message: 'No bed there.' };
  if (plot.weed) return { ok: false, message: 'Clear the weeds first — they drink the water.' };
  plot.moisture = 2; // a good soak lasts two days
  return { ok: true, message: plot.crop ? `Watered the ${cropById(plot.crop).name}.` : 'Watered the soil — ready for seeds.', kind: 'water' };
}

export function harvestAt(state, index) {
  const plot = state.plots[index];
  if (!plot) return { ok: false, message: 'No bed there.' };
  if (!plot.crop) return { ok: false, message: 'Nothing to harvest here.' };
  const crop = cropById(plot.crop);
  if (!isMature(crop, plot.progress)) {
    return { ok: false, message: `${crop.name} is not ripe yet — stage ${growthStage(crop, plot.progress) + 1} of 4.` };
  }
  state.harvest[crop.id] += 1;
  state.plots[index] = { ...plot, crop: null, progress: 0, moisture: plot.moisture };
  return { ok: true, message: `Harvested a ${crop.name}!`, kind: 'harvest', crop: crop.id };
}

export function shovelAt(state, index) {
  const plot = state.plots[index];
  if (!plot) return { ok: false, message: 'No bed there.' };
  if (plot.weed) {
    plot.weed = false;
    return { ok: true, message: 'Weeds cleared.', kind: 'shovel' };
  }
  if (plot.crop) {
    const name = cropById(plot.crop).name;
    state.plots[index] = { ...plot, crop: null, progress: 0 };
    return { ok: true, message: `Uprooted the ${name}.`, kind: 'shovel' };
  }
  return { ok: false, message: 'Nothing to dig here.' };
}

export function buySeed(state, id) {
  const crop = cropById(id);
  if (!crop) return { ok: false, message: 'Unknown seed.' };
  if (state.coins < crop.seedPrice) {
    return { ok: false, message: `Need ${crop.seedPrice} coins for ${crop.name} seeds.` };
  }
  state.coins -= crop.seedPrice;
  state.seeds[id] = (state.seeds[id] || 0) + 1;
  state.selectedSeed = id;
  return { ok: true, message: `Bought 1 ${crop.name} seed for ${crop.seedPrice} coins.`, kind: 'buy' };
}

export function sellAll(state) {
  let total = 0;
  let count = 0;
  for (const crop of CROPS) {
    const n = state.harvest[crop.id] || 0;
    if (n > 0) {
      total += n * salePrice(crop, state.season);
      count += n;
      state.harvest[crop.id] = 0;
    }
  }
  if (count === 0) return { ok: false, message: 'Harvest basket is empty — pick something ripe first.' };
  state.coins += total;
  state.seasonEarned += total;
  return { ok: true, message: `Sold ${count} crops for ${total} coins!`, kind: 'sell', total };
}

// --- Day end: moisture carries, watered crops grow, rain waters all,
// weeds sprout on empty beds, the calendar rolls on. ---

export function endDay(state) {
  const rain = weatherToday(state) === 'rainy';
  let grew = 0;
  let ripened = 0;
  let stalled = 0;
  for (const plot of state.plots) {
    if (rain) plot.moisture = 2;
    if (!plot.crop) continue;
    const crop = cropById(plot.crop);
    const wasMature = isMature(crop, plot.progress);
    if (plot.moisture > 0) {
      plot.progress += 1;
      plot.moisture -= 1;
      grew += 1;
      if (!wasMature && isMature(crop, plot.progress)) ripened += 1;
    } else {
      stalled += 1;
    }
  }
  let weeds = 0;
  for (const plot of state.plots) {
    if (!plot.crop && !plot.weed && state.rng() < 0.12) {
      plot.weed = true;
      weeds += 1;
    }
  }
  let seasonChanged = false;
  state.day += 1;
  if (state.day > DAYS_PER_SEASON) {
    state.day = 1;
    state.season = (state.season + 1) % 4;
    if (state.season === 0) state.year += 1;
    state.seasonEarned = 0;
    state.forecast = rollForecast(state.rng, state.season);
    seasonChanged = true;
  }
  const parts = [];
  if (rain) parts.push('Rain watered every bed');
  if (grew > 0) parts.push(`${grew} crop${grew > 1 ? 's' : ''} grew`);
  if (ripened > 0) parts.push(`${ripened} ripened`);
  if (stalled > 0) parts.push(`${stalled} thirsty — no water, no growth`);
  if (weeds > 0) parts.push(`${weeds} weed${weeds > 1 ? 's' : ''} sprouted`);
  if (seasonChanged) parts.push('A new season begins');
  return {
    rain,
    grew,
    ripened,
    stalled,
    weeds,
    seasonChanged,
    message: parts.length > 0 ? parts.join(' · ') : 'A quiet night in the garden.',
  };
}
