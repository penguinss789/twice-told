// Twice-Told — entry point. Wires the canvas, input (mouse, touch,
// keyboard), sound and the frame loop to the rules in game.js and the
// painter in render.js. No network, no assets: everything is drawn and
// synthesized in code.
import { Game } from './game.js';
import { LEVELS } from './scenes.js';
import { render, BUTTONS, panelAt, W, H } from './render.js';
import { Sound } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const g = canvas.getContext('2d');
const game = new Game();
const sound = new Sound();
const mouse = { x: -1, y: -1 };

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let frozenTime = null;
if (shot) {
  const t = applyShot(game, shot);
  if (t !== null) frozenTime = t;
}
// Exposed for the headless play-test; harmless in the browser.
window.__twiceTold = { game, sound };

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2;
  const oy = (rect.height - H * scale) / 2;
  return {
    x: (event.clientX - rect.left - ox) / scale,
    y: (event.clientY - rect.top - oy) / scale,
  };
}

function announce(msg) { if (status) status.textContent = msg; }

function act(id) {
  sound.ensure();
  sound.click();
  if (id === 'play') {
    game.startLevel(Math.min(game.unlocked, LEVELS.length) - 1);
    announce(`${LEVELS[game.levelIndex].title}. ${game.remainCount} differences to find.`);
  } else if (id === 'album') game.screen = 'album';
  else if (id === 'help') game.screen = 'help';
  else if (id === 'title') game.screen = 'title';
  else if (id === 'next') game.startLevel(game.levelIndex + 1);
  else if (id === 'retry') game.startLevel(game.levelIndex);
  else if (id.startsWith('level:')) game.startLevel(Number(id.slice(6)));
  else if (id === 'hint') doHint();
  else if (id === 'pause') {
    if (game.screen === 'play') game.screen = 'paused';
    else if (game.screen === 'paused') game.screen = 'play';
  } else if (id === 'mute') {
    const muted = sound.toggleMute();
    announce(muted ? 'Sound off.' : 'Sound on.');
  }
}

function doHint() {
  const target = game.useHint();
  if (target) {
    sound.hint();
    announce(`A hint shimmers. ${game.hintsLeft} hints left.`);
  }
}

function doGuess(side, x, y) {
  const before = game.screen;
  const res = game.guess(side, x, y);
  if (res.result === 'found') {
    sound.found(game.streak);
    announce(game.remainCount
      ? `Found. ${game.remainCount} still hiding.`
      : 'All found. Painting solved.');
    if (game.screen !== before) sound.clear();
  } else if (res.result === 'wrong') {
    sound.wrong();
    announce(`Not there. Five seconds lost. ${game.remainCount} still hiding.`);
    if (game.screen === 'fail') sound.fail();
  }
}

canvas.addEventListener('pointermove', (event) => {
  const p = toLogical(event);
  mouse.x = p.x; mouse.y = p.y;
});
canvas.addEventListener('pointerdown', (event) => {
  sound.ensure();
  const p = toLogical(event);
  mouse.x = p.x; mouse.y = p.y;
  for (const b of BUTTONS) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      act(b.id);
      return;
    }
  }
  if (game.screen === 'play') {
    const hit = panelAt(p.x, p.y);
    if (hit) doGuess(hit.side, hit.x, hit.y);
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key;
  sound.ensure();
  if (key === 'm' || key === 'M') { act('mute'); return; }
  if (game.screen === 'title' && (key === 'Enter' || key === ' ')) { act('play'); return; }
  if (game.screen === 'album' && key === 'Escape') { game.screen = 'title'; return; }
  if (game.screen === 'help' && (key === 'Escape' || key === 'Enter')) { game.screen = 'title'; return; }
  if ((game.screen === 'clear' || game.screen === 'done') && key === 'Enter') {
    act(game.screen === 'done' ? 'album' : 'next'); return;
  }
  if (game.screen === 'fail' && key === 'Enter') { act('retry'); return; }
  if (key === 'p' || key === 'P' || key === 'Escape') {
    if (game.screen === 'play' || game.screen === 'paused') act('pause');
    return;
  }
  if (game.screen !== 'play') return;
  const step = event.shiftKey ? 6 : 18;
  const cursor = game.cursor;
  if (key.startsWith('Arrow')) {
    cursor.active = true;
    if (key === 'ArrowLeft') cursor.x = Math.max(8, cursor.x - step);
    if (key === 'ArrowRight') cursor.x = Math.min(584, cursor.x + step);
    if (key === 'ArrowUp') cursor.y = Math.max(8, cursor.y - step);
    if (key === 'ArrowDown') cursor.y = Math.min(492, cursor.y + step);
    event.preventDefault();
  } else if (key === 'Tab') {
    cursor.active = true;
    cursor.side = 1 - cursor.side;
    event.preventDefault();
  } else if (key === 'Enter' || key === ' ') {
    cursor.active = true;
    doGuess(cursor.side, cursor.x, cursor.y);
    event.preventDefault();
  } else if (key === 'h' || key === 'H') {
    doHint();
  }
});

let last = performance.now();
let animTime = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  animTime += dt;
  if (frozenTime === null) {
    const event = game.update(dt);
    if (event === 'tick') sound.tick();
    if (event === 'fail') sound.fail();
  }
  const scale = Math.min(canvas.width / W, canvas.height / H);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#171126';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  render(g, game, frozenTime ?? animTime, mouse, sound.muted);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
