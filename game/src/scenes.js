// The six paintings and the campaign built on them. Each scene is grown
// from a seed: hand-placed anchors keep the composition, seeded scatter
// (stars, lanterns, flowers, gulls) makes every replay a fresh painting,
// and the differences are mutations chosen from the grown elements —
// spread across the canvas so no two hide in the same corner.
import { makeRng, hashSeed } from './random.js';
import { drawElement, elementRadius, PANEL_W, PANEL_H } from './art.js';

export const LEVELS = [
  { theme: 'harbor', title: 'Harbour at Dawn', diffs: 5, time: 150, subtle: 0 },
  { theme: 'market', title: 'The Lantern Market', diffs: 6, time: 165, subtle: 0.1 },
  { theme: 'alpine', title: 'Snowfall Village', diffs: 7, time: 180, subtle: 0.25 },
  { theme: 'oasis', title: 'Caravan Oasis', diffs: 8, time: 195, subtle: 0.4 },
  { theme: 'shrine', title: 'The Forest Shrine', diffs: 9, time: 210, subtle: 0.55 },
  { theme: 'observatory', title: 'The Night Observatory', diffs: 10, time: 225, subtle: 0.7 },
  { theme: 'market', title: 'Market, Second Telling', diffs: 11, time: 235, subtle: 0.85, variant: 1 },
  { theme: 'harbor', title: 'Harbour in a Storm', diffs: 12, time: 245, subtle: 1, variant: 1 },
];

export const THEME_NAMES = {
  harbor: 'Harbour at Dawn', market: 'The Lantern Market', alpine: 'Snowfall Village',
  oasis: 'Caravan Oasis', shrine: 'The Forest Shrine', observatory: 'The Night Observatory',
};

const LIT_KINDS = new Set(['house', 'lighthouse', 'boat', 'lantern', 'tent', 'stoneLantern', 'observatory', 'windmill', 'pumpkin', 'mushroom']);
const PATTERN_KINDS = new Set(['house', 'tree', 'pine', 'palm', 'stall', 'crate', 'lantern', 'tent', 'jar', 'gate', 'snowman', 'cat', 'owl', 'flag', 'balloon', 'planet', 'sled', 'signpost', 'telescope', 'windmill', 'boat', 'mushroom', 'cactus']);
const COLOUR_KINDS = new Set(['boat', 'house', 'lantern', 'stall', 'tree', 'pine', 'flower', 'mushroom', 'tent', 'flag', 'balloon', 'kite', 'jar', 'crate', 'umbrella', 'planet', 'cat', 'owl', 'snowman']);
const FLIP_KINDS = new Set(['boat', 'cat', 'owl', 'bird', 'flag', 'kite', 'sled', 'signpost', 'telescope', 'palm', 'cactus', 'house', 'stall']);
const ANCHORS = new Set(['gate', 'observatory', 'lighthouse', 'windmill']);
const NO_DIFF = new Set(['smoke', 'firefly', 'bunting', 'bridge', 'well']);

function mutationTypes(e) {
  const types = ['size', 'shift'];
  if (!ANCHORS.has(e.kind) && e.s < 130) types.push('missing');
  if (COLOUR_KINDS.has(e.kind)) types.push('colour', 'colour');
  if (PATTERN_KINDS.has(e.kind)) types.push('pattern');
  if (LIT_KINDS.has(e.kind)) types.push('lit');
  if (FLIP_KINDS.has(e.kind)) types.push('flip');
  return types;
}

let nextId = 1;
function E(kind, x, y, s, opts = {}) {
  return {
    id: nextId++, kind, x, y, s,
    c: opts.c ?? 0, flip: !!opts.flip, pat: !!opts.pat, lit: opts.lit ?? true,
    seed: opts.seed ?? (x * 0.37 + y * 0.91), tint: opts.tint, sky: opts.sky,
    still: opts.still,
  };
}

// ---- scene builders -------------------------------------------------------
function scatter(rng, list, kind, n, x0, x1, y0, y1, s0, s1, opts = {}) {
  for (let i = 0; i < n; i++) {
    list.push(E(kind, rng.range(x0, x1), rng.range(y0, y1), rng.range(s0, s1), {
      c: rng.int(0, 5), flip: rng.chance(0.5), pat: rng.chance(0.5),
      lit: rng.chance(0.85), seed: rng.range(0, 20), ...opts,
    }));
  }
}

const BUILDERS = {
  harbor(rng, variant) {
    const els = [];
    els.push(E(variant ? 'moon' : 'sun', 128, 108, 92, { sky: '#33406e' }));
    scatter(rng, els, 'cloud', 4, 60, 540, 42, 120, 70, 112, { tint: variant ? 'rgba(70,76,110,0.95)' : 'rgba(255,226,214,0.92)' });
    scatter(rng, els, 'bird', 5, 70, 520, 60, 190, 22, 34, { tint: '#2b2d42' });
    if (variant) scatter(rng, els, 'star', 16, 30, 565, 24, 190, 7, 13);
    els.push(E('lighthouse', 512, 268, 62, { lit: true }));
    // shore houses
    const hx = [58, 138, 218, 302, 386];
    hx.forEach((x, i) => els.push(E('house', x + rng.range(-6, 6), 282, rng.range(66, 80), {
      c: rng.int(0, 5), pat: rng.chance(0.5), lit: rng.chance(0.8),
    })));
    els.push(E('tree', 24, 292, 74, { c: rng.int(0, 5), pat: rng.chance(0.5) }));
    els.push(E('tree', 452, 296, 66, { c: rng.int(0, 5), pat: rng.chance(0.5) }));
    els.push(E('windmill', 356, 196, 74, { lit: true, pat: rng.chance(0.5), still: true }));
    // boats on the water
    els.push(E('boat', 118, 392, 118, { c: rng.int(0, 5), pat: rng.chance(0.6), lit: true }));
    els.push(E('boat', 308, 428, 142, { c: rng.int(0, 5), flip: true, pat: rng.chance(0.6), lit: true }));
    els.push(E('boat', 472, 386, 96, { c: rng.int(0, 5), pat: rng.chance(0.6), lit: rng.chance(0.7) }));
    els.push(E('boat', 206, 352, 70, { c: rng.int(0, 5), flip: rng.chance(0.5), lit: false }));
    // dock foreground
    els.push(E('crate', 66, 468, 44, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('barrel', 118, 466, 40, {}));
    els.push(E('cat', 168, 458, 44, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('lantern', 536, 430, 40, { c: rng.int(0, 5), lit: true, pat: rng.chance(0.5) }));
    els.push(E('flag', 258, 452, 52, { c: rng.int(0, 5), pat: rng.chance(0.5) }));
    els.push(E('umbrella', 420, 462, 74, { c: rng.int(0, 5) }));
    scatter(rng, els, 'lantern', 3, 60, 540, 322, 340, 26, 34);
    return els;
  },
  market(rng, variant) {
    const els = [];
    els.push(E('moon', variant ? 96 : 500, 78, 74, { sky: '#3a2c5c' }));
    scatter(rng, els, 'star', 22, 24, 570, 20, 170, 6, 12);
    scatter(rng, els, 'cloud', 2, 80, 480, 46, 96, 110, 150, { tint: 'rgba(88,64,120,0.85)' });
    els.push(E('bunting', 168, 128, 300, { c: rng.int(0, 5) }));
    els.push(E('bunting', 430, 108, 290, { c: rng.int(0, 5) }));
    // lantern strings
    for (let i = 0; i < 7; i++) {
      els.push(E('lantern', 52 + i * 82 + rng.range(-8, 8), 168 + (i % 2) * 26 + rng.range(-5, 5),
        rng.range(36, 48), { c: rng.int(0, 5), lit: true, pat: rng.chance(0.45) }));
    }
    els.push(E('stall', 104, 356, 168, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('stall', 300, 372, 184, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('stall', 492, 356, 164, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('house', 196, 284, 80, { c: rng.int(0, 5), lit: true, pat: rng.chance(0.5) }));
    els.push(E('house', 404, 280, 76, { c: rng.int(0, 5), lit: rng.chance(0.85), pat: rng.chance(0.5) }));
    els.push(E('crate', 196, 456, 46, { c: rng.int(0, 5), pat: rng.chance(0.65) }));
    els.push(E('crate', 404, 460, 42, { c: rng.int(0, 5), pat: rng.chance(0.65) }));
    els.push(E('barrel', 36, 452, 44, {}));
    els.push(E('jar', 548, 448, 44, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('cat', 300, 462, 46, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('pumpkin', 118, 470, 42, { lit: rng.chance(0.7) }));
    els.push(E('signpost', 478, 448, 62, { pat: rng.chance(0.5) }));
    scatter(rng, els, 'flower', 4, 40, 555, 448, 482, 24, 32);
    return els;
  },
  alpine(rng) {
    const els = [];
    els.push(E('moon', 498, 82, 70, { sky: '#4a5f8f' }));
    scatter(rng, els, 'star', 18, 24, 570, 18, 150, 6, 11);
    scatter(rng, els, 'cloud', 3, 70, 500, 44, 110, 100, 140, { tint: 'rgba(233,238,250,0.92)' });
    scatter(rng, els, 'pine', 7, 26, 566, 238, 292, 62, 96, { pat: true });
    els.push(E('house', 128, 356, 118, { c: rng.int(0, 5), lit: true, pat: rng.chance(0.5) }));
    els.push(E('smoke', 162, 292, 60, { seed: rng.range(0, 1) }));
    els.push(E('house', 330, 372, 132, { c: rng.int(0, 5), lit: true, pat: rng.chance(0.5) }));
    els.push(E('smoke', 368, 300, 66, { seed: rng.range(0, 1) }));
    els.push(E('house', 502, 352, 104, { c: rng.int(0, 5), lit: rng.chance(0.85), pat: rng.chance(0.5) }));
    els.push(E('pine', 232, 386, 108, { c: rng.int(0, 5), pat: true }));
    els.push(E('pine', 44, 410, 92, { c: rng.int(0, 5), pat: rng.chance(0.8) }));
    els.push(E('pine', 556, 416, 98, { c: rng.int(0, 5), pat: true }));
    els.push(E('snowman', 438, 442, 74, { c: rng.int(0, 5), pat: rng.chance(0.55) }));
    els.push(E('sled', 196, 462, 84, { pat: rng.chance(0.65) }));
    els.push(E('lantern', 282, 442, 40, { c: rng.int(0, 5), lit: true, pat: rng.chance(0.5) }));
    els.push(E('cat', 96, 462, 42, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('flag', 512, 448, 54, { c: rng.int(0, 5), pat: rng.chance(0.5) }));
    els.push(E('crate', 356, 466, 40, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    scatter(rng, els, 'bird', 3, 80, 460, 90, 170, 20, 30, { tint: '#33415e' });
    return els;
  },
  oasis(rng) {
    const els = [];
    els.push(E('sun', 470, 104, 96, {}));
    scatter(rng, els, 'cloud', 3, 60, 420, 44, 116, 96, 140, { tint: 'rgba(255,214,186,0.92)' });
    scatter(rng, els, 'bird', 4, 60, 400, 70, 180, 20, 30, { tint: '#5a3428' });
    els.push(E('kite', 150, 128, 62, { c: rng.int(0, 5) }));
    els.push(E('palm', 84, 330, 150, { pat: rng.chance(0.7) }));
    els.push(E('palm', 516, 322, 164, { flip: true, pat: rng.chance(0.7) }));
    els.push(E('palm', 402, 296, 112, { pat: rng.chance(0.6) }));
    els.push(E('tent', 196, 368, 148, { c: rng.int(0, 5), lit: rng.chance(0.7), pat: rng.chance(0.6) }));
    els.push(E('tent', 352, 392, 128, { c: rng.int(0, 5), lit: rng.chance(0.7), pat: rng.chance(0.6) }));
    els.push(E('cactus', 52, 430, 78, { pat: rng.chance(0.6) }));
    els.push(E('cactus', 556, 442, 66, { flip: true, pat: rng.chance(0.6) }));
    els.push(E('jar', 282, 452, 48, { c: rng.int(0, 5), pat: rng.chance(0.65) }));
    els.push(E('jar', 452, 462, 40, { c: rng.int(0, 5), pat: rng.chance(0.65) }));
    els.push(E('crate', 116, 462, 44, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('lantern', 306, 330, 38, { c: rng.int(0, 5), lit: true, pat: rng.chance(0.5) }));
    els.push(E('flag', 196, 272, 50, { c: rng.int(0, 5), pat: rng.chance(0.5) }));
    els.push(E('cat', 508, 468, 42, { c: rng.int(0, 5), pat: rng.chance(0.6), flip: true }));
    scatter(rng, els, 'flower', 5, 40, 555, 440, 484, 22, 30);
    return els;
  },
  shrine(rng) {
    const els = [];
    els.push(E('moon', 104, 84, 72, { sky: '#173f3a' }));
    scatter(rng, els, 'star', 16, 24, 570, 18, 150, 6, 11);
    scatter(rng, els, 'tree', 6, 30, 562, 210, 270, 96, 140, { pat: rng.chance(0.5) });
    els.push(E('gate', 296, 322, 196, { pat: rng.chance(0.65) }));
    els.push(E('stoneLantern', 158, 402, 76, { lit: true }));
    els.push(E('stoneLantern', 434, 402, 76, { lit: true }));
    els.push(E('tree', 66, 372, 132, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('tree', 530, 366, 126, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('owl', 92, 300, 48, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('bridge', 296, 468, 190, {}));
    els.push(E('mushroom', 108, 462, 46, { c: rng.int(0, 5), pat: true, lit: rng.chance(0.6) }));
    els.push(E('mushroom', 478, 466, 40, { c: rng.int(0, 5), pat: rng.chance(0.7), lit: rng.chance(0.6) }));
    els.push(E('cat', 386, 462, 44, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('lantern', 216, 348, 38, { c: rng.int(0, 5), lit: true, pat: rng.chance(0.5) }));
    els.push(E('lantern', 380, 348, 38, { c: rng.int(0, 5), lit: true, pat: rng.chance(0.5) }));
    els.push(E('signpost', 186, 456, 58, { pat: rng.chance(0.5) }));
    scatter(rng, els, 'flower', 6, 36, 558, 432, 486, 22, 30);
    scatter(rng, els, 'firefly', 10, 40, 555, 180, 440, 7, 10);
    scatter(rng, els, 'bird', 2, 300, 520, 70, 140, 20, 28, { tint: '#0f2c28' });
    return els;
  },
  observatory(rng) {
    const els = [];
    els.push(E('moon', 512, 82, 78, { sky: '#1c2340' }));
    scatter(rng, els, 'star', 34, 20, 572, 16, 250, 5, 12);
    els.push(E('planet', 128, 104, 66, { c: rng.int(0, 5), pat: true }));
    els.push(E('planet', 330, 70, 42, { c: rng.int(0, 5), pat: rng.chance(0.5) }));
    scatter(rng, els, 'cloud', 2, 90, 470, 130, 180, 110, 140, { tint: 'rgba(64,72,112,0.9)' });
    els.push(E('observatory', 210, 348, 196, { lit: true, pat: rng.chance(0.6) }));
    els.push(E('telescope', 420, 392, 118, { pat: rng.chance(0.6) }));
    els.push(E('house', 512, 408, 92, { c: rng.int(0, 5), lit: true, pat: rng.chance(0.5) }));
    els.push(E('pine', 62, 396, 116, { c: rng.int(0, 5), pat: false }));
    els.push(E('pine', 330, 430, 88, { c: rng.int(0, 5), pat: false }));
    els.push(E('pine', 566, 330, 84, { c: rng.int(0, 5), pat: false }));
    els.push(E('owl', 70, 318, 46, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('lantern', 118, 456, 40, { c: rng.int(0, 5), lit: true, pat: rng.chance(0.5) }));
    els.push(E('cat', 282, 462, 44, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('tent', 470, 466, 76, { c: rng.int(0, 5), lit: rng.chance(0.75), pat: rng.chance(0.6) }));
    els.push(E('crate', 368, 470, 38, { c: rng.int(0, 5), pat: rng.chance(0.6) }));
    els.push(E('flag', 210, 452, 50, { c: rng.int(0, 5), pat: rng.chance(0.5) }));
    scatter(rng, els, 'flower', 4, 36, 558, 452, 486, 20, 28);
    scatter(rng, els, 'firefly', 6, 40, 555, 300, 450, 6, 9);
    return els;
  },
};

// ---- backgrounds ----------------------------------------------------------
function skyGrad(g, stops) {
  const grad = g.createLinearGradient(0, 0, 0, PANEL_H);
  for (const [at, colour] of stops) grad.addColorStop(at, colour);
  g.fillStyle = grad;
  g.fillRect(0, 0, PANEL_W, PANEL_H);
}
function hill(g, baseY, amp, colour, seed) {
  g.fillStyle = colour;
  g.beginPath();
  g.moveTo(0, PANEL_H);
  g.lineTo(0, baseY);
  for (let x = 0; x <= PANEL_W; x += 24) {
    g.lineTo(x, baseY + Math.sin(x * 0.011 + seed) * amp + Math.sin(x * 0.004 + seed * 2) * amp * 0.6);
  }
  g.lineTo(PANEL_W, PANEL_H);
  g.closePath(); g.fill();
}

const BACKGROUNDS = {
  harbor(g, variant, t) {
    skyGrad(g, variant
      ? [[0, '#232a4d'], [0.45, '#3d4470'], [0.68, '#7a5c7e'], [1, '#2c3e63']]
      : [[0, '#33406e'], [0.42, '#8a5a7d'], [0.66, '#e88ca0'], [1, '#f7c59f']]);
    hill(g, 252, 16, variant ? '#2e3557' : '#5c4a72', 1.7);
    // sea
    const sea = g.createLinearGradient(0, 318, 0, PANEL_H);
    sea.addColorStop(0, variant ? '#27436b' : '#3d6e8f');
    sea.addColorStop(1, variant ? '#16283f' : '#23405e');
    g.fillStyle = sea; g.fillRect(0, 318, PANEL_W, PANEL_H - 318);
    g.strokeStyle = 'rgba(255,230,200,0.35)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      const y = 332 + (i * 37) % 150;
      const x = ((i * 149) % 540) + 20 + Math.sin(t * 1.3 + i) * 4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 22 + (i % 4) * 7, y); g.stroke();
    }
    // shore + dock
    g.fillStyle = variant ? '#3a3350' : '#6b4a5e';
    g.fillRect(0, 306, PANEL_W, 16);
    g.fillStyle = '#5a4030';
    g.fillRect(0, 478, PANEL_W, 22);
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2;
    for (let x = 18; x < PANEL_W; x += 44) {
      g.beginPath(); g.moveTo(x, 478); g.lineTo(x, 500); g.stroke();
    }
  },
  market(g, variant) {
    skyGrad(g, variant
      ? [[0, '#2a2450'], [0.55, '#4a3570'], [1, '#8a4a63']]
      : [[0, '#2c2450'], [0.55, '#54386e'], [1, '#9d5c63']]);
    // rooftops silhouette
    g.fillStyle = variant ? '#372c5c' : '#33264f';
    const roofs = [[0, 210, 90], [80, 178, 110], [180, 222, 96], [268, 186, 120], [380, 216, 100], [472, 182, 120]];
    for (const [x, y, w] of roofs) {
      g.fillRect(x, y, w, 300 - y);
      g.beginPath();
      g.moveTo(x - 6, y); g.lineTo(x + w / 2, y - 34); g.lineTo(x + w + 6, y);
      g.closePath(); g.fill();
    }
    g.fillStyle = 'rgba(255,209,102,0.75)';
    for (let i = 0; i < 30; i++) {
      const x = 18 + ((i * 97) % 556), y = 226 + ((i * 53) % 62);
      if (i % 3) g.fillRect(x, y, 7, 10);
    }
    // street
    const st = g.createLinearGradient(0, 400, 0, PANEL_H);
    st.addColorStop(0, '#4a3358'); st.addColorStop(1, '#2e2044');
    g.fillStyle = st; g.fillRect(0, 404, PANEL_W, PANEL_H - 404);
    g.strokeStyle = 'rgba(255,209,102,0.14)'; g.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      g.beginPath(); g.ellipse(80 + i * 76, 452 + (i % 2) * 22, 34, 8, 0, 0, Math.PI * 2); g.stroke();
    }
  },
  alpine(g) {
    skyGrad(g, [[0, '#3d5480'], [0.5, '#7d94bd'], [0.78, '#d9b8c4'], [1, '#f2d5c4']]);
    // peaks
    for (const [x, h, w, c] of [[90, 230, 300, '#5c719e'], [300, 280, 340, '#4a5f8f'], [510, 220, 300, '#667fae']]) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(x - w / 2, 330); g.lineTo(x, 330 - h); g.lineTo(x + w / 2, 330);
      g.closePath(); g.fill();
      g.fillStyle = '#f4f8ff';
      g.beginPath();
      g.moveTo(x - w * 0.14, 330 - h * 0.72);
      g.lineTo(x, 330 - h);
      g.lineTo(x + w * 0.14, 330 - h * 0.72);
      g.lineTo(x + w * 0.05, 330 - h * 0.64);
      g.lineTo(x, 330 - h * 0.7);
      g.lineTo(x - w * 0.06, 330 - h * 0.63);
      g.closePath(); g.fill();
    }
    hill(g, 330, 12, '#dbe7f5', 4.2);
    hill(g, 404, 10, '#eef4fc', 8.9);
    g.fillStyle = 'rgba(160,190,225,0.35)';
    for (let i = 0; i < 16; i++) {
      g.beginPath();
      g.ellipse(30 + ((i * 131) % 540), 420 + ((i * 47) % 66), 26, 5, 0, 0, Math.PI * 2);
      g.fill();
    }
  },
  oasis(g) {
    skyGrad(g, [[0, '#7a4a7e'], [0.45, '#d97b6c'], [0.72, '#f2a65a'], [1, '#f7c59f']]);
    hill(g, 288, 26, '#d98e5f', 2.3);
    hill(g, 348, 20, '#e8a96b', 6.1);
    hill(g, 424, 12, '#f0bc7e', 11.4);
    // pond
    const pond = g.createLinearGradient(0, 428, 0, 492);
    pond.addColorStop(0, '#7fc8bc'); pond.addColorStop(1, '#3d8f8a');
    g.fillStyle = pond;
    g.beginPath(); g.ellipse(296, 462, 168, 30, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,246,224,0.55)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const x = 180 + i * 32, y = 452 + (i % 3) * 9;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18, y); g.stroke();
    }
  },
  shrine(g) {
    skyGrad(g, [[0, '#123330'], [0.55, '#1d4a42'], [1, '#2d6a5a']]);
    hill(g, 236, 22, '#173f36', 3.1);
    hill(g, 316, 16, '#1f5044', 7.7);
    // stone path to the gate
    g.fillStyle = '#9db4a0';
    g.beginPath();
    g.moveTo(268, 500); g.lineTo(288, 392); g.lineTo(308, 392); g.lineTo(336, 500);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(23,63,54,0.4)'; g.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const y = 404 + i * 22, w = 12 + i * 5;
      g.beginPath(); g.moveTo(297 - w, y); g.lineTo(297 + w, y); g.stroke();
    }
    // stream under the bridge
    g.fillStyle = 'rgba(127,200,188,0.5)';
    g.beginPath(); g.ellipse(296, 486, 190, 16, 0, 0, Math.PI * 2); g.fill();
    hill(g, 452, 8, '#26594a', 13.2);
  },
  observatory(g, t) {
    skyGrad(g, [[0, '#11162e'], [0.6, '#1c2340'], [1, '#2c3557']]);
    // milky way band
    g.save();
    g.translate(296, 130); g.rotate(-0.42);
    const mw = g.createLinearGradient(0, -52, 0, 52);
    mw.addColorStop(0, 'rgba(200,210,255,0)');
    mw.addColorStop(0.5, 'rgba(200,210,255,0.20)');
    mw.addColorStop(1, 'rgba(200,210,255,0)');
    g.fillStyle = mw; g.fillRect(-420, -52, 840, 104);
    g.restore();
    hill(g, 330, 18, '#232c4a', 5.5);
    hill(g, 420, 12, '#1a2138', 9.3);
  },
};

// ---- growing a painting ---------------------------------------------------
const EXTRA_KINDS = ['flower', 'lantern', 'bird', 'mushroom', 'jar', 'flag', 'balloon', 'star', 'pumpkin'];

export function growScene(levelIndex, seed, diffOverride) {
  const level = LEVELS[levelIndex];
  const rng = makeRng(hashSeed(level.theme, levelIndex, seed));
  const elements = BUILDERS[level.theme](rng, level.variant);
  const want = diffOverride ?? level.diffs;

  const candidates = rng.shuffle(elements.filter((e) => !NO_DIFF.has(e.kind) && e.s >= 20));
  const diffs = [];
  const used = new Set();
  // Remix paintings open with a paired change: two elements of a kind
  // exchange colours, so each looks plausible alone and only the pair
  // gives it away.
  if (level.variant) {
    const byKind = new Map();
    for (const e of candidates) {
      if (!COLOUR_KINDS.has(e.kind)) continue;
      if (!byKind.has(e.kind)) byKind.set(e.kind, []);
      byKind.get(e.kind).push(e);
    }
    const pairs = [...byKind.values()].filter((list) =>
      list.length >= 2 && list.some((a) => list.some((b) => b !== a && b.c % 6 !== a.c % 6 &&
        Math.hypot(a.x - b.x, a.y - b.y) > 150)));
    if (pairs.length) {
      const list = rng.pick(pairs);
      outer: for (const a of rng.shuffle(list)) {
        for (const b of rng.shuffle(list)) {
          if (a === b || a.c % 6 === b.c % 6) continue;
          if (Math.hypot(a.x - b.x, a.y - b.y) <= 150) continue;
          for (const [e, other] of [[a, b], [b, a]]) {
            used.add(e.id);
            diffs.push({
              id: diffs.length, elementId: e.id, kind: e.kind,
              mutation: { type: 'swap', c: other.c },
              x: e.x, y: e.y, r: elementRadius(e), found: false,
            });
          }
          break outer;
        }
      }
    }
  }
  // Greedy spread: prefer candidates far from ones already chosen.
  let minDist = 118;
  while (diffs.length < want && minDist > 30) {
    for (const e of candidates) {
      if (diffs.length >= want) break;
      if (used.has(e.id)) continue;
      if (diffs.some((d) => Math.hypot(d.x - e.x, d.y - e.y) < minDist)) continue;
      used.add(e.id);
      // Prefer a mutation type this painting has not used yet, so a level
      // mixes colour, missing, lit, pattern… instead of five size changes.
      const options = mutationTypes(e);
      const fresh = options.filter((ty) => !diffs.some((d) => d.mutation.type === ty));
      const type = rng.pick(fresh.length && rng.chance(0.85) ? fresh : options);
      const mutation = { type };
      if (type === 'size') mutation.big = rng.chance(0.5);
      if (type === 'shift') { mutation.dir = e.x > PANEL_W - 90 ? -1 : rng.chance(0.5) ? 1 : -1; mutation.dy = rng.range(-8, 8); }
      diffs.push({
        id: diffs.length, elementId: e.id, kind: e.kind, mutation,
        x: e.x + (type === 'shift' ? mutation.dir * 12 : 0), y: e.y,
        r: elementRadius(e), found: false,
      });
    }
    minDist -= 22;
  }
  // One "extra" difference: an element that only exists in the second
  // telling, planted in a quiet corner.
  if (diffs.length < want) {
    for (let tries = 0; tries < 60 && diffs.length < want; tries++) {
      const kind = rng.pick(EXTRA_KINDS);
      const e = E(kind, rng.range(52, PANEL_W - 52), kind === 'bird' || kind === 'balloon' || kind === 'star'
        ? rng.range(52, 190) : rng.range(400, 468), rng.range(30, 46), {
        c: rng.int(0, 5), pat: rng.chance(0.5), lit: true, seed: rng.range(0, 20),
      });
      if (diffs.some((d) => Math.hypot(d.x - e.x, d.y - e.y) < 80)) continue;
      diffs.push({
        id: diffs.length, elementId: e.id, kind, mutation: { type: 'extra' },
        x: e.x, y: e.y, r: elementRadius(e), found: false, extra: e,
      });
    }
  }
  return { level, levelIndex, seed, elements, diffs };
}

// Paint one panel. side 0 = the first telling, side 1 = the second.
export function paintPanel(g, scene, side, t) {
  g.save();
  g.beginPath(); g.rect(0, 0, PANEL_W, PANEL_H); g.clip();
  BACKGROUNDS[scene.level.theme](g, scene.level.variant, t);
  const byId = new Map();
  if (side === 1) for (const d of scene.diffs) byId.set(d.elementId, d.mutation);
  for (const e of scene.elements) {
    drawElement(g, e, side === 1 ? byId.get(e.id) : null, t, scene.level.subtle);
  }
  if (side === 1) {
    for (const d of scene.diffs) if (d.extra) drawElement(g, d.extra, d.mutation, t, scene.level.subtle);
  }
  // inner frame shading
  const vg = g.createRadialGradient(PANEL_W / 2, PANEL_H / 2, PANEL_H * 0.42, PANEL_W / 2, PANEL_H / 2, PANEL_H * 0.86);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(10,6,24,0.28)');
  g.fillStyle = vg; g.fillRect(0, 0, PANEL_W, PANEL_H);
  g.restore();
}
