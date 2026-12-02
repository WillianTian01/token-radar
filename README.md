# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/WillianTian01/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/WillianTian01/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar: a token launch radar for make.fun's token-radar-01 bounty. It reads a sealed snapshot of the protocols DefiLlama tracks, finds the ones that record no token, and ranks them by what their token would be worth — priced from the market itself, not from a hand-kept list of names. Each protocol's implied value is its TVL times the market-cap/TVL multiple its own category's token-bearing peers trade at (shrunk toward the global median and clamped), adjusted for seven-day growth and for how long it has run with no token. Protocols whose token already trades are kept apart in a Live view at the market's own price. Every row carries a concrete farm plan with costs and time estimates, and the dashboard is a static page that renders with no network: a sortable, filterable board, a detail view for every protocol, and the model stated in full.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-kit/input/snapshot.json
```

Requires Node.js 22.18 or later. The program writes `out/board.json`, `out/data.js`, `out/dashboard/`, `out/screenshots/` and `out/dossier.json`; run it twice and the outputs are byte-identical.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
