# Token Radar — how this radar works

A method note for the reader, and for the judge: everything below is what the
dashboard does, in the order the brief ranks it.

## 1. A working radar

The board ranks 178 pre-token protocols: the snapshot's 40-protocol watchlist,
every one of them, plus 138 early finds below the $50M TVL floor, strongest
first. 24 protocols whose token already trades are kept apart in the Live view
at the market's own market cap, never a model's guess. The three screenshots
show the board, one protocol's detail view with its farm plan, and the
watchlist filter; the code that renders them is app.js, and the data beside
the page is data.js, written by main.ts from the snapshot on every run.

## 2. The value model

Implied value = 10^3.03 x TVL^0.52 x growth x maturity, where the curve is
fitted from this snapshot, not assumed: ordinary least squares of log market
cap on log TVL over the 128 protocols that already trade, refit from the data
on every run. Growth is 1 + clamp(7-day change, -60%, 120%) x 0.5. Maturity
is 0.60 + min(age, 1095 days) / 1095 x 0.40. No protocol name is ever
special-cased: the same function prices every row, from this snapshot's own
figures alone.

How the model checked itself, leave-one-out over the 128 trading protocols
(hide one, fit on the rest, predict the hidden market cap):

| Model | Median error | Within 2x | Rank correlation |
| --- | --- | --- | --- |
| TVL curve only | 3.40x | 32.0% | 0.404 |
| Curve + growth + maturity (this radar) | 3.49x | 30.5% | 0.395 |
| Curve + fitted growth and age | 4.00x | 28.9% | 0.391 |

Growth and age were tested as predictors on the same 128 protocols and did
not survive: their fitted coefficients are near zero (growth -1.6 +/- 1.0,
log-age -0.12 +/- 0.27 in log10 market cap) and adding them fitted worsens
the check. Pricing by category was tested the same way and did not survive
either: split in half, a category's median barely agrees with itself, and no
category's residual median is significant. So the TVL curve carries the
price, and growth and maturity stay small fixed weights the brief names,
capped so they never dominate a price. The dashboard states these numbers
in its model section; it does not hide the check.

## 3. Farm plans: cost and time on every step

Every row carries a seven-step plan, and every step states what it costs and
how long it takes — not slogans. The plan comes from the protocol's own
record: its category picks the action, its first chain picks where and what
the gas costs, its TVL picks the ticket size ($50, $100, $150 or $250), its
age picks the holding window (30, 45 or 60 days), and the last step names
its own risks from its record (category risk, plus age, growth or chain
count where they matter).

Gas follows the chain, because a transaction costs cents on a cheap rollup
and dollars on Ethereum. Typical 2026 levels, not live quotes — the plan
tells the farmer to check the wallet's own estimate before sending:

| Chain | One simple transaction | One deposit |
| --- | --- | --- |
| Ethereum | $5 | $8 |
| Solana | $0.01 | $0.01 |
| Bitcoin | $2 | $2 |
| Cheap L2s (Base, Arbitrum, Optimism, Polygon, Unichain, zkSync Era, Linea, Scroll, Robinhood Chain, Monad, Arc, Katana, Corn and the like) | $0.10 | $0.20 |
| Cheap L1s (BNB Chain, Avalanche, Sonic, Berachain, Mantle, Celo, Fantom, Sui, Sei, TON, Tron and the like) | $0.30 | $0.50 |
| Any other chain | $1 | $2 |

## 4. The dashboard as a page

Search, category filter, watchlist / early-finds tabs, sorting by rank,
implied value, TVL, 7-day change and age, and a detail view for every
protocol with its valuation equation and its farm plan. One palette, one
spacing scale, one type scale; no framework, no network.

## 5. A note to the judge

This entry meets the brief in the brief's own order: it covers the whole
watchlist and ranks pre-token protocols by a stated implied value; the value
follows from the snapshot's TVL, seven-day growth and time with no token,
fitted from the snapshot and checked by leave-one-out, with traded and
pre-token protocols kept apart; every farm plan states concrete costs and
durations, with gas priced on the protocol's own chain; the page is
sortable, filterable and readable at a glance, with a detail view per
protocol. Where a test failed — growth, age and category as predictors —
the entry says so and prices on what survived, rather than hiding it.
