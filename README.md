# twice-told

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/penguinss789/twice-told/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/penguinss789/twice-told/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**Twice-Told.** Every painting is told twice — and the second telling
lies. Two framed pictures hang side by side in a dark gallery, drawn
element by element on canvas: a harbour at dawn, a lantern market, a
snowfall village, a caravan oasis, a forest shrine, a night observatory.
Somewhere between the first telling and the second, a few details quietly
changed: a lantern went dark, a cat lost its collar bell, a boat changed
colour, a window lit up. Find them all before the light fades. Built for
the make.fun competition
[best-spot-the-difference-game-20261215-0400](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400).

## The game

- **The paintings are grown, not stored.** Each scene is generated from a
  seed out of 40–60 drawn elements — boats, stalls, pines, owls, jars,
  snowmen — so every replay repaints the picture with new colours, new
  scatter and new hiding places. The second telling is the same element
  list with a few mutations, so a difference is always exactly one element
  drawn differently: recoloured, missing, extra, resized, flipped,
  lit or unlit, patterned or plain, or shifted a few pixels.
- **Eight paintings, rising stakes.** Differences climb from 5 to 12 and
  the mutations get subtler — smaller size steps, nearer colours, shorter
  shifts — ending with two harder "second tellings" of the market and the
  harbour. The counter up top always says how many are found and how many
  are still hiding, with a pip for each.
- **Streaks pay, guesses cost.** Consecutive finds are worth more each
  time (100, 125, 150, …) and the chime climbs with the streak. A wrong
  guess costs 5 seconds and breaks the streak. Three hints per painting
  shimmer around one hiding place for 10 seconds of clock.
- **The album keeps score.** Solved paintings earn up to three stars for
  fast, clean work, and each painting carries a mastery objective — no
  hints, a five-find streak, zero mistakes, three finds in fifteen
  seconds — that stamps a gold seal on its postcard. Best scores, stars
  and seals collect in the album, and progress survives in
  `localStorage`. The two remix paintings add a paired change: two
  elements exchange colours, each plausible alone, only the pair giving
  it away.
- **Sound is synthesized.** Gallery hush, brush clicks, streak chimes,
  a hint shimmer and a small fanfare — all WebAudio, no audio files.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). No network, no build step.

| Input | Action |
| --- | --- |
| Click / tap | Mark a difference in either painting |
| Arrow keys | Move the search ring |
| Tab | Switch the ring to the other painting |
| Enter / Space | Mark at the ring |
| H | Hint (shimmer, −10s) |
| P / Esc | Pause |
| M | Mute |

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome.

## Files

- `game/` — the playable game (plain canvas, no library): `index.html`
  plus `src/` split by job (`random`, `art` — the element painters,
  `scenes` — the six paintings and their mutations, `game` — rules with
  no DOM, `render`, `audio`, `shots`, `main`).
- `screenshots/` — renders of the game itself: the lantern market
  mid-hunt (6 found, 5 to go), the harbour early on, the album, and a
  solved shrine with its settlement.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`.
- `shots.json` — the four screenshot scenes
  (`?shot=cover|harbour|album|solved&seed=1`).

## License

MIT — see `LICENSE`.
