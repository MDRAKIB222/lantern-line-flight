# LANTERN LINE — Dawn Mail Run

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/MDRAKIB222/lantern-line-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/MDRAKIB222/lantern-line-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Fly a floatplane on a dawn mail run through twelve golden lantern rings across four legs — a river delta, a canyon, an alpine lake and a coastal landing — with leg-end checkpoints at rings 3, 6, 9 and 12, then put her down on the water to finish the route.

## How to run

Play it locally (Node 22, no dependencies, no build step):

```sh
node serve.ts
```

Then open <http://localhost:8080>.

Build the make.fun hand-in bundle (copies `game/` and `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- **Mouse** — steer
- **W / S** — throttle up / down
- **Shift** — boost
- **Space** — drop a flare
- **R** — restart at the last ring
- **P** — pause
