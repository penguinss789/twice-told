// Everything the player sees: the two framed paintings, the HUD with the
// found/remaining counter, markers, and the title / album / help /
// settlement screens. Buttons are registered here as they are drawn and
// read back by the input handler, so what you see is exactly what you can
// click.
import { PANEL_W, PANEL_H } from './art.js';
import { LEVELS, THEME_NAMES, growScene, paintPanel } from './scenes.js';
import { HINTS_PER_LEVEL, HINT_TIME_COST, WRONG_TIME_PENALTY, OBJECTIVES } from './game.js';

export const W = 1280;
export const H = 720;
export const PANELS = [
  { x: 28, y: 104 },
  { x: 660, y: 104 },
];
export const BUTTONS = [];

const INK = '#f4ead8';
const DIM = '#b8a888';
const GOLD = '#ffd166';
const TEAL = '#2ec4b6';
const PAPER = '#241a3d';

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function text(g, str, x, y, { size = 18, colour = INK, align = 'left', font = 'Georgia, "Times New Roman", serif', weight = '' } = {}) {
  g.fillStyle = colour;
  g.font = `${weight} ${size}px ${font}`.trim();
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(str, x, y);
}
function button(g, mouse, id, x, y, w, h, label, { primary = false, size = 19 } = {}) {
  const hover = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  BUTTONS.push({ id, x, y, w, h });
  rr(g, x, y, w, h, 12);
  g.fillStyle = primary ? (hover ? '#ffdf8e' : GOLD) : (hover ? 'rgba(255,209,102,0.22)' : 'rgba(36,26,61,0.85)');
  g.fill();
  g.strokeStyle = primary ? '#b8860b' : 'rgba(255,209,102,0.55)';
  g.lineWidth = 1.6; g.stroke();
  text(g, label, x + w / 2, y + h / 2 + 1, {
    size, align: 'center', colour: primary ? '#3a2a10' : INK,
    font: 'system-ui, sans-serif', weight: '600',
  });
  return hover;
}

function backdrop(g) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1d1533');
  grad.addColorStop(0.55, '#241a3d');
  grad.addColorStop(1, '#171126');
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  // faint gallery stars / dust
  g.fillStyle = 'rgba(255,240,200,0.5)';
  for (let i = 0; i < 46; i++) {
    const x = (i * 271) % W, y = (i * 167) % H;
    g.globalAlpha = 0.12 + (i % 5) * 0.05;
    g.beginPath(); g.arc(x, y, 1.4, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

function framedPanel(g, scene, side, t, label) {
  const p = PANELS[side];
  // frame + mat
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.55)';
  g.shadowBlur = 24; g.shadowOffsetY = 8;
  rr(g, p.x - 10, p.y - 10, PANEL_W + 20, PANEL_H + 20, 10);
  g.fillStyle = '#8a6d3b'; g.fill();
  g.restore();
  rr(g, p.x - 10, p.y - 10, PANEL_W + 20, PANEL_H + 20, 10);
  g.strokeStyle = '#c9a45c'; g.lineWidth = 2; g.stroke();
  rr(g, p.x - 4, p.y - 4, PANEL_W + 8, PANEL_H + 8, 6);
  g.fillStyle = '#f4ead8'; g.fill();
  g.save();
  g.translate(p.x, p.y);
  paintPanel(g, scene, side, t);
  g.restore();
  // brass plaque
  const labelW = 190;
  rr(g, p.x + PANEL_W / 2 - labelW / 2, p.y + PANEL_H + 16, labelW, 26, 6);
  g.fillStyle = '#3a2c18'; g.fill();
  g.strokeStyle = '#c9a45c'; g.lineWidth = 1.2; g.stroke();
  text(g, label, p.x + PANEL_W / 2, p.y + PANEL_H + 30, { size: 15, align: 'center', colour: GOLD });
}

function markers(g, game, t, revealAll) {
  if (!game.scene) return;
  for (const side of [0, 1]) {
    const p = PANELS[side];
    for (const d of game.scene.diffs) {
      const x = p.x + d.x, y = p.y + d.y;
      if (d.found) {
        const pulse = 1 + Math.sin(t * 3 + d.id) * 0.04;
        if (game.lastFoundId === d.id) {
          // the most recent find keeps a brighter halo and suspended sparks
          const hr = Math.min(46, Math.max(17, d.r * 0.82)) + 13;
          const grad = g.createRadialGradient(x, y, hr * 0.4, x, y, hr * 1.5);
          grad.addColorStop(0, 'rgba(255,209,102,0.30)');
          grad.addColorStop(1, 'rgba(255,209,102,0)');
          g.fillStyle = grad;
          g.beginPath(); g.arc(x, y, hr * 1.5, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#ffe9a8';
          for (let i = 0; i < 7; i++) {
            const ang = i * 2.4 + d.id, dist = hr * (0.95 + (i % 3) * 0.22);
            g.beginPath();
            g.arc(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, 2.1, 0, Math.PI * 2);
            g.fill();
          }
        }
        g.strokeStyle = GOLD; g.lineWidth = 3.4;
        g.beginPath(); g.arc(x, y, Math.min(46, Math.max(17, d.r * 0.82)) * pulse, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = 'rgba(255,209,102,0.45)'; g.lineWidth = 1.6;
        g.beginPath(); g.arc(x, y, Math.min(46, Math.max(17, d.r * 0.82)) * pulse + 5, 0, Math.PI * 2); g.stroke();
        // number badge
        g.fillStyle = GOLD;
        const br = Math.min(46, Math.max(17, d.r * 0.82));
        g.beginPath(); g.arc(x + br * 0.78, y - br * 0.78, 10, 0, Math.PI * 2); g.fill();
        text(g, String(d.id + 1), x + br * 0.78, y - br * 0.78 + 1, {
          size: 12, align: 'center', colour: '#3a2a10', font: 'system-ui, sans-serif', weight: '700',
        });
      } else if (revealAll) {
        g.strokeStyle = TEAL; g.lineWidth = 2.6;
        g.setLineDash([6, 5]);
        g.beginPath(); g.arc(x, y, Math.min(46, Math.max(17, d.r * 0.82)), 0, Math.PI * 2); g.stroke();
        g.setLineDash([]);
      } else if (game.hintDiff === d.id) {
        const a = 0.55 + 0.45 * Math.sin(t * 7);
        g.save(); g.globalAlpha = a;
        g.strokeStyle = TEAL; g.lineWidth = 3;
        g.beginPath(); g.arc(x, y, Math.min(52, Math.max(24, d.r)) + Math.sin(t * 7) * 5, 0, Math.PI * 2); g.stroke();
        g.restore();
      }
    }
    // transient feedback
    for (const m of game.marks) {
      if (m.side !== side) continue;
      const age = game.clock - m.at;
      if (age > 1.1) continue;
      const x = p.x + m.x, y = p.y + m.y;
      g.save(); g.globalAlpha = Math.max(0, 1 - age);
      if (m.kind === 'wrong') {
        g.strokeStyle = '#ef476f'; g.lineWidth = 4; g.lineCap = 'round';
        const r = 13;
        g.beginPath();
        g.moveTo(x - r, y - r); g.lineTo(x + r, y + r);
        g.moveTo(x + r, y - r); g.lineTo(x - r, y + r);
        g.stroke();
        text(g, `-${WRONG_TIME_PENALTY}s`, x, y - 30 - age * 22, {
          size: 17, align: 'center', colour: '#ef8fab', font: 'system-ui, sans-serif', weight: '700',
        });
      } else {
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2 + m.at;
          const dist = 14 + age * 52;
          g.fillStyle = i % 2 ? GOLD : TEAL;
          g.beginPath();
          g.arc(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, Math.max(0.1, 3.2 * (1 - age)), 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }
  }
  // keyboard cursor ring
  if (game.cursor.active && game.screen === 'play') {
    const p = PANELS[game.cursor.side];
    const x = p.x + game.cursor.x, y = p.y + game.cursor.y;
    g.strokeStyle = '#ffffff'; g.lineWidth = 2.4;
    g.setLineDash([7, 5]);
    g.beginPath(); g.arc(x, y, 26, 0, Math.PI * 2); g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill();
  }
}

function hud(g, game, mouse, muted) {
  const level = LEVELS[game.levelIndex];
  text(g, 'TWICE-TOLD', 32, 36, { size: 27, colour: GOLD, weight: '700' });
  text(g, `Painting ${game.levelIndex + 1} of ${LEVELS.length} · ${level.title}`, 32, 66, { size: 16, colour: DIM });

  // the counter the whole game turns on
  const found = game.foundCount, remain = game.remainCount, total = found + remain;
  rr(g, 430, 14, 420, 66, 14);
  g.fillStyle = 'rgba(36,26,61,0.9)'; g.fill();
  g.strokeStyle = 'rgba(255,209,102,0.5)'; g.lineWidth = 1.6; g.stroke();
  text(g, `${found} FOUND`, 548, 38, { size: 25, align: 'center', colour: GOLD, weight: '700', font: 'system-ui, sans-serif' });
  text(g, remain === 1 ? '1 TO GO' : `${remain} TO GO`, 736, 38, {
    size: 25, align: 'center', colour: remain <= 2 ? TEAL : INK, weight: '700', font: 'system-ui, sans-serif',
  });
  // pips
  const pipW = Math.min(30, 380 / Math.max(total, 1));
  const startX = 640 - (total * pipW) / 2 + pipW / 2;
  for (let i = 0; i < total; i++) {
    g.fillStyle = i < found ? GOLD : 'rgba(244,234,216,0.28)';
    g.beginPath(); g.arc(startX + i * pipW, 66, 5.5, 0, Math.PI * 2); g.fill();
  }

  // timer + score
  const frac = Math.max(0, game.timeLeft / level.time);
  rr(g, 892, 20, 236, 16, 8);
  g.fillStyle = 'rgba(244,234,216,0.18)'; g.fill();
  rr(g, 892, 20, Math.max(16, 236 * frac), 16, 8);
  g.fillStyle = game.timeLeft < 30 ? '#ef476f' : game.timeLeft < 60 ? '#f4a261' : TEAL;
  g.fill();
  const mm = Math.floor(game.timeLeft / 60), ss = Math.floor(game.timeLeft % 60);
  text(g, `${mm}:${String(ss).padStart(2, '0')}`, 1010, 54, {
    size: 24, align: 'center', colour: game.timeLeft < 30 ? '#ef8fab' : INK,
    font: 'system-ui, sans-serif', weight: '700',
  });
  text(g, `Score ${game.score + game.levelScore}`, 1196, 54, { size: 18, align: 'right', colour: DIM, font: 'system-ui, sans-serif' });

  // bottom bar
  const by = 664;
  if (game.streak >= 2) {
    text(g, `Streak ×${game.streak} — each find worth more`, 32, by + 18, { size: 18, colour: GOLD });
  } else {
    text(g, `Seal: ${OBJECTIVES[game.levelIndex].text.toLowerCase()} · wrong guesses cost 5s`, 32, by + 18, { size: 16, colour: DIM });
  }
  button(g, mouse, 'hint', 770, by, 196, 40,
    `Hint (${game.hintsLeft}) · -${HINT_TIME_COST}s`, { size: 17 });
  button(g, mouse, 'pause', 980, by, 118, 40, game.screen === 'paused' ? 'Resume' : 'Pause', { size: 17 });
  button(g, mouse, 'mute', 1112, by, 136, 40, muted ? 'Sound off' : 'Sound on', { size: 17 });
}

function overlayCard(g, w, h) {
  g.fillStyle = 'rgba(13,9,28,0.62)';
  g.fillRect(0, 0, W, H);
  const x = W / 2 - w / 2, y = H / 2 - h / 2;
  rr(g, x, y, w, h, 20);
  g.fillStyle = PAPER; g.fill();
  g.strokeStyle = 'rgba(255,209,102,0.65)'; g.lineWidth = 2; g.stroke();
  return { x, y };
}
function stars(g, cx, cy, n, size = 30) {
  for (let i = 0; i < 3; i++) {
    const x = cx + (i - 1) * (size * 1.7);
    g.fillStyle = i < n ? GOLD : 'rgba(244,234,216,0.22)';
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? size * 0.45 : size;
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const px = x + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath(); g.fill();
  }
}

// Cached display scenes for title + album thumbnails.
let titleScene = null;
const albumScenes = new Map();
function getTitleScene() {
  if (!titleScene) {
    titleScene = growScene(1, 7);
    titleScene.diffs.slice(0, 3).forEach((d) => { d.found = true; });
  }
  return titleScene;
}
function getAlbumScene(i) {
  if (!albumScenes.has(i)) albumScenes.set(i, growScene(i, 3));
  return albumScenes.get(i);
}

function titleScreen(g, game, t, mouse) {
  backdrop(g);
  const scene = getTitleScene();
  g.save(); g.globalAlpha = 0.92;
  framedPanel(g, scene, 0, t, 'THE FIRST TELLING');
  framedPanel(g, scene, 1, t, 'THE SECOND TELLING');
  g.restore();
  // a few found markers so the idea reads at a glance
  const fake = { scene, marks: [], cursor: { active: false }, hintDiff: null, clock: 0, screen: 'title' };
  markers(g, fake, t, false);
  // title band
  rr(g, 290, 8, 700, 92, 18);
  g.fillStyle = 'rgba(23,17,38,0.88)'; g.fill();
  g.strokeStyle = 'rgba(255,209,102,0.6)'; g.lineWidth = 1.8; g.stroke();
  text(g, 'TWICE-TOLD', W / 2, 42, { size: 46, align: 'center', colour: GOLD, weight: '700' });
  text(g, 'Every painting is told twice. Find where the second telling lies.', W / 2, 78, {
    size: 17, align: 'center', colour: INK,
  });
  const next = Math.min(game.unlocked, LEVELS.length);
  const started = game.save.levels.some((l) => l.stars > 0);
  button(g, mouse, 'play', W / 2 - 330, 652, 210, 50,
    started ? `Continue · ${next}` : 'Begin', { primary: true, size: 20 });
  button(g, mouse, 'album', W / 2 - 100, 652, 200, 50, 'The Album', { size: 20 });
  button(g, mouse, 'help', W / 2 + 120, 652, 210, 50, 'How to play', { size: 20 });
}

function albumScreen(g, game, t, mouse) {
  backdrop(g);
  text(g, 'THE ALBUM', W / 2, 52, { size: 40, align: 'center', colour: GOLD, weight: '700' });
  const totalStars = game.save.levels.reduce((a, l) => a + l.stars, 0);
  text(g, `${totalStars} of ${LEVELS.length * 3} stars · best total ${game.save.totalBest}`, W / 2, 88, {
    size: 17, align: 'center', colour: DIM,
  });
  const unlocked = game.unlocked;
  LEVELS.forEach((level, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 52 + col * 304, y = 116 + row * 262, w = 284, h = 238;
    const locked = i >= unlocked;
    rr(g, x, y, w, h, 14);
    g.fillStyle = 'rgba(36,26,61,0.92)'; g.fill();
    g.strokeStyle = locked ? 'rgba(184,168,136,0.3)' : 'rgba(255,209,102,0.55)';
    g.lineWidth = 1.6; g.stroke();
    g.save();
    rr(g, x + 12, y + 12, w - 24, 152, 8); g.clip();
    g.translate(x + 12, y + 12);
    g.scale((w - 24) / PANEL_W, 152 / PANEL_H);
    if (locked) g.globalAlpha = 0.35;
    paintPanel(g, getAlbumScene(i), 0, t);
    g.restore();
    text(g, `${i + 1}. ${level.title}`, x + w / 2, y + 186, { size: 17, align: 'center', colour: locked ? DIM : INK });
    if (locked) {
      text(g, 'Locked — finish the painting before', x + w / 2, y + 216, { size: 14, align: 'center', colour: DIM });
    } else {
      stars(g, x + w / 2 - 66, y + 216, game.save.levels[i].stars, 13);
      if (game.save.levels[i].seal) {
        g.save();
        g.translate(x + w - 34, y + 40); g.rotate(0.28);
        g.strokeStyle = GOLD; g.lineWidth = 2.4;
        g.beginPath(); g.arc(0, 0, 17, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.arc(0, 0, 12.5, 0, Math.PI * 2); g.stroke();
        text(g, 'SEAL', 0, 1, { size: 9, align: 'center', colour: GOLD, font: 'system-ui, sans-serif', weight: '700' });
        g.restore();
      }
      text(g, game.save.levels[i].best ? `best ${game.save.levels[i].best}` : 'not yet solved',
        x + w / 2 + 6, y + 216, { size: 15, align: 'left', colour: DIM, font: 'system-ui, sans-serif' });
      BUTTONS.push({ id: `level:${i}`, x, y, w, h });
    }
  });
  button(g, mouse, 'title', W / 2 - 110, 652, 220, 48, 'Back', { size: 19 });
}

function helpScreen(g, game, t, mouse) {
  titleScreen(g, game, t, { x: -1, y: -1 });
  BUTTONS.length = 0;
  const { x, y } = overlayCard(g, 720, 470);
  text(g, 'How to play', W / 2, y + 52, { size: 34, align: 'center', colour: GOLD, weight: '700' });
  const lines = [
    'Two paintings of the same scene hang side by side — but the',
    'second telling has quietly changed a few details: a colour,',
    'a missing lantern, a lit window, an extra cat…',
    '',
    'Click or tap a difference in either painting to mark it.',
    'The counter up top always says how many are still hiding.',
    `A wrong guess costs ${WRONG_TIME_PENALTY} seconds and breaks your streak.`,
    `A hint (H) shimmers around one hiding place, for ${HINT_TIME_COST} seconds.`,
    'Find them all before the clock runs out; leftover time and',
    'long streaks are worth score, and clean fast work earns stars.',
    '',
    'Keyboard: arrows move the ring, Tab switches painting,',
    'Enter marks, H hint, P pause, M mute.',
    'Every replay repaints the scene — new colours, new hiding places.',
  ];
  lines.forEach((line, i) => {
    text(g, line, W / 2, y + 104 + i * 25, { size: 18, align: 'center', colour: INK });
  });
  button(g, mouse, 'title', W / 2 - 110, y + 470 - 68, 220, 48, 'Back', { primary: true, size: 19 });
}

function settlement(g, game, mouse) {
  const r = game.result;
  const { x, y } = overlayCard(g, 560, 430);
  const heading = game.screen === 'done' ? 'The Album Is Complete'
    : r.won ? 'Painting Solved' : 'The Light Faded';
  text(g, heading, W / 2, y + 54, { size: 36, align: 'center', colour: GOLD, weight: '700' });
  if (r.won) stars(g, W / 2, y + 112, r.stars, 26);
  const rows = [
    [`Differences found`, `${r.found} of ${r.diffs}`],
    [`Best streak`, `×${r.bestStreak}`],
    [`Wrong guesses`, `${r.mistakes}`],
    [`Time bonus`, r.won ? `+${r.timeBonus}` : '—'],
    [`Painting score`, `${r.total}`],
    [`Mastery seal`, r.sealEarned ? 'earned ★' : r.objective],
  ];
  rows.forEach(([label, value], i) => {
    text(g, label, x + 90, y + 162 + i * 34, { size: 19, colour: DIM });
    text(g, value, x + 470, y + 162 + i * 34, {
      size: 19, align: 'right', colour: INK, font: 'system-ui, sans-serif', weight: '600',
    });
  });
  if (!r.won) {
    text(g, 'The teal rings show what was still hiding.', W / 2, y + 162 + rows.length * 34 + 6, {
      size: 16, align: 'center', colour: TEAL,
    });
  }
  const by = y + 430 - 70;
  if (r.won && !r.isLast) {
    button(g, mouse, 'next', x + 36, by, 156, 48, 'Next painting', { primary: true, size: 18 });
  } else if (game.screen === 'done') {
    button(g, mouse, 'album', x + 36, by, 156, 48, 'The Album', { primary: true, size: 18 });
  } else {
    button(g, mouse, 'retry', x + 36, by, 156, 48, 'Try again', { primary: true, size: 18 });
  }
  button(g, mouse, 'retry', x + 204, by, 152, 48, 'Repaint it', { size: 18 });
  button(g, mouse, 'album', x + 368, by, 156, 48, 'The Album', { size: 18 });
}

export function render(g, game, t, mouse, muted) {
  BUTTONS.length = 0;
  if (game.screen === 'title') { titleScreen(g, game, t, mouse); return; }
  if (game.screen === 'album') { albumScreen(g, game, t, mouse); return; }
  if (game.screen === 'help') { helpScreen(g, game, t, mouse); return; }

  backdrop(g);
  const level = LEVELS[game.levelIndex];
  framedPanel(g, game.scene, 0, t, 'THE FIRST TELLING');
  framedPanel(g, game.scene, 1, t, 'THE SECOND TELLING');
  const reveal = game.screen === 'clear' || game.screen === 'fail' || game.screen === 'done';
  markers(g, game, t, reveal);
  hud(g, game, mouse, muted);
  void level;

  if (game.screen === 'paused') {
    const { y } = overlayCard(g, 440, 300);
    text(g, 'Paused', W / 2, y + 64, { size: 36, align: 'center', colour: GOLD, weight: '700' });
    text(g, 'The paintings wait. So does the clock.', W / 2, y + 108, { size: 17, align: 'center', colour: DIM });
    button(g, mouse, 'pause', W / 2 - 110, y + 140, 220, 48, 'Resume', { primary: true, size: 19 });
    button(g, mouse, 'album', W / 2 - 110, y + 202, 220, 48, 'Leave to album', { size: 18 });
  }
  if (reveal) settlement(g, game, mouse);
}

export function panelAt(x, y) {
  for (let side = 0; side < 2; side++) {
    const p = PANELS[side];
    if (x >= p.x && x <= p.x + PANEL_W && y >= p.y && y <= p.y + PANEL_H) {
      return { side, x: x - p.x, y: y - p.y };
    }
  }
  return null;
}
export { THEME_NAMES };
