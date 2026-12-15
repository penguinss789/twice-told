// Painting the pictures. Every scene is drawn from a list of elements
// (a boat, a lantern, a pine, a cat…) on a canvas; the right-hand painting
// is the same list with a few elements mutated. Because both panels render
// through this one painter, a difference is exactly one element drawn
// differently — never a rendering accident.
//
// Element: { kind, x, y, s, c, flip, pat, lit, seed }
//   x,y in panel space (592x500), s = size in px (roughly its width),
//   c = colour index into the kind's palette, pat = pattern variant,
//   lit = windows/lanterns glowing.
// Mutation (right panel only): { type, ... } where type is one of
//   missing | extra | colour | size | flip | lit | pattern | shift

export const PANEL_W = 592;
export const PANEL_H = 500;

const PALETTES = {
  boat: ['#e4572e', '#2e86ab', '#f2b134', '#7fb069', '#9b5de5', '#ef476f'],
  house: ['#f4e1c1', '#e8b4b8', '#a8dadc', '#f6bd60', '#cdb4db', '#b7e4c7'],
  roof: ['#9d3b3b', '#5b4a8a', '#2f6690', '#bc6c25', '#606c38', '#7f5539'],
  lantern: ['#ffb703', '#fb8500', '#ef476f', '#ffd166', '#06d6a0', '#f15bb5'],
  stall: ['#e63946', '#2a9d8f', '#f4a261', '#6d597a', '#457b9d', '#e9c46a'],
  tree: ['#2d6a4f', '#40916c', '#74c69d', '#1b4332', '#95d5b2', '#52796f'],
  pine: ['#1b4332', '#2d6a4f', '#40916c', '#081c15', '#52796f', '#74c69d'],
  flower: ['#ef476f', '#ffd166', '#f15bb5', '#ff8fa3', '#c77dff', '#ff9770'],
  mushroom: ['#e63946', '#f4a261', '#9d4edd', '#e76f51', '#d62828', '#bc6c25'],
  tent: ['#e76f51', '#2a9d8f', '#e9c46a', '#9b5de5', '#457b9d', '#ef476f'],
  flag: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f15bb5', '#ff9770'],
  balloon: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#9b5de5', '#ff9770'],
  kite: ['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#f15bb5', '#ff9770'],
  jar: ['#bc6c25', '#9d4edd', '#2a9d8f', '#e63946', '#457b9d', '#dda15e'],
  crate: ['#b08968', '#7f5539', '#9c6644', '#606c38', '#a98467', '#6f1d1b'],
  umbrella: ['#ef476f', '#ffd166', '#118ab2', '#06d6a0', '#f15bb5', '#ff9770'],
  planet: ['#f4a261', '#a8dadc', '#e8b4b8', '#cdb4db', '#ffd166', '#95d5b2'],
  cat: ['#3a3348', '#e8e3d9', '#c97b4a', '#6b705c', '#22223b', '#b08968'],
  owl: ['#7f5539', '#606c38', '#9d4edd', '#457b9d', '#bc6c25', '#5b4a8a'],
  scarf: ['#e63946', '#118ab2', '#ffd166', '#06d6a0', '#f15bb5', '#ff9770'],
};

export function palette(kind) { return PALETTES[kind] || PALETTES.flag; }

// Click radius per kind, as a fraction of element size (min 20px in game).
export const RADIUS = {
  boat: 0.55, house: 0.55, lighthouse: 0.5, lantern: 0.75, stall: 0.55,
  tree: 0.5, pine: 0.45, tent: 0.55, palm: 0.5, gate: 0.55, observatory: 0.55,
  telescope: 0.6, windmill: 0.55, snowman: 0.6, cat: 0.7, owl: 0.7,
  cloud: 0.5, bird: 0.9, star: 1.4, planet: 0.7, moon: 0.6, sun: 0.6,
  flower: 0.9, mushroom: 0.8, crate: 0.65, barrel: 0.7, jar: 0.8,
  flag: 0.8, bunting: 0.5, balloon: 0.65, kite: 0.65, umbrella: 0.6,
  stoneLantern: 0.7, firefly: 1.6, cactus: 0.6, sled: 0.65, signpost: 0.7,
  well: 0.6, bridge: 0.5, smoke: 0.7, pumpkin: 0.75,
};

// ---- small shape helpers -------------------------------------------------
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
function ell(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
function tri(g, x1, y1, x2, y2, x3, y3) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.lineTo(x3, y3); g.closePath();
}
function fill(g, colour) { g.fillStyle = colour; g.fill(); }
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const gg = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${gg},${b})`;
}
function glow(g, x, y, r, colour, alpha) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, colour);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.save(); g.globalAlpha = alpha; g.fillStyle = grad;
  circ(g, x, y, r); g.fill(); g.restore();
}

// ---- element painters (drawn centred on 0,0, width ≈ s) ------------------
const PAINTERS = {
  sun(g, e, t) {
    glow(g, 0, 0, e.s * 1.5, '#ffd166', 0.55);
    circ(g, 0, 0, e.s * 0.42); fill(g, '#ffd166');
    circ(g, 0, 0, e.s * 0.34); fill(g, '#ffe29a');
  },
  moon(g, e) {
    glow(g, 0, 0, e.s * 1.3, '#f4f1de', 0.35);
    g.beginPath();
    g.arc(0, 0, e.s * 0.42, Math.PI * 0.32, Math.PI * 1.68);
    g.quadraticCurveTo(-e.s * 0.16, 0, Math.cos(Math.PI * 0.32) * e.s * 0.42, Math.sin(Math.PI * 0.32) * e.s * 0.42);
    g.closePath(); fill(g, '#f4f1de');
    circ(g, -e.s * 0.2, e.s * 0.14, e.s * 0.055); fill(g, '#ddd6bd');
    circ(g, -e.s * 0.12, -e.s * 0.18, e.s * 0.04); fill(g, '#ddd6bd');
  },
  cloud(g, e) {
    const c = e.tint || 'rgba(255,244,230,0.92)';
    ell(g, 0, 0, e.s * 0.5, e.s * 0.2); fill(g, c);
    ell(g, -e.s * 0.26, e.s * 0.05, e.s * 0.3, e.s * 0.16); fill(g, c);
    ell(g, e.s * 0.24, e.s * 0.04, e.s * 0.34, e.s * 0.18); fill(g, c);
    ell(g, e.s * 0.02, -e.s * 0.12, e.s * 0.3, e.s * 0.2); fill(g, c);
  },
  bird(g, e, t) {
    const flap = Math.sin(t * 6 + e.seed) * e.s * 0.12;
    g.strokeStyle = e.tint || '#2b2d42'; g.lineWidth = Math.max(1.6, e.s * 0.09);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-e.s * 0.5, flap);
    g.quadraticCurveTo(-e.s * 0.18, -e.s * 0.22, 0, 0);
    g.quadraticCurveTo(e.s * 0.18, -e.s * 0.22, e.s * 0.5, flap);
    g.stroke();
  },
  star(g, e, t) {
    const tw = 0.75 + 0.25 * Math.sin(t * 3 + e.seed * 7);
    g.save(); g.globalAlpha = tw;
    const r = e.s * 0.5;
    tri(g, 0, -r, r * 0.22, -r * 0.22, r, 0); tri(g, 0, r, -r * 0.22, r * 0.22, -r, 0);
    g.fillStyle = '#fff3c4';
    g.beginPath();
    g.moveTo(0, -r); g.quadraticCurveTo(0, 0, r, 0); g.quadraticCurveTo(0, 0, 0, r);
    g.quadraticCurveTo(0, 0, -r, 0); g.quadraticCurveTo(0, 0, 0, -r);
    g.fill(); g.restore();
  },
  planet(g, e) {
    const c = palette('planet')[e.c % 6];
    circ(g, 0, 0, e.s * 0.34); fill(g, c);
    g.save(); circ(g, 0, 0, e.s * 0.34); g.clip();
    ell(g, -e.s * 0.1, -e.s * 0.12, e.s * 0.4, e.s * 0.1); fill(g, shade(c, 0.82));
    ell(g, e.s * 0.08, e.s * 0.14, e.s * 0.4, e.s * 0.09); fill(g, shade(c, 1.12));
    g.restore();
    if (e.pat) { // ring
      g.strokeStyle = shade(c, 1.25); g.lineWidth = e.s * 0.07;
      ell(g, 0, e.s * 0.04, e.s * 0.55, e.s * 0.16, -0.28); g.stroke();
    }
  },
  house(g, e) {
    const wall = palette('house')[e.c % 6];
    const roof = palette('roof')[(e.c + 2) % 6];
    const w = e.s, h = e.s * 0.78;
    rr(g, -w / 2, -h * 0.1, w, h * 0.62, 3); fill(g, wall);
    rr(g, -w / 2, -h * 0.1, w, h * 0.14, 3); fill(g, shade(wall, 0.88));
    tri(g, -w * 0.58, -h * 0.08, w * 0.58, -h * 0.08, 0, -h * 0.62); fill(g, roof);
    tri(g, 0, -h * 0.62, w * 0.58, -h * 0.08, w * 0.1, -h * 0.08); fill(g, shade(roof, 0.82));
    // chimney
    rr(g, w * 0.24, -h * 0.62, w * 0.13, h * 0.3, 2); fill(g, shade(wall, 0.75));
    // door + windows (lit windows are a classic difference)
    rr(g, -w * 0.09, h * 0.14, w * 0.18, h * 0.38, w * 0.08); fill(g, shade(roof, 0.9));
    circ(g, w * 0.045, h * 0.33, w * 0.02); fill(g, '#ffd166');
    for (const wx of [-w * 0.34, w * 0.24]) {
      rr(g, wx, h * 0.08, w * 0.17, h * 0.2, 2);
      fill(g, e.lit ? '#ffd166' : '#33526b');
      if (e.lit) glow(g, wx + w * 0.085, h * 0.18, w * 0.24, '#ffd166', 0.5);
      g.strokeStyle = shade(wall, 0.7); g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(wx + w * 0.085, h * 0.08); g.lineTo(wx + w * 0.085, h * 0.28);
      g.moveTo(wx, h * 0.18); g.lineTo(wx + w * 0.17, h * 0.18); g.stroke();
    }
    if (e.pat) { // striped awning over the door
      for (let i = 0; i < 5; i++) {
        g.fillStyle = i % 2 ? '#f4f1de' : roof;
        g.fillRect(-w * 0.2 + i * w * 0.08, h * 0.02, w * 0.08, h * 0.1);
      }
    }
  },
  lighthouse(g, e, t) {
    const w = e.s, h = e.s * 2.1;
    if (e.lit) {
      g.save(); g.globalAlpha = 0.16 + 0.05 * Math.sin(t * 1.4);
      tri(g, 0, -h * 0.46, w * 3.4, -h * 0.72, w * 3.4, -h * 0.2);
      fill(g, '#ffe29a'); g.restore();
    }
    for (let i = 0; i < 4; i++) {
      const y0 = h * 0.5 - (i + 1) * h * 0.21, y1 = h * 0.5 - i * h * 0.21;
      const w0 = w * (0.42 - i * 0.045), w1 = w * (0.42 - (i - 1) * 0.045);
      g.beginPath();
      g.moveTo(-w1 / 2, y1); g.lineTo(w1 / 2, y1); g.lineTo(w0 / 2, y0); g.lineTo(-w0 / 2, y0);
      g.closePath(); fill(g, i % 2 ? '#f4f1de' : '#d64545');
    }
    rr(g, -w * 0.3, -h * 0.42, w * 0.6, h * 0.09, 2); fill(g, '#2b2d42');
    rr(g, -w * 0.2, -h * 0.56, w * 0.4, h * 0.15, 2);
    fill(g, e.lit ? '#ffd166' : '#33526b');
    if (e.lit) glow(g, 0, -h * 0.48, w * 0.9, '#ffd166', 0.65);
    tri(g, -w * 0.3, -h * 0.56, w * 0.3, -h * 0.56, 0, -h * 0.72); fill(g, '#2b2d42');
    rr(g, -w * 0.08, h * 0.3, w * 0.16, h * 0.2, w * 0.07); fill(g, '#2b2d42');
  },
  boat(g, e, t) {
    const c = palette('boat')[e.c % 6];
    const bob = Math.sin(t * 1.6 + e.seed) * e.s * 0.02;
    g.translate(0, bob);
    const w = e.s;
    // hull
    g.beginPath();
    g.moveTo(-w * 0.5, 0); g.lineTo(w * 0.5, 0); g.lineTo(w * 0.36, w * 0.24);
    g.lineTo(-w * 0.34, w * 0.24); g.closePath(); fill(g, c);
    g.fillStyle = shade(c, 0.75); g.fillRect(-w * 0.5, -w * 0.05, w, w * 0.06);
    if (e.pat) { g.fillStyle = '#f4f1de'; g.fillRect(-w * 0.42, w * 0.1, w * 0.84, w * 0.05); }
    // mast + sails
    g.strokeStyle = '#6f4e37'; g.lineWidth = Math.max(2, w * 0.035);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -w * 0.78); g.stroke();
    tri(g, w * 0.04, -w * 0.74, w * 0.04, -w * 0.08, w * 0.42, -w * 0.08);
    fill(g, '#fbf6ea');
    tri(g, -w * 0.04, -w * 0.66, -w * 0.04, -w * 0.08, -w * 0.34, -w * 0.08);
    fill(g, shade(c, 1.25));
    // flag on the mast
    tri(g, 0, -w * 0.78, w * 0.2, -w * 0.72, 0, -w * 0.66);
    fill(g, palette('flag')[(e.c + 3) % 6]);
    // lantern at the stern
    if (e.lit) { circ(g, -w * 0.46, -w * 0.14, w * 0.05); fill(g, '#ffd166'); glow(g, -w * 0.46, -w * 0.14, w * 0.22, '#ffd166', 0.6); }
  },
  tree(g, e) {
    const c = palette('tree')[e.c % 6];
    g.fillStyle = '#6f4e37';
    g.fillRect(-e.s * 0.045, 0, e.s * 0.09, e.s * 0.42);
    circ(g, 0, -e.s * 0.28, e.s * 0.36); fill(g, c);
    circ(g, -e.s * 0.28, -e.s * 0.08, e.s * 0.26); fill(g, shade(c, 1.1));
    circ(g, e.s * 0.28, -e.s * 0.08, e.s * 0.26); fill(g, shade(c, 0.9));
    circ(g, -e.s * 0.12, -e.s * 0.42, e.s * 0.2); fill(g, shade(c, 1.18));
    if (e.pat) { // fruit
      g.fillStyle = '#ef476f';
      for (const [fx, fy] of [[-0.2, -0.3], [0.14, -0.44], [0.3, -0.12], [-0.34, -0.06], [0.02, -0.16]]) {
        circ(g, fx * e.s, fy * e.s, e.s * 0.045); g.fill();
      }
    }
  },
  pine(g, e) {
    const c = palette('pine')[e.c % 6];
    g.fillStyle = '#5a3d2b';
    g.fillRect(-e.s * 0.04, e.s * 0.28, e.s * 0.08, e.s * 0.24);
    for (let i = 0; i < 3; i++) {
      const w = e.s * (0.62 - i * 0.15), y = e.s * (0.34 - i * 0.3);
      tri(g, -w / 2, y, w / 2, y, 0, y - e.s * 0.42);
      fill(g, shade(c, 0.9 + i * 0.12));
      if (e.pat) { // snow on the boughs
        tri(g, -w * 0.28, y - e.s * 0.2, w * 0.28, y - e.s * 0.2, 0, y - e.s * 0.42);
        fill(g, 'rgba(244,248,255,0.9)');
      }
    }
  },
  palm(g, e) {
    g.strokeStyle = '#8a5a3b'; g.lineWidth = e.s * 0.07; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, e.s * 0.5);
    g.quadraticCurveTo(e.s * 0.06, 0, e.s * 0.22, -e.s * 0.42); g.stroke();
    g.strokeStyle = '#2d6a4f'; g.lineWidth = e.s * 0.05;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.95 + i * Math.PI * 0.19;
      g.beginPath(); g.moveTo(e.s * 0.22, -e.s * 0.42);
      g.quadraticCurveTo(
        e.s * 0.22 + Math.cos(a) * e.s * 0.34, -e.s * 0.42 + Math.sin(a) * e.s * 0.3 - e.s * 0.08,
        e.s * 0.22 + Math.cos(a) * e.s * 0.52, -e.s * 0.42 + Math.sin(a) * e.s * 0.42 + e.s * 0.1);
      g.stroke();
    }
    if (e.pat) {
      g.fillStyle = '#bc6c25';
      circ(g, e.s * 0.16, -e.s * 0.36, e.s * 0.06); g.fill();
      circ(g, e.s * 0.28, -e.s * 0.34, e.s * 0.055); g.fill();
    }
  },
  lantern(g, e, t) {
    const c = palette('lantern')[e.c % 6];
    const sway = Math.sin(t * 1.8 + e.seed * 5) * e.s * 0.03;
    g.translate(sway, 0);
    g.strokeStyle = 'rgba(30,24,48,0.8)'; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(0, -e.s * 0.85); g.lineTo(0, -e.s * 0.34); g.stroke();
    if (e.lit) glow(g, 0, 0, e.s * 1.15, c, 0.5);
    ell(g, 0, 0, e.s * 0.34, e.s * 0.42); fill(g, e.lit ? c : shade(c, 0.55));
    g.strokeStyle = shade(c, 0.7); g.lineWidth = 1.3;
    for (const k of [-0.2, 0, 0.2]) {
      g.beginPath(); g.ellipse(0, 0, Math.abs(k) * e.s + 1, e.s * 0.42, 0, 0, Math.PI * 2); g.stroke();
    }
    if (e.pat) { circ(g, 0, 0, e.s * 0.13); fill(g, '#fbf6ea'); }
    g.fillStyle = '#8a5a2b';
    g.fillRect(-e.s * 0.14, -e.s * 0.46, e.s * 0.28, e.s * 0.09);
    g.fillRect(-e.s * 0.14, e.s * 0.37, e.s * 0.28, e.s * 0.09);
    g.strokeStyle = '#d64545'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, e.s * 0.46); g.lineTo(0, e.s * 0.66); g.stroke();
  },
  stall(g, e) {
    const c = palette('stall')[e.c % 6];
    const w = e.s, h = e.s * 0.95;
    g.fillStyle = '#6f4e37';
    g.fillRect(-w * 0.46, -h * 0.18, w * 0.06, h * 0.68);
    g.fillRect(w * 0.4, -h * 0.18, w * 0.06, h * 0.68);
    rr(g, -w * 0.5, h * 0.18, w, h * 0.32, 3); fill(g, '#8a5a3b');
    rr(g, -w * 0.5, h * 0.18, w, h * 0.09, 3); fill(g, '#a9714b');
    // goods on the counter: little crates of fruit and jars
    for (let i = 0; i < 4; i++) {
      const gx = -w * 0.36 + i * w * 0.24;
      rr(g, gx - w * 0.1, h * 0.06, w * 0.2, h * 0.13, 2); fill(g, '#a9714b');
      for (const [ox, oy] of [[-0.05, 0.03], [0.04, 0.02], [0, -0.04]]) {
        circ(g, gx + ox * w, h * oy + h * 0.02, w * 0.052);
        fill(g, palette('flower')[(e.c + i * 2 + (ox > 0 ? 1 : 0)) % 6]);
      }
    }
    // striped awning
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#fbf6ea' : c;
      const x0 = -w * 0.56 + i * w * 0.187;
      g.beginPath();
      g.moveTo(x0, -h * 0.16); g.lineTo(x0 + w * 0.187, -h * 0.16);
      g.lineTo(x0 + w * 0.165, -h * 0.46); g.lineTo(x0 + w * 0.022, -h * 0.46);
      g.closePath(); g.fill();
      g.beginPath(); g.arc(x0 + w * 0.093, -h * 0.16, w * 0.093, 0, Math.PI); g.fill();
    }
    g.fillStyle = shade(c, 0.75);
    g.fillRect(-w * 0.44, -h * 0.5, w * 0.88, h * 0.05);
    if (e.pat) { // hanging sign
      g.strokeStyle = '#6f4e37'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(w * 0.3, -h * 0.12); g.lineTo(w * 0.3, h * 0.02); g.stroke();
      rr(g, w * 0.2, h * 0.02, w * 0.2, h * 0.14, 3); fill(g, c);
      circ(g, w * 0.3, h * 0.09, w * 0.045); fill(g, '#fbf6ea');
    }
  },
  crate(g, e) {
    const c = palette('crate')[e.c % 6];
    rr(g, -e.s / 2, -e.s / 2, e.s, e.s, 3); fill(g, c);
    g.strokeStyle = shade(c, 0.65); g.lineWidth = e.s * 0.07;
    g.strokeRect(-e.s / 2 + 2, -e.s / 2 + 2, e.s - 4, e.s - 4);
    g.beginPath();
    g.moveTo(-e.s / 2, -e.s / 2); g.lineTo(e.s / 2, e.s / 2);
    g.moveTo(e.s / 2, -e.s / 2); g.lineTo(-e.s / 2, e.s / 2);
    g.stroke();
    if (e.pat) {
      g.fillStyle = '#ef476f';
      circ(g, -e.s * 0.18, -e.s * 0.58, e.s * 0.14); g.fill();
      circ(g, e.s * 0.16, -e.s * 0.6, e.s * 0.15); g.fill();
      g.fillStyle = '#ffd166';
      circ(g, 0, -e.s * 0.66, e.s * 0.13); g.fill();
    }
  },
  barrel(g, e) {
    const c = '#8a5a3b';
    ell(g, 0, 0, e.s * 0.36, e.s * 0.5); fill(g, c);
    ell(g, 0, -e.s * 0.42, e.s * 0.3, e.s * 0.1); fill(g, shade(c, 1.2));
    g.strokeStyle = '#4a3220'; g.lineWidth = e.s * 0.06;
    for (const y of [-0.28, 0, 0.28]) {
      g.beginPath(); g.ellipse(0, y * e.s, e.s * 0.37, e.s * 0.1, 0, 0.15, Math.PI - 0.15); g.stroke();
    }
  },
  flower(g, e) {
    const c = palette('flower')[e.c % 6];
    g.strokeStyle = '#2d6a4f'; g.lineWidth = Math.max(1.6, e.s * 0.07); g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, e.s * 0.5); g.quadraticCurveTo(e.s * 0.08, 0, 0, -e.s * 0.18); g.stroke();
    ell(g, e.s * 0.14, e.s * 0.22, e.s * 0.14, e.s * 0.06, -0.6); fill(g, '#40916c');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      circ(g, Math.cos(a) * e.s * 0.17, -e.s * 0.18 + Math.sin(a) * e.s * 0.17, e.s * 0.15);
      fill(g, c);
    }
    circ(g, 0, -e.s * 0.18, e.s * 0.11); fill(g, '#ffd166');
  },
  mushroom(g, e) {
    const c = palette('mushroom')[e.c % 6];
    rr(g, -e.s * 0.13, -e.s * 0.02, e.s * 0.26, e.s * 0.42, e.s * 0.1); fill(g, '#f1e3c6');
    g.beginPath(); g.arc(0, 0, e.s * 0.5, Math.PI, 0); g.closePath(); fill(g, c);
    if (e.pat) {
      g.fillStyle = '#fbf6ea';
      for (const [x, y, r] of [[-0.26, -0.2, 0.09], [0.05, -0.34, 0.11], [0.3, -0.16, 0.08]]) {
        circ(g, x * e.s, y * e.s, r * e.s); g.fill();
      }
    }
    if (e.lit) glow(g, 0, -e.s * 0.15, e.s * 0.8, c, 0.35);
  },
  tent(g, e) {
    const c = palette('tent')[e.c % 6];
    tri(g, -e.s * 0.55, e.s * 0.42, e.s * 0.55, e.s * 0.42, 0, -e.s * 0.5); fill(g, c);
    tri(g, 0, -e.s * 0.5, e.s * 0.55, e.s * 0.42, e.s * 0.12, e.s * 0.42); fill(g, shade(c, 0.8));
    tri(g, -e.s * 0.16, e.s * 0.42, e.s * 0.16, e.s * 0.42, 0, -e.s * 0.08);
    fill(g, e.lit ? '#ffd166' : '#3a2c4a');
    if (e.lit) glow(g, 0, e.s * 0.2, e.s * 0.55, '#ffd166', 0.45);
    if (e.pat) {
      g.strokeStyle = '#fbf6ea'; g.lineWidth = e.s * 0.045;
      g.beginPath();
      g.moveTo(-e.s * 0.4, e.s * 0.14); g.lineTo(e.s * 0.4, e.s * 0.14);
      g.stroke();
    }
    tri(g, 0, -e.s * 0.5, e.s * 0.22, -e.s * 0.44, 0, -e.s * 0.36);
    fill(g, palette('flag')[(e.c + 2) % 6]);
  },
  cactus(g, e) {
    const c = '#2d6a4f';
    rr(g, -e.s * 0.13, -e.s * 0.55, e.s * 0.26, e.s * 1.05, e.s * 0.13); fill(g, c);
    rr(g, -e.s * 0.42, -e.s * 0.28, e.s * 0.18, e.s * 0.42, e.s * 0.09); fill(g, shade(c, 1.1));
    rr(g, -e.s * 0.42, -e.s * 0.02, e.s * 0.32, e.s * 0.16, e.s * 0.08); fill(g, shade(c, 1.1));
    rr(g, e.s * 0.24, -e.s * 0.4, e.s * 0.18, e.s * 0.5, e.s * 0.09); fill(g, shade(c, 0.92));
    rr(g, e.s * 0.1, -e.s * 0.06, e.s * 0.32, e.s * 0.16, e.s * 0.08); fill(g, shade(c, 0.92));
    if (e.pat) {
      circ(g, 0, -e.s * 0.6, e.s * 0.11); fill(g, '#ef476f');
      circ(g, 0, -e.s * 0.6, e.s * 0.05); fill(g, '#ffd166');
    }
  },
  jar(g, e) {
    const c = palette('jar')[e.c % 6];
    g.beginPath();
    g.moveTo(-e.s * 0.16, -e.s * 0.48); g.lineTo(e.s * 0.16, -e.s * 0.48);
    g.quadraticCurveTo(e.s * 0.44, -e.s * 0.1, e.s * 0.36, e.s * 0.3);
    g.quadraticCurveTo(e.s * 0.3, e.s * 0.5, 0, e.s * 0.5);
    g.quadraticCurveTo(-e.s * 0.3, e.s * 0.5, -e.s * 0.36, e.s * 0.3);
    g.quadraticCurveTo(-e.s * 0.44, -e.s * 0.1, -e.s * 0.16, -e.s * 0.48);
    g.closePath(); fill(g, c);
    g.fillStyle = shade(c, 0.7); g.fillRect(-e.s * 0.2, -e.s * 0.54, e.s * 0.4, e.s * 0.1);
    if (e.pat) {
      g.strokeStyle = '#fbf6ea'; g.lineWidth = e.s * 0.05;
      g.beginPath();
      g.moveTo(-e.s * 0.36, e.s * 0.02);
      for (let i = 0; i < 4; i++) {
        g.lineTo(-e.s * 0.36 + (i + 0.5) * e.s * 0.18, e.s * 0.14);
        g.lineTo(-e.s * 0.36 + (i + 1) * e.s * 0.18, e.s * 0.02);
      }
      g.stroke();
    }
  },
  gate(g, e) { // forest shrine gate
    const c = '#c0392b';
    g.fillStyle = c;
    g.fillRect(-e.s * 0.42, -e.s * 0.3, e.s * 0.11, e.s * 0.85);
    g.fillRect(e.s * 0.31, -e.s * 0.3, e.s * 0.11, e.s * 0.85);
    g.fillStyle = shade(c, 0.85);
    g.beginPath();
    g.moveTo(-e.s * 0.58, -e.s * 0.52);
    g.quadraticCurveTo(0, -e.s * 0.38, e.s * 0.58, -e.s * 0.52);
    g.lineTo(e.s * 0.58, -e.s * 0.38);
    g.quadraticCurveTo(0, -e.s * 0.26, -e.s * 0.58, -e.s * 0.38);
    g.closePath(); g.fill();
    g.fillStyle = c;
    g.fillRect(-e.s * 0.46, -e.s * 0.18, e.s * 0.92, e.s * 0.09);
    g.fillRect(-e.s * 0.035, -e.s * 0.38, e.s * 0.07, e.s * 0.2);
    if (e.pat) { // hanging paper streamers
      g.fillStyle = '#fbf6ea';
      for (const x of [-0.24, 0, 0.24]) {
        g.beginPath();
        g.moveTo(x * e.s - e.s * 0.05, -e.s * 0.09);
        g.lineTo(x * e.s + e.s * 0.05, -e.s * 0.09);
        g.lineTo(x * e.s, e.s * 0.12);
        g.closePath(); g.fill();
      }
    }
  },
  stoneLantern(g, e) {
    const c = '#8d99ae';
    g.fillStyle = shade(c, 0.85);
    g.fillRect(-e.s * 0.07, e.s * 0.05, e.s * 0.14, e.s * 0.42);
    rr(g, -e.s * 0.24, e.s * 0.44, e.s * 0.48, e.s * 0.1, 2); g.fill();
    rr(g, -e.s * 0.2, -e.s * 0.22, e.s * 0.4, e.s * 0.28, 3); fill(g, c);
    rr(g, -e.s * 0.11, -e.s * 0.15, e.s * 0.22, e.s * 0.15, 2);
    fill(g, e.lit ? '#ffd166' : '#3a4452');
    if (e.lit) glow(g, 0, -e.s * 0.08, e.s * 0.75, '#ffd166', 0.55);
    tri(g, -e.s * 0.34, -e.s * 0.22, e.s * 0.34, -e.s * 0.22, 0, -e.s * 0.48);
    fill(g, shade(c, 0.75));
    circ(g, 0, -e.s * 0.52, e.s * 0.07); fill(g, shade(c, 0.9));
  },
  observatory(g, e) {
    const w = e.s;
    rr(g, -w * 0.42, -w * 0.05, w * 0.84, w * 0.55, 4); fill(g, '#e8e3d9');
    rr(g, -w * 0.42, -w * 0.05, w * 0.84, w * 0.12, 4); fill(g, '#cfc7b4');
    g.beginPath(); g.arc(0, -w * 0.05, w * 0.44, Math.PI, 0); g.closePath();
    fill(g, '#5b6b8c');
    g.beginPath(); g.arc(0, -w * 0.05, w * 0.44, Math.PI, Math.PI * 1.5); g.lineTo(0, -w * 0.05);
    g.closePath(); fill(g, '#6d7fa3');
    // dome slit, open or shut
    g.save();
    g.translate(w * 0.14, -w * 0.05); g.rotate(-0.5);
    rr(g, -w * 0.07, -w * 0.46, w * 0.14, w * 0.46, w * 0.06);
    fill(g, e.pat ? '#ffd166' : '#39445e');
    g.restore();
    rr(g, -w * 0.08, w * 0.18, w * 0.16, w * 0.32, w * 0.07); fill(g, '#39445e');
    for (const wx of [-w * 0.32, w * 0.2]) {
      rr(g, wx, w * 0.14, w * 0.13, w * 0.15, 2);
      fill(g, e.lit ? '#ffd166' : '#33526b');
      if (e.lit) glow(g, wx + w * 0.065, w * 0.21, w * 0.2, '#ffd166', 0.5);
    }
  },
  telescope(g, e) {
    g.save(); g.rotate(-0.62);
    rr(g, -e.s * 0.5, -e.s * 0.11, e.s, e.s * 0.22, e.s * 0.1); fill(g, '#c9a227');
    rr(g, e.s * 0.34, -e.s * 0.14, e.s * 0.18, e.s * 0.28, e.s * 0.08); fill(g, '#8a6d1f');
    rr(g, -e.s * 0.56, -e.s * 0.07, e.s * 0.12, e.s * 0.14, 2); fill(g, '#39445e');
    if (e.pat) { g.fillStyle = '#7f1d3a'; g.fillRect(-e.s * 0.1, -e.s * 0.11, e.s * 0.14, e.s * 0.22); }
    g.restore();
    g.strokeStyle = '#5a4632'; g.lineWidth = e.s * 0.06; g.lineCap = 'round';
    for (const dx of [-0.3, 0.05, 0.34]) {
      g.beginPath(); g.moveTo(0, e.s * 0.08); g.lineTo(dx * e.s, e.s * 0.52); g.stroke();
    }
    circ(g, 0, e.s * 0.06, e.s * 0.09); fill(g, '#39445e');
  },
  windmill(g, e, t) {
    tri(g, -e.s * 0.3, e.s * 0.55, e.s * 0.3, e.s * 0.55, e.s * 0.16, -e.s * 0.3);
    fill(g, '#e8e3d9');
    tri(g, -e.s * 0.3, e.s * 0.55, -e.s * 0.16, -e.s * 0.3, e.s * 0.16, -e.s * 0.3);
    fill(g, '#d8d0bc');
    tri(g, -e.s * 0.24, -e.s * 0.28, e.s * 0.24, -e.s * 0.28, 0, -e.s * 0.52);
    fill(g, '#9d3b3b');
    rr(g, -e.s * 0.08, e.s * 0.24, e.s * 0.16, e.s * 0.31, e.s * 0.07); fill(g, '#5a4632');
    rr(g, -e.s * 0.07, -e.s * 0.08, e.s * 0.14, e.s * 0.16, 2);
    fill(g, e.lit ? '#ffd166' : '#33526b');
    const rot = e.pat ? 0.4 : 0.4 + Math.PI / 4;
    g.save(); g.translate(0, -e.s * 0.34); g.rotate(rot + (e.still ? 0 : t * 0.25));
    for (let i = 0; i < 4; i++) {
      g.save(); g.rotate((i * Math.PI) / 2);
      rr(g, -e.s * 0.04, -e.s * 0.54, e.s * 0.14, e.s * 0.5, 3);
      fill(g, '#fbf6ea');
      g.strokeStyle = '#b8ab8c'; g.lineWidth = 1.4; g.stroke();
      g.restore();
    }
    circ(g, 0, 0, e.s * 0.07); fill(g, '#5a4632');
    g.restore();
  },
  snowman(g, e) {
    circ(g, 0, e.s * 0.3, e.s * 0.34); fill(g, '#f4f8ff');
    circ(g, 0, -e.s * 0.14, e.s * 0.25); fill(g, '#ffffff');
    circ(g, 0, -e.s * 0.48, e.s * 0.18); fill(g, '#ffffff');
    const scarf = palette('scarf')[e.c % 6];
    rr(g, -e.s * 0.19, -e.s * 0.36, e.s * 0.38, e.s * 0.11, e.s * 0.05); fill(g, scarf);
    rr(g, e.s * 0.08, -e.s * 0.3, e.s * 0.11, e.s * 0.3, e.s * 0.04); fill(g, shade(scarf, 0.88));
    g.fillStyle = '#2b2d42';
    circ(g, -e.s * 0.06, -e.s * 0.52, e.s * 0.025); g.fill();
    circ(g, e.s * 0.06, -e.s * 0.52, e.s * 0.025); g.fill();
    circ(g, 0, -e.s * 0.14, e.s * 0.03); g.fill();
    circ(g, 0, e.s * 0.02, e.s * 0.03); g.fill();
    tri(g, 0, -e.s * 0.47, e.s * 0.24, -e.s * 0.43, 0, -e.s * 0.4); fill(g, '#f4842c');
    g.strokeStyle = '#6f4e37'; g.lineWidth = e.s * 0.04; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-e.s * 0.22, -e.s * 0.16); g.lineTo(-e.s * 0.46, -e.s * 0.34); g.stroke();
    g.beginPath(); g.moveTo(e.s * 0.22, -e.s * 0.16); g.lineTo(e.s * 0.44, -e.s * 0.02); g.stroke();
    if (e.pat) { // top hat
      g.fillStyle = '#2b2d42';
      g.fillRect(-e.s * 0.2, -e.s * 0.68, e.s * 0.4, e.s * 0.05);
      g.fillRect(-e.s * 0.13, -e.s * 0.92, e.s * 0.26, e.s * 0.26);
    }
  },
  cat(g, e, t) {
    const c = palette('cat')[e.c % 6];
    ell(g, 0, e.s * 0.22, e.s * 0.34, e.s * 0.26); fill(g, c); // haunches
    ell(g, e.s * 0.05, -e.s * 0.05, e.s * 0.24, e.s * 0.3); fill(g, shade(c, 1.06)); // chest
    circ(g, e.s * 0.08, -e.s * 0.42, e.s * 0.21); fill(g, c); // head
    tri(g, -e.s * 0.08, -e.s * 0.55, e.s * 0.02, -e.s * 0.78, e.s * 0.1, -e.s * 0.56); fill(g, c);
    tri(g, e.s * 0.14, -e.s * 0.58, e.s * 0.28, -e.s * 0.76, e.s * 0.3, -e.s * 0.52); fill(g, c);
    const tailWag = Math.sin(t * 2.2 + e.seed) * e.s * 0.05;
    g.strokeStyle = c; g.lineWidth = e.s * 0.11; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-e.s * 0.3, e.s * 0.38);
    g.quadraticCurveTo(-e.s * 0.55, e.s * 0.1, -e.s * 0.44 + tailWag, -e.s * 0.28);
    g.stroke();
    if (e.pat) { // collar with bell
      g.strokeStyle = '#e63946'; g.lineWidth = e.s * 0.07;
      g.beginPath(); g.arc(e.s * 0.08, -e.s * 0.3, e.s * 0.17, 0.3, Math.PI - 0.3); g.stroke();
      circ(g, e.s * 0.08, -e.s * 0.13, e.s * 0.06); fill(g, '#ffd166');
    }
    g.fillStyle = '#ffd166';
    circ(g, e.s * 0.02, -e.s * 0.44, e.s * 0.028); g.fill();
    circ(g, e.s * 0.16, -e.s * 0.44, e.s * 0.028); g.fill();
  },
  owl(g, e, t) {
    const c = palette('owl')[e.c % 6];
    ell(g, 0, e.s * 0.08, e.s * 0.34, e.s * 0.44); fill(g, c);
    ell(g, 0, e.s * 0.2, e.s * 0.22, e.s * 0.3); fill(g, shade(c, 1.35));
    tri(g, -e.s * 0.3, -e.s * 0.34, -e.s * 0.12, -e.s * 0.58, -e.s * 0.02, -e.s * 0.36); fill(g, shade(c, 0.85));
    tri(g, e.s * 0.3, -e.s * 0.34, e.s * 0.12, -e.s * 0.58, e.s * 0.02, -e.s * 0.36); fill(g, shade(c, 0.85));
    const blink = (t + e.seed) % 4 < 0.12;
    for (const dx of [-0.14, 0.14]) {
      circ(g, dx * e.s, -e.s * 0.2, e.s * 0.13); fill(g, '#fbf6ea');
      if (blink) {
        g.strokeStyle = '#2b2d42'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(dx * e.s - e.s * 0.08, -e.s * 0.2); g.lineTo(dx * e.s + e.s * 0.08, -e.s * 0.2); g.stroke();
      } else {
        circ(g, dx * e.s, -e.s * 0.2, e.s * 0.065); fill(g, '#2b2d42');
        circ(g, dx * e.s + e.s * 0.02, -e.s * 0.23, e.s * 0.02); fill(g, '#fff');
      }
    }
    tri(g, -e.s * 0.05, -e.s * 0.06, e.s * 0.05, -e.s * 0.06, 0, e.s * 0.03); fill(g, '#f4842c');
    if (e.pat) {
      g.strokeStyle = shade(c, 0.7); g.lineWidth = e.s * 0.04;
      for (const y of [0.12, 0.26, 0.4]) {
        g.beginPath(); g.arc(0, y * e.s, e.s * 0.13, 0.4, Math.PI - 0.4); g.stroke();
      }
    }
  },
  flag(g, e, t) {
    const c = palette('flag')[e.c % 6];
    g.strokeStyle = '#5a4632'; g.lineWidth = Math.max(2, e.s * 0.06); g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, e.s * 0.55); g.lineTo(0, -e.s * 0.55); g.stroke();
    const wave = Math.sin(t * 4 + e.seed * 9) * e.s * 0.05;
    g.beginPath();
    g.moveTo(0, -e.s * 0.55);
    g.quadraticCurveTo(e.s * 0.3, -e.s * 0.5 + wave, e.s * 0.58, -e.s * 0.42 + wave);
    g.quadraticCurveTo(e.s * 0.3, -e.s * 0.3 + wave, 0, -e.s * 0.24);
    g.closePath(); fill(g, c);
    if (e.pat) { circ(g, e.s * 0.22, -e.s * 0.4 + wave * 0.6, e.s * 0.09); fill(g, '#fbf6ea'); }
  },
  bunting(g, e, t) {
    // a swag of pennants between two points; width e.s, sag in the middle
    g.strokeStyle = 'rgba(30,24,48,0.75)'; g.lineWidth = 1.8;
    g.beginPath();
    g.moveTo(-e.s / 2, -e.s * 0.16);
    g.quadraticCurveTo(0, e.s * 0.22, e.s / 2, -e.s * 0.16);
    g.stroke();
    const n = 7;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const x = -e.s / 2 + u * e.s;
      const y = -e.s * 0.16 + (1 - (2 * u - 1) ** 2) * e.s * 0.19;
      const c = palette('flag')[(e.c + i) % 6];
      const sway = Math.sin(t * 2.4 + e.seed + i) * 1.6;
      tri(g, x - e.s * 0.045, y, x + e.s * 0.045, y, x + sway, y + e.s * 0.115);
      fill(g, c);
    }
  },
  balloon(g, e, t) {
    const c = palette('balloon')[e.c % 6];
    const drift = Math.sin(t * 1.2 + e.seed * 8) * e.s * 0.06;
    g.translate(drift, Math.cos(t * 0.9 + e.seed) * e.s * 0.04);
    ell(g, 0, -e.s * 0.18, e.s * 0.36, e.s * 0.44); fill(g, c);
    ell(g, -e.s * 0.13, -e.s * 0.36, e.s * 0.11, e.s * 0.18, -0.5); fill(g, 'rgba(255,255,255,0.45)');
    if (e.pat) {
      g.save(); ell(g, 0, -e.s * 0.18, e.s * 0.36, e.s * 0.44); g.clip();
      g.fillStyle = 'rgba(251,246,234,0.85)';
      g.fillRect(-e.s * 0.4, -e.s * 0.26, e.s * 0.8, e.s * 0.13);
      g.restore();
    }
    tri(g, -e.s * 0.06, e.s * 0.26, e.s * 0.06, e.s * 0.26, 0, e.s * 0.36); fill(g, shade(c, 0.8));
    g.strokeStyle = 'rgba(43,45,66,0.7)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, e.s * 0.36);
    g.quadraticCurveTo(e.s * 0.1, e.s * 0.55, -e.s * 0.04, e.s * 0.78); g.stroke();
  },
  kite(g, e, t) {
    const c = palette('kite')[e.c % 6];
    const drift = Math.sin(t * 1.5 + e.seed * 6) * e.s * 0.07;
    g.translate(drift, 0); g.rotate(Math.sin(t * 1.1 + e.seed) * 0.1);
    tri(g, 0, -e.s * 0.5, e.s * 0.34, -e.s * 0.05, 0, -e.s * 0.05); fill(g, c);
    tri(g, 0, -e.s * 0.5, -e.s * 0.34, -e.s * 0.05, 0, -e.s * 0.05); fill(g, shade(c, 1.2));
    tri(g, 0, e.s * 0.42, e.s * 0.34, -e.s * 0.05, 0, -e.s * 0.05); fill(g, shade(c, 0.8));
    tri(g, 0, e.s * 0.42, -e.s * 0.34, -e.s * 0.05, 0, -e.s * 0.05); fill(g, shade(c, 0.95));
    g.strokeStyle = 'rgba(43,45,66,0.65)'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, e.s * 0.42);
    g.quadraticCurveTo(e.s * 0.24, e.s * 0.7, e.s * 0.05, e.s * 1.0); g.stroke();
    for (let i = 0; i < 3; i++) {
      const y = e.s * (0.55 + i * 0.16), x = e.s * (0.14 - i * 0.04);
      tri(g, x - e.s * 0.07, y, x + e.s * 0.07, y, x, y + e.s * 0.09);
      fill(g, palette('flag')[(e.c + i + 1) % 6]);
    }
  },
  umbrella(g, e) {
    const c = palette('umbrella')[e.c % 6];
    for (let i = 0; i < 6; i++) {
      const a0 = Math.PI + (i / 6) * Math.PI, a1 = Math.PI + ((i + 1) / 6) * Math.PI;
      g.beginPath(); g.moveTo(0, 0);
      g.arc(0, 0, e.s * 0.52, a0, a1); g.closePath();
      fill(g, i % 2 ? '#fbf6ea' : c);
    }
    g.strokeStyle = '#5a4632'; g.lineWidth = e.s * 0.045; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, -e.s * 0.52); g.lineTo(0, e.s * 0.42); g.stroke();
    g.beginPath(); g.arc(e.s * 0.09, e.s * 0.42, e.s * 0.09, Math.PI, 0); g.stroke();
  },
  sled(g, e) {
    const c = '#c0392b';
    g.strokeStyle = '#8a5a3b'; g.lineWidth = e.s * 0.055; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-e.s * 0.5, e.s * 0.3); g.lineTo(e.s * 0.38, e.s * 0.3);
    g.quadraticCurveTo(e.s * 0.56, e.s * 0.28, e.s * 0.54, e.s * 0.08);
    g.stroke();
    for (const x of [-0.34, 0.26]) {
      g.beginPath(); g.moveTo(x * e.s, e.s * 0.3); g.lineTo(x * e.s, e.s * 0.1); g.stroke();
    }
    rr(g, -e.s * 0.46, -e.s * 0.02, e.s * 0.92, e.s * 0.13, 3); fill(g, c);
    if (e.pat) { // a wrapped present riding on it
      rr(g, -e.s * 0.16, -e.s * 0.34, e.s * 0.32, e.s * 0.32, 3); fill(g, '#2a9d8f');
      g.fillStyle = '#ffd166';
      g.fillRect(-e.s * 0.03, -e.s * 0.34, e.s * 0.06, e.s * 0.32);
      g.fillRect(-e.s * 0.16, -e.s * 0.21, e.s * 0.32, e.s * 0.06);
    }
  },
  signpost(g, e) {
    g.fillStyle = '#6f4e37';
    g.fillRect(-e.s * 0.045, -e.s * 0.5, e.s * 0.09, e.s);
    const boards = e.pat ? 3 : 2;
    for (let i = 0; i < boards; i++) {
      const dir = i % 2 ? -1 : 1;
      const y = -e.s * 0.42 + i * e.s * 0.24;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(dir * e.s * 0.44, y);
      g.lineTo(dir * e.s * 0.56, y + e.s * 0.09);
      g.lineTo(dir * e.s * 0.44, y + e.s * 0.18);
      g.lineTo(0, y + e.s * 0.18);
      g.closePath();
      fill(g, ['#a9714b', '#8a5a3b', '#b08968'][i]);
    }
  },
  well(g, e) {
    rr(g, -e.s * 0.42, e.s * 0.02, e.s * 0.84, e.s * 0.42, 4); fill(g, '#8d99ae');
    g.strokeStyle = 'rgba(58,68,82,0.6)'; g.lineWidth = 1.6;
    for (const y of [0.16, 0.3]) {
      g.beginPath(); g.moveTo(-e.s * 0.42, y * e.s); g.lineTo(e.s * 0.42, y * e.s); g.stroke();
    }
    ell(g, 0, e.s * 0.04, e.s * 0.4, e.s * 0.09); fill(g, '#3a4452');
    g.fillStyle = '#6f4e37';
    g.fillRect(-e.s * 0.46, -e.s * 0.44, e.s * 0.08, e.s * 0.5);
    g.fillRect(e.s * 0.38, -e.s * 0.44, e.s * 0.08, e.s * 0.5);
    tri(g, -e.s * 0.58, -e.s * 0.4, e.s * 0.58, -e.s * 0.4, 0, -e.s * 0.72);
    fill(g, '#9d3b3b');
    g.strokeStyle = '#5a4632'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -e.s * 0.38); g.lineTo(0, -e.s * 0.12); g.stroke();
    rr(g, -e.s * 0.11, -e.s * 0.12, e.s * 0.22, e.s * 0.18, 2); fill(g, '#8a5a3b');
  },
  bridge(g, e) {
    g.strokeStyle = '#8a5a3b'; g.lineWidth = e.s * 0.07; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-e.s * 0.55, e.s * 0.3);
    g.quadraticCurveTo(0, -e.s * 0.34, e.s * 0.55, e.s * 0.3);
    g.stroke();
    g.lineWidth = e.s * 0.045;
    g.beginPath();
    g.moveTo(-e.s * 0.55, e.s * 0.05);
    g.quadraticCurveTo(0, -e.s * 0.56, e.s * 0.55, e.s * 0.05);
    g.stroke();
    for (let i = 0; i <= 6; i++) {
      const u = i / 6, x = -e.s * 0.55 + u * e.s * 1.1;
      const yTop = e.s * 0.05 - Math.sin(u * Math.PI) * e.s * 0.3;
      const yBot = e.s * 0.3 - Math.sin(u * Math.PI) * e.s * 0.32;
      g.beginPath(); g.moveTo(x, yTop); g.lineTo(x, yBot); g.stroke();
    }
  },
  smoke(g, e, t) {
    for (let i = 0; i < 4; i++) {
      const u = ((t * 0.14 + e.seed + i * 0.25) % 1);
      const x = u * e.s * 0.55, y = -u * e.s * 0.85;
      g.save(); g.globalAlpha = 0.5 * (1 - u);
      circ(g, x, y, e.s * (0.12 + u * 0.2)); fill(g, '#e9e4f5');
      g.restore();
    }
  },
  firefly(g, e, t) {
    const a = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.7 + e.seed * 11));
    const x = Math.sin(t * 0.7 + e.seed * 13) * e.s * 1.6;
    const y = Math.cos(t * 0.9 + e.seed * 7) * e.s * 1.1;
    g.save(); g.globalAlpha = a;
    glow(g, x, y, e.s * 2.4, '#ffe98a', 0.8);
    circ(g, x, y, e.s * 0.32); fill(g, '#fff7c2');
    g.restore();
  },
  pumpkin(g, e) {
    const c = '#e76f51';
    ell(g, 0, 0, e.s * 0.46, e.s * 0.38); fill(g, c);
    ell(g, 0, 0, e.s * 0.3, e.s * 0.38); fill(g, shade(c, 1.08));
    ell(g, 0, 0, e.s * 0.14, e.s * 0.38); fill(g, shade(c, 1.16));
    rr(g, -e.s * 0.05, -e.s * 0.52, e.s * 0.1, e.s * 0.18, 2); fill(g, '#606c38');
    if (e.lit) {
      glow(g, 0, 0, e.s * 0.85, '#ffb703', 0.5);
      g.fillStyle = '#ffd166';
      tri(g, -e.s * 0.26, -e.s * 0.1, -e.s * 0.1, -e.s * 0.1, -e.s * 0.18, e.s * 0.02); g.fill();
      tri(g, e.s * 0.1, -e.s * 0.1, e.s * 0.26, -e.s * 0.1, e.s * 0.18, e.s * 0.02); g.fill();
      g.beginPath();
      g.moveTo(-e.s * 0.24, e.s * 0.14);
      g.quadraticCurveTo(0, e.s * 0.3, e.s * 0.24, e.s * 0.14);
      g.quadraticCurveTo(0, e.s * 0.2, -e.s * 0.24, e.s * 0.14);
      g.fill();
    }
  },
};

// Draw one element, applying a mutation when this is the altered painting.
// subtle in [0,1]: higher levels shrink the size/shift/colour steps.
export function drawElement(g, e, mutation, t, subtle = 0) {
  if (mutation && mutation.type === 'missing') return;
  const m = { ...e };
  let dx = 0, dy = 0;
  if (mutation) {
    switch (mutation.type) {
      case 'colour': m.c = e.c + (subtle > 0.5 ? 1 : 2); break;
      case 'size': m.s = e.s * (mutation.big ? 1.34 - subtle * 0.13 : 0.72 + subtle * 0.11); break;
      case 'flip': m.flip = !e.flip; break;
      case 'lit': m.lit = !e.lit; break;
      case 'pattern': m.pat = !e.pat; break;
      case 'shift': dx = (mutation.dir || 1) * (30 - subtle * 13); dy = mutation.dy || 0; break;
      case 'swap': m.c = mutation.c; break; // paired colour exchange (remixes)
      case 'extra': break; // the element itself only exists on this side
    }
  }
  g.save();
  g.translate(e.x + dx, e.y + dy);
  if (m.flip) g.scale(-1, 1);
  const painter = PAINTERS[e.kind];
  if (painter) painter(g, m, t);
  g.restore();
}

export function elementRadius(e) {
  return Math.max(21, e.s * (RADIUS[e.kind] ?? 0.55));
}
