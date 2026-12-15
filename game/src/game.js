// Game state and rules, with no DOM in it: the headless test drives this
// class through whole levels. Rendering and input live elsewhere and only
// read this state; every rule (timer, streak, hint cost, stars, album
// progress) is decided here.
import { LEVELS, growScene } from './scenes.js';

export const WRONG_TIME_PENALTY = 5;
export const HINT_TIME_COST = 10;
export const HINTS_PER_LEVEL = 3;

// One mastery objective per painting; earning it stamps a gold seal on
// the album postcard. All are checked from stats the game already tracks.
export const OBJECTIVES = [
  { text: 'Finish without a hint', test: (g) => g.hintsLeft === HINTS_PER_LEVEL },
  { text: 'Chain a streak of five', test: (g) => g.bestStreak >= 5 },
  { text: 'Make zero mistakes', test: (g) => g.mistakes === 0 },
  { text: 'Finish with half the time left', test: (g, level) => g.timeLeft >= level.time / 2 },
  { text: 'Find three in fifteen seconds', test: (g) => g.findTimes.some((t, i) => g.findTimes[i + 2] !== undefined && g.findTimes[i + 2] - t <= 15) },
  { text: 'A perfect streak, start to finish', test: (g) => g.mistakes === 0 && g.bestStreak === g.scene.diffs.length },
  { text: 'Chain a streak of seven', test: (g) => g.bestStreak >= 7 },
  { text: 'Finish without a hint', test: (g) => g.hintsLeft === HINTS_PER_LEVEL },
];

const SAVE_KEY = 'twice-told-save-v1';

export class Game {
  constructor() {
    this.screen = 'title'; // title | play | paused | help | album | clear | fail | done
    this.levelIndex = 0;
    this.scene = null;
    this.timeLeft = 0;
    this.score = 0;
    this.levelScore = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.mistakes = 0;
    this.hintsLeft = HINTS_PER_LEVEL;
    this.hintDiff = null;      // diff id currently shimmering
    this.hintUntil = 0;        // game-clock seconds
    this.clock = 0;            // seconds since this level started
    this.lastTickSecond = -1;
    this.marks = [];           // transient feedback {x,y,side,kind,at}
    this.findTimes = [];       // clock time of each find (mastery checks)
    this.lastFoundId = null;
    this.cursor = { side: 0, x: 296, y: 250, active: false };
    this.result = null;        // settlement of the last finished level
    this.runSeed = 1;
    this.save = this.loadSave();
  }

  loadSave() {
    try {
      const raw = typeof localStorage !== 'undefined' && localStorage.getItem(SAVE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && Array.isArray(s.levels)) return s;
      }
    } catch { /* a fresh album */ }
    return { levels: LEVELS.map(() => ({ stars: 0, best: 0, plays: 0, seal: false })), totalBest: 0 };
  }
  persist() {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch { /* private mode: play on without saving */ }
  }
  get unlocked() {
    let n = 1;
    for (let i = 0; i < LEVELS.length - 1; i++) {
      if (this.save.levels[i].stars > 0) n = i + 2;
    }
    return Math.min(n, LEVELS.length);
  }
  get foundCount() { return this.scene ? this.scene.diffs.filter((d) => d.found).length : 0; }
  get remainCount() { return this.scene ? this.scene.diffs.length - this.foundCount : 0; }

  startLevel(index, seed) {
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
    const level = LEVELS[this.levelIndex];
    this.runSeed = seed ?? (this.save.levels[this.levelIndex].plays + 1);
    this.scene = growScene(this.levelIndex, this.runSeed);
    this.timeLeft = level.time;
    this.levelScore = 0;
    this.streak = 0;
    this.bestStreak = 0;
    this.mistakes = 0;
    this.hintsLeft = HINTS_PER_LEVEL;
    this.hintDiff = null;
    this.clock = 0;
    this.lastTickSecond = -1;
    this.marks = [];
    this.findTimes = [];
    this.lastFoundId = null;
    this.result = null;
    this.cursor = { side: 0, x: 296, y: 250, active: false };
    this.screen = 'play';
    this.save.levels[this.levelIndex].plays++;
    this.persist();
  }

  // Advance the level clock. Returns 'tick' on whole seconds under 11s so
  // the caller can sound the countdown, 'fail' when time runs out.
  update(dt) {
    if (this.screen !== 'play') return null;
    this.clock += dt;
    this.timeLeft -= dt;
    this.marks = this.marks.filter((m) => this.clock - m.at < 1.1);
    if (this.hintDiff !== null && this.clock > this.hintUntil) this.hintDiff = null;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.finish(false);
      return 'fail';
    }
    const whole = Math.ceil(this.timeLeft);
    if (whole <= 10 && whole !== this.lastTickSecond) {
      this.lastTickSecond = whole;
      return 'tick';
    }
    return null;
  }

  // A guess in panel space on either painting. Returns
  // { result: 'found'|'wrong'|'already'|'ignored', diff?, gained? }
  guess(side, x, y) {
    if (this.screen !== 'play' || !this.scene) return { result: 'ignored' };
    let nearest = null, nearestDist = Infinity;
    for (const d of this.scene.diffs) {
      const dist = Math.hypot(d.x - x, d.y - y);
      if (dist < nearestDist) { nearestDist = dist; nearest = d; }
    }
    if (nearest && nearestDist <= nearest.r) {
      if (nearest.found) return { result: 'already', diff: nearest };
      nearest.found = true;
      this.findTimes.push(this.clock);
      this.lastFoundId = nearest.id;
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      const gained = Math.round(100 * (1 + 0.25 * Math.min(this.streak - 1, 8)));
      this.levelScore += gained;
      this.marks.push({ x: nearest.x, y: nearest.y, side, kind: 'found', at: this.clock });
      if (this.remainCount === 0) this.finish(true);
      return { result: 'found', diff: nearest, gained };
    }
    this.streak = 0;
    this.mistakes++;
    this.timeLeft = Math.max(0, this.timeLeft - WRONG_TIME_PENALTY);
    this.levelScore = Math.max(0, this.levelScore - 50);
    this.marks.push({ x, y, side, kind: 'wrong', at: this.clock });
    if (this.timeLeft <= 0) this.finish(false);
    return { result: 'wrong' };
  }

  useHint() {
    if (this.screen !== 'play' || this.hintsLeft <= 0 || !this.scene) return null;
    const unfound = this.scene.diffs.filter((d) => !d.found);
    if (!unfound.length) return null;
    // Hint the difference nearest the middle of the remaining set, so it
    // helps without simply giving away the easiest corner.
    const cx = unfound.reduce((a, d) => a + d.x, 0) / unfound.length;
    const cy = unfound.reduce((a, d) => a + d.y, 0) / unfound.length;
    const target = unfound.slice().sort((a, b) =>
      Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy))[0];
    this.hintsLeft--;
    this.timeLeft = Math.max(1, this.timeLeft - HINT_TIME_COST);
    this.hintDiff = target.id;
    this.hintUntil = this.clock + 2.4;
    return target;
  }

  finish(won) {
    const level = LEVELS[this.levelIndex];
    const timeBonus = won ? Math.round(this.timeLeft) * 5 : 0;
    const total = this.levelScore + timeBonus;
    let stars = 0;
    if (won) {
      const ratio = this.timeLeft / level.time;
      stars = 1 + (ratio > 0.22 && this.mistakes <= 4 ? 1 : 0) + (ratio > 0.45 && this.mistakes <= 1 ? 1 : 0);
    }
    const sealEarned = won && OBJECTIVES[this.levelIndex].test(this, level);
    this.result = {
      won, stars, timeBonus, total, sealEarned,
      objective: OBJECTIVES[this.levelIndex].text,
      found: this.foundCount, diffs: this.scene.diffs.length,
      mistakes: this.mistakes, bestStreak: this.bestStreak,
      timeLeft: Math.round(this.timeLeft),
      isLast: this.levelIndex === LEVELS.length - 1,
    };
    if (won) {
      const rec = this.save.levels[this.levelIndex];
      rec.stars = Math.max(rec.stars, stars);
      rec.best = Math.max(rec.best, total);
      if (sealEarned) rec.seal = true;
      this.save.totalBest = this.save.levels.reduce((a, l) => a + l.best, 0);
      this.persist();
    }
    this.score += total;
    this.levelScore = 0; // folded into score; HUD must not count it twice
    this.screen = won ? (this.result.isLast ? 'done' : 'clear') : 'fail';
  }
}
