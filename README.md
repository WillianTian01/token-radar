# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/WillianTian01/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/WillianTian01/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar: a token launch radar for make.fun's token-radar-01 bounty. It reads a sealed snapshot of the protocols DefiLlama tracks, finds the ones that record no token, and ranks them by what their token would be worth — priced from the market itself, not from a hand-kept list of names. Across the protocols that already trade, market cap grows as TVL to the power 0.52, so a dollar of TVL is worth less in a big protocol than in a small one; each protocol's implied value is priced on that fitted curve (fit from this snapshot on every run), adjusted for seven-day growth and for how long it has run with no token. The model checks itself by leave-one-out over the 128 trading protocols: the median prediction is off by a factor of 3.5× and 30.5% land within 2× of the true market cap, against 5.3× and 20% for a category-median multiple. Growth and age were tested as predictors on the same protocols and did not survive — their fitted coefficients are near zero — so the curve carries the price and the two adjustments stay small fixed weights the brief names. Protocols whose token already trades are kept apart in a Live view at the market's own price. Every row carries a concrete farm plan with costs, time estimates and its own risks, with gas priced on the protocol's own chain (cents on a cheap rollup, dollars on Ethereum); the method, the validation table and the gas table are written out in `dashboard/METHOD.md`. The dashboard is a static page that renders with no network: a sortable, filterable board, a detail view for every protocol, and the model stated in full.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../token-radar-01-kit/input/snapshot.json
```

Requires Node.js 22.18 or later. The program writes `out/board.json`, `out/data.js`, `out/dashboard/`, `out/screenshots/` and `out/dossier.json`; run it twice and the outputs are byte-identical.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
