// Render: every pixel of Sunpatch Garden on one 1280x720 canvas.
// Layout, hit regions and all plant art live here. No game rules here —
// state.js owns those; this file only draws what state.js describes.

import { CROPS, SEASON_NAMES, cropById, growthStage, isMature, salePrice, daysLeft, seasonTag, isDormant } from './crops.js';
import { CAN_MAX, DAYS_PER_SEASON, SEASON_GOAL, weatherToday, yearDay, seasonGoalProgress, forecastAhead } from './state.js';

export const LAYOUT = {
  W: 1280,
  H: 720,
  header: { x: 0, y: 0, w: 1280, h: 54 },
  garden: { x: 12, y: 62, w: 864, h: 650 },
  sidebar: { x: 888, y: 62, w: 380, h: 650 },
  bedGap: 12,
  bedCols: 4,
  bedRows: 3,
};

export const TOOLS = [
  { id: 'water', name: 'Water Can', key: '1' },
  { id: 'seeds', name: 'Seeds', key: '2' },
  { id: 'shovel', name: 'Shovel', key: '3' },
  { id: 'harvest', name: 'Harvest', key: '4' },
];

function bedSize() {
  const g = LAYOUT.garden;
  const w = (g.w - (LAYOUT.bedCols - 1) * LAYOUT.bedGap) / LAYOUT.bedCols;
  const h = (g.h - (LAYOUT.bedRows - 1) * LAYOUT.bedGap) / LAYOUT.bedRows;
  return { w, h };
}

export function plotRect(index) {
  const g = LAYOUT.garden;
  const { w, h } = bedSize();
  const col = index % LAYOUT.bedCols;
  const row = Math.floor(index / LAYOUT.bedCols);
  return {
    x: g.x + col * (w + LAYOUT.bedGap),
    y: g.y + row * (h + LAYOUT.bedGap),
    w,
    h,
  };
}

// One palette per season, so a season change is visible at a glance.
export const SEASON_PALETTES = [
  { skyTop: '#8fc3e8', skyMid: '#a8d18a', ground: '#4c7a38', header: '#2c5233', grass: '#5d8a44' }, // Spring
  { skyTop: '#7fb8e8', skyMid: '#c9d67a', ground: '#5a7a2e', header: '#4a6b1f', grass: '#6d9a3a' }, // Summer
  { skyTop: '#e8b878', skyMid: '#c98a4a', ground: '#7a5a2e', header: '#6b4423', grass: '#8a6a35' }, // Autumn
  { skyTop: '#b8d0e8', skyMid: '#dfe8f0', ground: '#5a6e7a', header: '#2f4a5e', grass: '#7a94a0' }, // Winter
];

export function seasonPalette(state) {
  return SEASON_PALETTES[state.season];
}

// Every clickable region, in one place, so drawing and input agree.
export function hitRegions(state) {
  const regions = {
    endDay: { x: 1124, y: 10, w: 144, h: 34 },
    sell: { x: 900, y: 572, w: 356, h: 22 },
    tools: [],
    seedRows: [],
    plots: [],
  };
  const toolY = 626;
  const toolW = 83;
  for (let i = 0; i < TOOLS.length; i++) {
    regions.tools.push({ tool: TOOLS[i].id, rect: { x: 900 + i * (toolW + 8), y: toolY, w: toolW, h: 34 } });
  }
  for (let i = 0; i < CROPS.length; i++) {
    regions.seedRows.push({ id: CROPS[i].id, rect: { x: 900, y: 238 + i * 18, w: 356, h: 18 } });
  }
  for (let i = 0; i < state.plots.length; i++) {
    regions.plots.push({ index: i, rect: plotRect(i) });
  }
  return regions;
}

function inRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function hoverAt(state, x, y) {
  const regions = hitRegions(state);
  if (inRect(x, y, regions.endDay)) return 'endday';
  if (inRect(x, y, regions.sell)) return 'sell';
  for (const t of regions.tools) if (inRect(x, y, t.rect)) return `tool:${t.tool}`;
  for (const s of regions.seedRows) if (inRect(x, y, s.rect)) return `seed:${s.id}`;
  for (const p of regions.plots) if (inRect(x, y, p.rect)) return `plot:${p.index}`;
  return null;
}

// ---------- small drawing helpers ----------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(38, 60, 30, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, s, x, y, size, color, weight, align) {
  ctx.fillStyle = color;
  ctx.font = `${weight || ''} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function leaf(ctx, x, y, len, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drop(ctx, x, y, s, color) {
  ctx.fillStyle = color || '#3fa7e0';
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.quadraticCurveTo(x + s * 0.8, y + s * 0.2, x, y + s * 0.8);
  ctx.quadraticCurveTo(x - s * 0.8, y + s * 0.2, x, y - s);
  ctx.fill();
}

// ---------- weather glyphs ----------

export function drawWeatherGlyph(ctx, weather, x, y, s) {
  if (weather === 'sunny') {
    ctx.fillStyle = '#f5b81e';
    ctx.beginPath();
    ctx.arc(x, y, s * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5b81e';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * s * 0.75, y + Math.sin(a) * s * 0.75);
      ctx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
      ctx.stroke();
    }
  } else if (weather === 'cloudy') {
    ctx.fillStyle = '#8d9aa5';
    ctx.beginPath();
    ctx.arc(x - s * 0.35, y + s * 0.1, s * 0.4, 0, Math.PI * 2);
    ctx.arc(x + s * 0.25, y - s * 0.1, s * 0.5, 0, Math.PI * 2);
    ctx.arc(x + s * 0.45, y + s * 0.15, s * 0.35, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#7d8b96';
    ctx.beginPath();
    ctx.arc(x - s * 0.3, y - s * 0.1, s * 0.4, 0, Math.PI * 2);
    ctx.arc(x + s * 0.25, y - s * 0.25, s * 0.5, 0, Math.PI * 2);
    ctx.arc(x + s * 0.45, y, s * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3fa7e0';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * s * 0.4, y + s * 0.45);
      ctx.lineTo(x + i * s * 0.4 - s * 0.15, y + s * 0.8);
      ctx.stroke();
    }
  }
}

// ---------- plants: 4 recognisable stages per crop ----------

function drawSeeds(ctx, cx, cy) {
  ctx.fillStyle = '#e8d9a8';
  for (const [dx, dy] of [[-14, 2], [0, -4], [14, 3]]) {
    ctx.beginPath();
    ctx.ellipse(cx + dx, cy + dy, 4, 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, 26, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawSprout(ctx, cx, cy, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 6);
  ctx.lineTo(cx, cy - 8);
  ctx.stroke();
  leaf(ctx, cx - 2, cy - 10, 18, -2.4, color);
  leaf(ctx, cx + 2, cy - 10, 18, -0.7, color);
}

function drawGrowing(ctx, cx, cy, crop) {
  // A leafy mid-stage plant, no fruit yet, with a small bud.
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 8);
  ctx.lineTo(cx, cy - 26);
  ctx.stroke();
  leaf(ctx, cx, cy - 18, 34, -2.5, crop.leaf);
  leaf(ctx, cx, cy - 18, 34, -0.6, crop.leaf);
  leaf(ctx, cx, cy - 26, 30, -1.9, crop.leaf);
  leaf(ctx, cx, cy - 26, 30, -1.2, crop.leaf);
  ctx.fillStyle = crop.fruit;
  ctx.beginPath();
  ctx.arc(cx, cy - 30, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawMature(ctx, cx, cy, crop) {
  const c = crop.id;
  ctx.lineWidth = 1;
  if (c === 'lettuce') {
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy, r] of [[-16, -6, 16], [16, -6, 16], [0, -16, 19], [0, 2, 17]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 11, 0, Math.PI * 2);
    ctx.fill();
  } else if (c === 'radish') {
    leaf(ctx, cx, cy - 26, 30, -2.4, crop.leaf);
    leaf(ctx, cx, cy - 26, 30, -0.7, crop.leaf);
    leaf(ctx, cx, cy - 30, 26, -1.57, crop.leaf);
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(cx - 6, cy - 8, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (c === 'strawberry') {
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy, r] of [[-18, -4, 15], [18, -4, 15], [0, -16, 17]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = crop.fruit;
    for (const [dx, dy] of [[-14, 2], [12, -2], [0, -12]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (c === 'carrot') {
    leaf(ctx, cx, cy - 22, 30, -2.5, crop.leaf);
    leaf(ctx, cx, cy - 22, 30, -0.6, crop.leaf);
    leaf(ctx, cx, cy - 26, 28, -1.57, crop.leaf);
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy - 12);
    ctx.lineTo(cx + 13, cy - 12);
    ctx.lineTo(cx, cy + 16);
    ctx.closePath();
    ctx.fill();
  } else if (c === 'tomato') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 8);
    ctx.quadraticCurveTo(cx - 6, cy - 16, cx + 4, cy - 30);
    ctx.stroke();
    leaf(ctx, cx - 2, cy - 18, 26, -2.4, crop.leaf);
    leaf(ctx, cx + 2, cy - 22, 26, -0.8, crop.leaf);
    ctx.fillStyle = crop.fruit;
    for (const [dx, dy] of [[-14, -2], [14, -6], [0, -26]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (c === 'sunflower') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 10);
    ctx.lineTo(cx, cy - 52);
    ctx.stroke();
    leaf(ctx, cx, cy - 22, 30, -2.6, crop.leaf);
    leaf(ctx, cx, cy - 22, 30, -0.5, crop.leaf);
    const fy = cy - 62;
    ctx.fillStyle = crop.fruit;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + Math.cos(a) * 20, fy + Math.sin(a) * 20, 9, 5, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#6b4423';
    ctx.beginPath();
    ctx.arc(cx, fy, 13, 0, Math.PI * 2);
    ctx.fill();
  } else if (c === 'corn') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 10);
    ctx.lineTo(cx, cy - 56);
    ctx.stroke();
    leaf(ctx, cx, cy - 26, 34, -2.5, crop.leaf);
    leaf(ctx, cx, cy - 26, 34, -0.6, crop.leaf);
    leaf(ctx, cx, cy - 44, 30, -2.2, crop.leaf);
    leaf(ctx, cx, cy - 44, 30, -0.9, crop.leaf);
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.ellipse(cx + 12, cy - 18, 8, 16, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = crop.accent;
    ctx.lineWidth = 1;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + 12 + i * 4, cy - 30);
      ctx.lineTo(cx + 12 + i * 4, cy - 6);
      ctx.stroke();
    }
  } else if (c === 'pumpkin') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14);
    ctx.quadraticCurveTo(cx + 18, cy - 26, cx + 26, cy - 14);
    ctx.stroke();
    leaf(ctx, cx + 6, cy - 16, 26, -2.2, crop.leaf);
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 2, 30, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = crop.accent;
    ctx.lineWidth = 2;
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * 0.4, cy - 2, 8, 20, 0, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }
  } else if (c === 'pea') {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 10);
    ctx.quadraticCurveTo(cx - 8, cy - 20, cx + 2, cy - 44);
    ctx.stroke();
    leaf(ctx, cx, cy - 20, 26, -2.4, crop.leaf);
    leaf(ctx, cx, cy - 20, 26, -0.7, crop.leaf);
    ctx.fillStyle = crop.fruit;
    for (const [dx, dy] of [[-10, -8], [10, -16], [0, -30]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx, cy + dy, 6, 11, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (const [dx, dy] of [[-10, -12], [10, -20], [0, -34]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (c === 'chili') {
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy, r] of [[-16, -6, 15], [16, -6, 15], [0, -18, 17]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = crop.fruit;
    for (const [dx, dy, a] of [[-12, 4, 0.5], [10, -2, -0.4], [0, -14, 0.9]]) {
      ctx.save();
      ctx.translate(cx + dx, cy + dy);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(0, 0, 4, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (c === 'blueberry') {
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy, r] of [[-18, -4, 16], [18, -4, 16], [0, -18, 18]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = crop.fruit;
    for (const [dx, dy] of [[-14, 2], [12, -4], [0, -14], [16, 4], [-4, -20]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8fa8e8';
    for (const [dx, dy] of [[-16, 0], [10, -6]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (c === 'frostberry') {
    ctx.fillStyle = crop.leaf;
    for (const [dx, dy, r] of [[-16, -6, 15], [16, -6, 15], [0, -16, 17]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    for (const [dx, dy] of [[-14, -16], [12, -20], [0, -26]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = crop.fruit;
    for (const [dx, dy] of [[-13, 2], [11, -2], [0, -12]]) {
      ctx.beginPath();
      ctx.arc(cx + dx, cy + dy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 15, cy, 2, 0, Math.PI * 2);
    ctx.arc(cx + 9, cy - 4, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlant(ctx, crop, stage, cx, cy) {
  if (stage === 0) drawSeeds(ctx, cx, cy + 6);
  else if (stage === 1) drawSprout(ctx, cx, cy + 4, crop.leaf);
  else if (stage === 2) drawGrowing(ctx, cx, cy + 6, crop);
  else drawMature(ctx, cx, cy + 6, crop);
}

function drawWeed(ctx, cx, cy) {
  ctx.strokeStyle = '#2f6b2a';
  ctx.lineWidth = 3;
  for (const [dx, h, lean] of [[-12, 26, -0.4], [-4, 34, -0.1], [5, 30, 0.2], [13, 24, 0.45]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, cy + 8);
    ctx.lineTo(cx + dx + lean * 20, cy + 8 - h);
    ctx.stroke();
  }
  text(ctx, 'WEEDS!', cx, cy + 30, 12, '#ffd23d', 'bold', 'center');
}

// ---------- watering can + tools ----------

function drawWateringCan(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color || '#3f7fd0';
  rr(ctx, -16, -12, 30, 22, 6);
  ctx.fill();
  ctx.strokeStyle = '#2b5a94';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-16, -8);
  ctx.lineTo(-30, -20);
  ctx.stroke();
  ctx.fillStyle = '#2b5a94';
  ctx.beginPath();
  ctx.arc(-31, -21, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color || '#3f7fd0';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(16, -2, 9, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.fillStyle = '#7fb3e8';
  ctx.fillRect(-14, -16, 26, 4);
  ctx.restore();
}

function drawToolIcon(ctx, tool, x, y, s) {
  if (tool === 'water') {
    drawWateringCan(ctx, x, y, s * 0.9, '#3f7fd0');
  } else if (tool === 'seeds') {
    ctx.fillStyle = '#e8b64c';
    rr(ctx, x - 11, y - 13, 22, 26, 3);
    ctx.fill();
    ctx.strokeStyle = '#a87c1f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#5a3a12';
    ctx.beginPath();
    ctx.arc(x - 4, y - 3, 3, 0, Math.PI * 2);
    ctx.arc(x + 5, y + 4, 3, 0, Math.PI * 2);
    ctx.arc(x + 3, y - 6, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (tool === 'shovel') {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + 8, y - 14);
    ctx.lineTo(x - 8, y + 12);
    ctx.stroke();
    ctx.fillStyle = '#9aa5ad';
    ctx.beginPath();
    ctx.moveTo(x - 8, y + 12);
    ctx.lineTo(x - 16, y + 4);
    ctx.lineTo(x - 12, y - 2);
    ctx.lineTo(x - 2, y + 6);
    ctx.closePath();
    ctx.fill();
  } else {
    // Harvest hand: an open palm shape.
    ctx.fillStyle = '#e8b88a';
    ctx.beginPath();
    ctx.ellipse(x, y + 2, 10, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8b88a';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 4, y - 6);
      ctx.lineTo(x + i * 5, y - 14);
      ctx.stroke();
    }
  }
}

// ---------- panels ----------

function drawHeader(ctx, state) {
  const h = LAYOUT.header;
  const pal = seasonPalette(state);
  ctx.fillStyle = pal.header;
  ctx.fillRect(h.x, h.y, h.w, h.h);
  ctx.fillStyle = '#79b34a';
  ctx.fillRect(0, h.h - 4, h.w, 4);
  leaf(ctx, 34, 30, 26, -0.6, '#8fe37e');
  text(ctx, 'Sunpatch Garden', 52, 33, 26, '#ffffff', 'bold');
  text(ctx, 'plant · water · harvest', 310, 33, 12, '#bfe3a8');
  // Coins
  ctx.fillStyle = '#f5b81e';
  ctx.beginPath();
  ctx.arc(470, 27, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a87c1f';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, '¢', 470, 31, 13, '#7a5a00', 'bold', 'center');
  text(ctx, `${state.coins}`, 488, 33, 20, '#ffffff', 'bold');
  text(ctx, 'coins', 488 + String(state.coins).length * 11 + 4, 33, 13, '#bfe3a8');
  // Season + day
  const seasonName = SEASON_NAMES[state.season];
  text(ctx, `${seasonName} · Day ${state.day} of ${DAYS_PER_SEASON}`, 640, 26, 17, '#ffffff', 'bold');
  text(ctx, `Year ${state.year} · Day ${yearDay(state)} of 28`, 640, 44, 12, '#bfe3a8');
  // Weather today + next 2 days (forecast glyphs).
  drawWeatherGlyph(ctx, weatherToday(state), 920, 24, 15);
  text(ctx, weatherToday(state), 940, 32, 15, '#ffffff', 'bold');
  const ahead = forecastAhead(state, 2);
  let fx = 940;
  text(ctx, 'next:', 940, 47, 11, '#bfe3a8');
  fx = 972;
  for (const w of ahead) {
    if (!w) break;
    drawWeatherGlyph(ctx, w, fx + 7, 43, 8);
    fx += 24;
  }
  // End Day button
  const r = hitRegions(state).endDay;
  const hover = false;
  ctx.fillStyle = hover ? '#8fe37e' : '#f5b81e';
  rr(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.strokeStyle = '#a87c1f';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'End Day  ⏎', r.x + r.w / 2, r.y + 23, 16, '#3a2c00', 'bold', 'center');
}

function drawCalendar(ctx, state) {
  const x = LAYOUT.sidebar.x;
  const y = LAYOUT.sidebar.y;
  panel(ctx, x, y, 380, 110, '#f7f0da');
  text(ctx, `${SEASON_NAMES[state.season].toUpperCase()}  ·  SEASON CALENDAR`, x + 14, y + 22, 14, '#2c5233', 'bold');
  text(ctx, `Day ${state.day} of ${DAYS_PER_SEASON}`, x + 366, y + 22, 13, '#6b5a3a', '', 'right');
  const cellW = 48;
  const cellH = 56;
  const startX = x + 14;
  for (let d = 0; d < DAYS_PER_SEASON; d++) {
    const cx = startX + d * (cellW + 3);
    const cy = y + 34;
    const isToday = d === state.day - 1;
    ctx.fillStyle = isToday ? '#ffe9a8' : '#ffffff';
    rr(ctx, cx, cy, cellW, cellH, 7);
    ctx.fill();
    ctx.strokeStyle = isToday ? '#f5b81e' : '#d8cba8';
    ctx.lineWidth = isToday ? 3 : 1;
    ctx.stroke();
    text(ctx, `D${d + 1}`, cx + cellW / 2, cy + 16, 11, '#6b5a3a', 'bold', 'center');
    drawWeatherGlyph(ctx, state.forecast[d], cx + cellW / 2, cy + 36, 11);
    if (isToday) text(ctx, 'TODAY', cx + cellW / 2, cy + 52, 8, '#a87c1f', 'bold', 'center');
  }
  // Short forecast: tomorrow and the day after, in words.
  const ahead = forecastAhead(state, 2);
  const words = ahead.filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1));
  text(ctx, words.length > 0 ? `Forecast — tomorrow: ${words[0]}${words[1] ? ` · +2d: ${words[1]}` : ''}` : 'Forecast — week ends tomorrow', x + 14, y + 104, 12, '#6b5a3a', 'bold');
}

function drawGoal(ctx, state) {
  const x = LAYOUT.sidebar.x;
  const y = 178;
  panel(ctx, x, y, 380, 28, '#2c5233');
  const pct = seasonGoalProgress(state);
  text(ctx, 'Season goal: earn 150 coins', x + 12, y + 19, 13, '#ffffff', 'bold');
  const barX = 218;
  const barW = 150;
  ctx.fillStyle = '#1d3a24';
  rr(ctx, barX, y + 8, barW, 12, 6);
  ctx.fill();
  ctx.fillStyle = pct >= 1 ? '#8fe37e' : '#f5b81e';
  if (pct > 0) {
    rr(ctx, barX, y + 8, Math.max(12, barW * pct), 12, 6);
    ctx.fill();
  }
  text(ctx, `${state.seasonEarned} / ${SEASON_GOAL}`, x + 366, y + 19, 12, '#ffe9a8', 'bold', 'right');
}

function drawSeedShop(ctx, state) {
  const x = LAYOUT.sidebar.x;
  const y = 212;
  panel(ctx, x, y, 380, 248, '#f7f0da');
  text(ctx, 'SEED SHOP — click to buy 1', x + 14, y + 22, 14, '#2c5233', 'bold');
  text(ctx, 'Q / E cycle seed', x + 366, y + 22, 11, '#6b5a3a', '', 'right');
  for (let i = 0; i < CROPS.length; i++) {
    const crop = CROPS[i];
    const ry = 238 + i * 18;
    const selected = state.selectedSeed === crop.id;
    if (selected) {
      ctx.fillStyle = '#ffe9a8';
      rr(ctx, x + 6, ry - 1, 368, 18, 5);
      ctx.fill();
    }
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(x + 20, ry + 8, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = crop.accent;
    ctx.lineWidth = 1;
    ctx.stroke();
    text(ctx, crop.name, x + 32, ry + 13, 12, '#26301f', selected ? 'bold' : '');
    text(ctx, `${crop.days}d`, x + 122, ry + 13, 11, '#6b5a3a');
    const tag = seasonTag(crop, state.season);
    text(ctx, tag, x + 150, ry + 13, 11, tag.startsWith('★') ? '#b32738' : tag.startsWith('✕') ? '#8a7a5a' : '#6b5a3a', tag.startsWith('★') ? 'bold' : '');
    text(ctx, `×${state.seeds[crop.id] || 0}`, x + 258, ry + 13, 12, '#26301f', 'bold');
    text(ctx, `${crop.seedPrice}¢`, x + 300, ry + 13, 12, '#8a6d1f', 'bold');
    text(ctx, 'BUY', x + 350, ry + 13, 11, '#2c5233', 'bold', 'right');
  }
}

function drawHarvest(ctx, state) {
  const x = LAYOUT.sidebar.x;
  const y = 466;
  panel(ctx, x, y, 380, 134, '#f7f0da');
  text(ctx, 'HARVEST BASKET', x + 14, y + 22, 14, '#2c5233', 'bold');
  let totalValue = 0;
  for (const crop of CROPS) totalValue += (state.harvest[crop.id] || 0) * salePrice(crop, state.season);
  text(ctx, totalValue > 0 ? `worth ${totalValue}¢` : 'empty — pick ripe crops', x + 366, y + 22, 12, '#6b5a3a', '', 'right');
  for (let i = 0; i < CROPS.length; i++) {
    const crop = CROPS[i];
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cx = x + 14 + col * 122;
    const cy = y + 30 + row * 18;
    const n = state.harvest[crop.id] || 0;
    ctx.fillStyle = n > 0 ? '#ffffff' : '#efe6c8';
    rr(ctx, cx, cy, 116, 16, 5);
    ctx.fill();
    ctx.strokeStyle = '#d8cba8';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.arc(cx + 10, cy + 8, 5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, crop.name, cx + 20, cy + 12, 11, '#26301f', n > 0 ? 'bold' : '');
    text(ctx, `×${n}`, cx + 108, cy + 12, 11, n > 0 ? '#26301f' : '#a89a78', 'bold', 'right');
  }
  const r = hitRegions(state).sell;
  ctx.fillStyle = '#3f7fd0';
  rr(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.strokeStyle = '#2b5a94';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'Sell All Harvest', r.x + r.w / 2, r.y + 16, 14, '#ffffff', 'bold', 'center');
}

function drawToolbelt(ctx, state) {
  const x = LAYOUT.sidebar.x;
  const y = 606;
  panel(ctx, x, y, 380, 58, '#f7f0da');
  text(ctx, 'TOOLBELT — keys 1–4', x + 14, y + 18, 13, '#2c5233', 'bold');
  const seed = cropById(state.selectedSeed);
  text(ctx, `Can ${state.can}/${CAN_MAX} · Planting: ${seed ? seed.name : '—'}`, x + 366, y + 18, 12, state.can === 0 ? '#b32738' : '#6b5a3a', state.can === 0 ? 'bold' : '', 'right');
  const regions = hitRegions(state).tools;
  for (let i = 0; i < TOOLS.length; i++) {
    const tool = TOOLS[i];
    const r = regions[i].rect;
    const selected = state.selectedTool === tool.id;
    ctx.fillStyle = selected ? '#ffe9a8' : '#ffffff';
    rr(ctx, r.x, r.y, r.w, r.h, 7);
    ctx.fill();
    ctx.strokeStyle = selected ? '#f5b81e' : '#d8cba8';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.stroke();
    drawToolIcon(ctx, tool.id, r.x + r.w / 2, r.y + 11, 0.7);
    text(ctx, tool.name, r.x + r.w / 2, r.y + 28, 10, '#26301f', selected ? 'bold' : '', 'center');
    text(ctx, `[${tool.key}]`, r.x + r.w - 6, r.y + 10, 9, '#8a7a5a', '', 'right');
    if (tool.id === 'water') {
      // Can fill bar under the watering-can icon.
      const bw = r.w - 16;
      ctx.fillStyle = '#d8e8f4';
      rr(ctx, r.x + 8, r.y + r.h - 6, bw, 3, 2);
      ctx.fill();
      ctx.fillStyle = state.can === 0 ? '#d42a1e' : '#3f7fd0';
      if (state.can > 0) {
        rr(ctx, r.x + 8, r.y + r.h - 6, Math.max(4, (bw * state.can) / CAN_MAX), 3, 2);
        ctx.fill();
      }
    }
  }
}

function drawHints(ctx) {
  const x = LAYOUT.sidebar.x;
  text(ctx, 'Click a bed to use the tool · Space = End Day · R = refill can', x + 2, 678, 12, '#dcebc8');
  text(ctx, 'Sunny dries soil · rain waters free · in-season grows fast', x + 2, 696, 11, '#bfe3a8');
}

function drawGarden(ctx, state, ui) {
  const g = LAYOUT.garden;
  const pal = seasonPalette(state);
  ctx.fillStyle = pal.grass;
  rr(ctx, g.x - 4, g.y - 4, g.w + 8, g.h + 8, 12);
  ctx.fill();
  // Grass tufts for texture.
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const gx = g.x + 14 + ((i * 137) % (g.w - 28));
    const gy = g.y + 12 + ((i * 89) % (g.h - 24));
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 3, gy - 7);
    ctx.moveTo(gx + 3, gy);
    ctx.lineTo(gx + 6, gy - 7);
    ctx.stroke();
  }
  for (let i = 0; i < state.plots.length; i++) {
    const plot = state.plots[i];
    const r = plotRect(i);
    const hover = ui.hover === `plot:${i}`;
    // Soil bed
    ctx.fillStyle = '#6b4a2f';
    rr(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fill();
    ctx.fillStyle = '#7d5a38';
    rr(ctx, r.x + 6, r.y + 6, r.w - 12, r.h - 12, 9);
    ctx.fill();
    // Furrows
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 3;
    for (let f = 1; f <= 3; f++) {
      const fy = r.y + (r.h / 4) * f;
      ctx.beginPath();
      ctx.moveTo(r.x + 14, fy);
      ctx.lineTo(r.x + r.w - 14, fy);
      ctx.stroke();
    }
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2 + 6;
    if (plot.weed) {
      drawWeed(ctx, cx, cy - 10);
    } else if (plot.crop) {
      const crop = cropById(plot.crop);
      const stage = growthStage(crop, plot.progress);
      drawPlant(ctx, crop, stage, cx, cy - 8);
      if (isMature(crop, plot.progress)) {
        ctx.fillStyle = '#ffd23d';
        rr(ctx, cx - 34, r.y + 12, 68, 22, 11);
        ctx.fill();
        text(ctx, 'RIPE!', cx, r.y + 28, 13, '#5a3a00', 'bold', 'center');
      } else if (isDormant(crop, state.season)) {
        text(ctx, `${crop.name} · dormant`, cx, r.y + 26, 13, '#cfe3f0', 'bold', 'center');
        text(ctx, `waits for ${SEASON_NAMES[crop.season]}`, cx, r.y + 44, 11, '#e8d9b8', '', 'center');
      } else {
        text(ctx, `${crop.name} · ${Math.floor(plot.progress)}/${crop.days}d`, cx, r.y + 26, 13, '#f4ead2', 'bold', 'center');
        text(ctx, crop.season === state.season ? 'in season · fast growth' : `stage ${stage + 1} of 4 · slow out of season`, cx, r.y + 44, 11, '#e8d9b8', '', 'center');
      }
    } else {
      text(ctx, 'empty bed', cx, cy, 13, '#c9a878', '', 'center');
    }
    // Moisture meter: two segments + a word, bottom-left of the bed.
    const moistLabel = plot.moisture >= 2 ? 'SOAKED' : plot.moisture === 1 ? 'MOIST' : 'DRY';
    const moistColor = plot.moisture >= 2 ? '#3fa7e0' : plot.moisture === 1 ? '#7fc4e8' : '#ffb3a0';
    const barX = r.x + 14;
    const barY = r.y + r.h - 20;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    rr(ctx, barX, barY, 52, 9, 4);
    ctx.fill();
    if (plot.moisture >= 1) {
      ctx.fillStyle = '#3fa7e0';
      rr(ctx, barX + 1, barY + 1, 24, 7, 3);
      ctx.fill();
    }
    if (plot.moisture >= 2) {
      ctx.fillStyle = '#3fa7e0';
      rr(ctx, barX + 27, barY + 1, 24, 7, 3);
      ctx.fill();
    }
    text(ctx, moistLabel, barX + 58, barY + 8, 10, moistColor, 'bold');
    if (plot.moisture === 0 && plot.crop) {
      text(ctx, 'thirsty!', r.x + r.w - 12, r.y + r.h - 16, 12, '#ffb3a0', 'bold', 'right');
    }
    if (hover) {
      ctx.strokeStyle = '#ffd23d';
      ctx.lineWidth = 3;
      rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 13);
      ctx.stroke();
    }
  }
}

function drawParticles(ctx, ui) {
  for (const p of ui.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawCursorTool(ctx, state, ui) {
  const x = ui.mouseX;
  const y = ui.mouseY;
  if (state.selectedTool === 'water') {
    drawWateringCan(ctx, x + 8, y - 6, 1.15, '#3f7fd0');
    // A ring under the can so it reads as "in hand" over the garden.
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y + 8, 12, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    drawToolIcon(ctx, state.selectedTool, x + 10, y - 4, 0.8);
  }
}

function drawToast(ctx, ui) {
  if (!ui.toast) return;
  const now = performance.now();
  if (now > ui.toast.until) {
    ui.toast = null;
    return;
  }
  const msg = ui.toast.text;
  ctx.font = 'bold 15px system-ui, -apple-system, "Segoe UI", sans-serif';
  const w = ctx.measureText(msg).width + 32;
  const x = (LAYOUT.W - w) / 2;
  const y = LAYOUT.H - 44;
  ctx.fillStyle = 'rgba(30, 46, 24, 0.92)';
  rr(ctx, x, y, w, 32, 16);
  ctx.fill();
  text(ctx, msg, x + w / 2, y + 21, 15, '#ffffff', 'bold', 'center');
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(20, 32, 18, 0.82)';
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  panel(ctx, 340, 130, 600, 460, '#f7f0da');
  text(ctx, 'How to play Sunpatch Garden', 640, 172, 24, '#2c5233', 'bold', 'center');
  const lines = [
    'Plant seeds, water them, and harvest when ripe — then sell at the market.',
    '',
    'Tools (click a bed, or press a key):',
    '  1  Watering Can — water a bed. Moisture lasts 2 days.',
    '       The can holds 6 pours; press R to refill it at the well.',
    '       It refills free every morning — and on rainy days.',
    '  2  Seeds — plant the selected seed. Q / E change the seed.',
    '  3  Shovel — clear weeds, or uproot a crop.',
    '  4  Harvest Hand — pick ripe crops into your basket.',
    '',
    'Days: a watered crop grows at day end; a thirsty one stalls.',
    'Rain waters every bed for free. Sunny days dry the soil faster.',
    'Crops grow fast in their favourite season, slow out of season;',
    'Frostberry only grows in Winter. Favourites pay +50% at market.',
    'Season goal: earn 150 coins before the season ends.',
    '',
    'Space — End Day      H — help      M — mute sound',
    '',
    'A year is 4 seasons × 7 days. Happy gardening!',
  ];
  let y = 200;
  for (const line of lines) {
    text(ctx, line, 370, y, 15, '#26301f');
    y += 24;
  }
}

export function drawGame(ctx, state, ui) {
  // Sky/ground backdrop for the whole canvas — tinted by the season.
  const pal = seasonPalette(state);
  const grad = ctx.createLinearGradient(0, 0, 0, LAYOUT.H);
  grad.addColorStop(0, pal.skyTop);
  grad.addColorStop(0.12, pal.skyMid);
  grad.addColorStop(1, pal.ground);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LAYOUT.W, LAYOUT.H);
  drawHeader(ctx, state);
  drawGarden(ctx, state, ui);
  drawCalendar(ctx, state);
  drawGoal(ctx, state);
  drawSeedShop(ctx, state);
  drawHarvest(ctx, state);
  drawToolbelt(ctx, state);
  drawHints(ctx);
  drawParticles(ctx, ui);
  drawCursorTool(ctx, state, ui);
  drawToast(ctx, ui);
  if (ui.help) drawHelp(ctx);
}
