# tactics-game-makefun

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yutostore-ind/tactics-game-makefun/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/yutostore-ind/tactics-game-makefun/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Emberline Tactics — Hold the Ashen Ford.** A complete turn-based tactics
game in the browser. Five Emberline regulars — knight, archer, mage,
cleric, scout — hold the west bank against six Ash Company raiders on a
10×8 map of forest, hills, river and ruins. Every unit moves and strikes
each round; then the raiders answer with an AI that hunts kills, soft
targets, cover and high ground.

Positioning is the game: forest cover shaves 25 off incoming hit chance,
hills grant +10 hit and archers +1 range, flanking with an ally adds +15
hit (and +5 damage for the scout), the knight guards adjacent allies for
−3 damage, the mage's ember bolt splashes, and the cleric mends instead of
attacking. Hover any enemy in range and the preview shows hit chance,
damage, and every reason behind the numbers — and when a shot misses, the
battle log explains exactly why.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests: `game/index.html` and its ES modules
play offline in desktop Chrome. Hand the entry in with
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
Rules tests (movement, terrain, combat maths, AI, a full simulated
battle): `node tests/tactics.test.mjs`.

## How to play

- **Click a unit** (teal ring) — blue tiles are its moves, red frames its
  attack range, gold corners mark enemies it can strike now.
- **Move, then strike** — or strike first and stay. The cleric clicks a
  wounded ally to mend 13 HP.
- **End turn (E)** — the Ash Company moves. Defeat all six raiders.
- **Tab** next ready unit · **W** wait · arrow keys + **Enter** also play ·
  **H** help · **M** mute · **R** restart.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
