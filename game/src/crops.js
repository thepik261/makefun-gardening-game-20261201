// Crops: definitions, growth stages and sale prices for Sunpatch Garden.
// Every crop has its own schedule (days to mature) and a favourite season
// that pays +50% at the market stall. Nothing here touches the DOM.

export const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

// season: 0 Spring, 1 Summer, 2 Autumn, 3 Winter (no crop favours Winter).
export const CROPS = [
  { id: 'lettuce',    name: 'Lettuce',    days: 2, season: 0, seedPrice: 2, sellPrice: 6,  leaf: '#5fb85a', fruit: '#9be37e', accent: '#3f8f3e' },
  { id: 'radish',     name: 'Radish',     days: 2, season: 0, seedPrice: 2, sellPrice: 6,  leaf: '#4da34d', fruit: '#e0566e', accent: '#a03a4e' },
  { id: 'strawberry', name: 'Strawberry', days: 3, season: 0, seedPrice: 4, sellPrice: 12, leaf: '#3f8f3e', fruit: '#e83a4e', accent: '#b32738' },
  { id: 'carrot',     name: 'Carrot',     days: 3, season: 2, seedPrice: 3, sellPrice: 9,  leaf: '#4da34d', fruit: '#f07f2e', accent: '#c25a12' },
  { id: 'tomato',     name: 'Tomato',     days: 4, season: 1, seedPrice: 4, sellPrice: 13, leaf: '#3f8f3e', fruit: '#e23b2e', accent: '#a82a20' },
  { id: 'sunflower',  name: 'Sunflower',  days: 5, season: 1, seedPrice: 5, sellPrice: 16, leaf: '#4da34d', fruit: '#f5c542', accent: '#8a5a1d' },
  { id: 'corn',       name: 'Corn',       days: 5, season: 1, seedPrice: 5, sellPrice: 16, leaf: '#5fb85a', fruit: '#f2d13d', accent: '#b8860b' },
  { id: 'pumpkin',    name: 'Pumpkin',    days: 6, season: 2, seedPrice: 6, sellPrice: 20, leaf: '#4da34d', fruit: '#ef7d1a', accent: '#a85408' },
];

export function cropById(id) {
  return CROPS.find((c) => c.id === id) || null;
}

// Growth stage from watered days so far: 0 seed, 1 sprout, 2 growing, 3 mature.
// Stage 1 appears after the first watered day; stage 2 across the middle days.
export function growthStage(crop, progress) {
  if (progress <= 0) return 0;
  if (progress >= crop.days) return 3;
  const span = Math.max(1, crop.days - 1);
  return 1 + Math.floor(((progress - 1) / span) * 2);
}

export function isMature(crop, progress) {
  return progress >= crop.days;
}

// A crop sold in its favourite season earns +50% (rounded to whole coins).
export function salePrice(crop, seasonIndex) {
  return crop.season === seasonIndex ? Math.round(crop.sellPrice * 1.5) : crop.sellPrice;
}

// How many watered days a plot still needs before this crop is ripe.
export function daysLeft(crop, progress) {
  return Math.max(0, crop.days - progress);
}
