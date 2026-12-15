// Screenshot scenes (?shot=cover|harbour|album|solved&seed=1). Each one is
// a real game state reached through the real rules — guesses are made by
// calling game.guess on actual differences — then frozen at a fixed
// animation time so the render is deterministic.
export function applyShot(game, name) {
  const solveSome = (n) => {
    const diffs = game.scene.diffs.slice();
    for (let i = 0; i < Math.min(n, diffs.length); i++) {
      game.guess(i % 2, diffs[i].x, diffs[i].y);
    }
  };
  switch (name) {
    case 'cover':
      // The lantern market mid-hunt: six found and ringed, five still
      // hiding, the counter reading 6 FOUND · 5 TO GO.
      game.startLevel(6, 11);
      solveSome(6);
      game.timeLeft = 148;
      game.clock = 62;
      return 12.4;
    case 'harbour':
      game.startLevel(0, 5);
      solveSome(2);
      game.timeLeft = 104;
      game.clock = 38;
      return 7.2;
    case 'album':
      // A partly-filled album: four paintings solved with stars.
      game.save.levels = game.save.levels.map((l, i) => ({
        stars: [3, 2, 3, 1, 0, 0, 0, 0][i],
        best: [2140, 1680, 2290, 1210, 0, 0, 0, 0][i],
        plays: i < 4 ? 2 : 0,
        seal: i < 2,
      }));
      game.save.totalBest = 7320;
      game.screen = 'album';
      return 4.8;
    case 'solved':
      game.startLevel(4, 9);
      solveSome(game.scene.diffs.length);
      return 16.6;
    default:
      return null;
  }
}
