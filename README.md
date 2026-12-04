# emberline-space-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/x76463822-ai/emberline-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/x76463822-ai/emberline-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

EMBERLINE — 余烬航线: pilot the solar-sail survey ship **Sable** through the Ember Belt. A solar storm is closing in from the edge of the system — you have six minutes to survey **12 sites**, gather **4 resources** (He-3, water ice, alloy, xenocrystal), ride gravity slingshots to save fuel, and bring the chart home.

- **12 named sites**: a ringed gas giant, a lava moon, a frozen comet, a wrecked survey ship, a xenocrystal geode, twin nav beacons, a dark reef nebula, a tidally locked world, an anomaly that answers back, a buried fuel cache, and the Storm's Eye — the last survey point before the front.
- **Fuel and time are the route**: thrust burns fuel, scans cost fuel, the storm wall shrinks every second. Discoveries change the next move — the wreck reveals a hidden fuel cache, the beacons unlock a nav uplink (×1.4 cruise speed).
- **3 endings**: full chart (12/12), safe return to Emberport, or lost to the storm. Rank S/A/B/C, 8 achievements, best score saved locally.
- **Feel**: thrust with real drift, gravity wells you can slingshot through, a scan pulse that answers, a discovery card that lands. Synthesized WebAudio (engine hum, scan ping, discovery chime, storm alarm) — M to mute.

**Controls**: WASD / arrows — thrust · click — steer toward pointer · SPACE — scan pulse · E — dock at Emberport (return home) · P / ESC — pause · R — restart · M — mute.

**Screenshots**: `?shot=title|cruise|scan|complete` loads a demo state through the same render path the player sees (frozen for a deterministic frame).

**Entry**: `main.ts` copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

License: MIT.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=t37mgx7d&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
