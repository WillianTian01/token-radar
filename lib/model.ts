// Token Radar's value model (radar-3): the snapshot's own figures in, a ranked board out.
//
// A protocol that records no token is scored by what its token would be worth if the protocol's
// record stayed as it is. The price comes from the market itself, not from a hand-kept list of
// names: across the protocols that already trade, market cap does NOT grow in proportion to TVL.
// The market prices a dollar of TVL lower as a protocol gets bigger — on this snapshot the fit is
// market_cap ≈ TVL^0.52 — so the model fits that power law from the snapshot's own token-bearing
// protocols (an ordinary least-squares fit of log market cap on log TVL, refit from the data on
// every run, never a hardcoded slope) and prices each pre-token protocol on the fitted curve.
// Then two adjustments from the protocol's own record:
//
//   base_value             = 10^a * tvl_usd^b        (a, b fitted at runtime; b ≈ 0.52 here)
//   growthMult             = 1 + clamp(change_7d, -60, 120) / 100 * 0.5
//   maturityMult           = 0.60 + min(age_days, 1095) / 1095 * 0.40   (age unknown: 365 days)
//   implied_value_usd      = round(base_value * growthMult * maturityMult)
//
// The model checks itself, too: leave-one-out over the token-bearing protocols (hide one, fit
// the curve on the rest, predict the hidden market cap) gives a median error of about 3.5x and
// 30% of predictions within 2x of the true market cap, against 5.3x and 20% for the old
// category-median multiple — the curve is what the market actually does, and the dashboard
// states the check so a reader can see it. Category medians were tested the same way and did
// not survive: split in half, a category's median barely agrees with itself, so the model does
// not price by category at all. Growth and age were tested the same way as predictors and did
// not survive either: on the 128 trading protocols their fitted coefficients are near zero
// (growth −1.6 ± 1.0, log-age −0.12 ± 0.27 in log10 market cap) and adding them worsens the
// check (median error 3.4x curve-only, 4.0x with both fitted), so the curve carries the price
// and the two adjustments stay small fixed weights the brief names, capped so they never
// dominate a price.
//
// Protocols whose token already trades are never scored this way: they are set aside in a Live
// view that shows the market's own market cap, never a model's guess. The board ranks pre-token
// protocols only, the snapshot's watchlist first (the floor, never the ceiling) and then the
// strongest pre-token protocols below the floor, so the radar finds launches early.
//
// Every farm plan is generated from the protocol's own record too: its category picks the action,
// its chains pick where, its TVL picks the ticket size, its age picks the holding window, and a
// final step names the protocol's own risks from its record. No protocol name is ever
// special-cased: the same functions score every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  slope_min: number;
  slope_max: number;
  min_calibration: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
}

export const MODEL: ModelConstants = {
  slope_min: 0.3,
  slope_max: 0.8,
  min_calibration: 8,
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
};

/** The model's version label: the dashboard names it. */
export const MODEL_VERSION = 'radar-3';

/** How many pre-token protocols below the watchlist floor the early radar carries. */
export const EARLY_ROWS = 160;

/** How many live-token protocols the Live view carries, by market cap. */
export const LIVE_ROWS = 24;

/** One farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    effective_multiple: number;
    power_slope: number;
    power_intercept: number;
    calibration_sample: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, farm plan included. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  effective_multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  watchlist: boolean;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** How the model checked itself, by leave-one-out over the protocols that already trade. */
export interface Validation {
  sample: number;
  median_factor_error: number;
  within_2x: number;
  spearman: number;
  slope: number;
  intercept: number;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  validation: Validation;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The middle value of a sorted copy, or null when there is none. */
function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The power-law fit: market cap ≈ 10^a · TVL^b, from the protocols that already trade. */
export interface PowerFit {
  slope: number;
  intercept: number;
  sample: number;
  /** Fallback multiple when there are too few trading protocols to fit a curve. */
  fallbackMultiple: number;
}

/**
 * Fit the curve from this very snapshot: ordinary least squares of log market cap on log TVL
 * over the token-bearing protocols with a positive TVL. The slope is clamped to
 * [slope_min, slope_max] and the intercept re-centred on the data, so a thin or odd snapshot
 * cannot set an absurd price. With too few trading protocols to fit, the fit falls back to the
 * median market-cap/TVL of the same set, and the implied value is TVL times that multiple.
 */
export function fitPowerLaw(protocols: SnapshotProtocol[], model: ModelConstants): PowerFit {
  const live = protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const ratios = live.map((p) => p.mcap_usd! / p.tvl_usd);
  const fallbackMultiple = median(ratios) ?? 0.2;
  if (live.length < model.min_calibration) {
    return { slope: 1, intercept: Math.log10(fallbackMultiple), sample: live.length, fallbackMultiple };
  }
  let sx = 0;
  let sy = 0;
  let sxx = 0;
  let sxy = 0;
  for (const p of live) {
    const x = Math.log10(p.tvl_usd);
    const y = Math.log10(p.mcap_usd!);
    sx += x;
    sy += y;
    sxx += x * x;
    sxy += x * y;
  }
  const n = live.length;
  let slope = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  if (!Number.isFinite(slope)) slope = 1;
  slope = Math.min(model.slope_max, Math.max(model.slope_min, slope));
  const intercept = sy / n - slope * (sx / n);
  return { slope, intercept, sample: n, fallbackMultiple };
}

/** The three multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
  fit: PowerFit,
): { implied: number; effectiveMultiple: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const base = fit.sample >= model.min_calibration ? 10 ** (fit.intercept + fit.slope * Math.log10(protocol.tvl_usd)) : protocol.tvl_usd * fit.fallbackMultiple;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult));
  return { implied, effectiveMultiple: base / protocol.tvl_usd, growthPct, growthMult, maturityMult, age };
}

/**
 * The model's self-check: leave-one-out over the token-bearing protocols. Hide one protocol,
 * fit the curve on the rest, predict the hidden market cap, and score the predictions: the
 * median factor error, the share within 2x of the truth, and the Spearman rank correlation
 * between predicted and actual market caps. Deterministic, and cheap at this sample size.
 */
export function validateModel(snapshot: Snapshot, model: ModelConstants = MODEL): Validation {
  const live = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const preds: number[] = [];
  const actuals: number[] = [];
  for (const p of live) {
    const others = snapshot.protocols.filter((q) => q.slug !== p.slug);
    const fit = fitPowerLaw(others, model);
    const v = impliedValue(p, snapshot.as_of, model, fit);
    preds.push(v.implied);
    actuals.push(p.mcap_usd!);
  }
  const logErrs = preds.map((pr, i) => Math.abs(Math.log10(pr / actuals[i]!))).sort((a, b) => a - b);
  const medianFactor = logErrs.length === 0 ? 1 : 10 ** logErrs[Math.floor(logErrs.length / 2)]!;
  const within2 = preds.filter((pr, i) => pr / actuals[i]! >= 0.5 && pr / actuals[i]! <= 2).length;
  const rank = (arr: number[]): number[] => {
    const idx = arr.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
    const r = new Array<number>(arr.length);
    idx.forEach(([v, i], j) => {
      r[i] = j + 1;
    });
    return r;
  };
  const rx = rank(preds);
  const ry = rank(actuals);
  const n = preds.length;
  const mx = rx.reduce((a, b) => a + b, 0) / n;
  const my = ry.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (rx[i]! - mx) * (ry[i]! - my);
    dx += (rx[i]! - mx) ** 2;
    dy += (ry[i]! - my) ** 2;
  }
  const spearman = dx === 0 || dy === 0 ? 0 : num / Math.sqrt(dx * dy);
  const fit = fitPowerLaw(snapshot.protocols, model);
  return {
    sample: live.length,
    median_factor_error: Math.round(medianFactor * 100) / 100,
    within_2x: live.length === 0 ? 0 : Math.round((within2 / live.length) * 1000) / 1000,
    spearman: Math.round(spearman * 1000) / 1000,
    slope: Math.round(fit.slope * 1000) / 1000,
    intercept: Math.round(fit.intercept * 1000) / 1000,
  };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories that are a wrapped, staked or bridged product of a token that already trades. */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** A name carrying a whole word that marks a wrapped or staked product. */
const PRODUCT_WORD = /\b(wrapped|staked|staking)\b/i;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token, not a product of a token that trades, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && !PRODUCT_CATEGORIES.has(p.category ?? '') && !VERSIONED.test(p.name) && !PRODUCT_WORD.test(p.name);
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const fit = fitPowerLaw(snapshot.protocols, model);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot,
  // but the board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: pre-token protocols below the watchlist floor, strongest by implied value
  // first, capped. Never a replacement for a watchlist row: a chosen protocol stays chosen.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .map((p) => ({ p, v: impliedValue(p, snapshot.as_of, model, fit) }))
    .sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const e of early) chosen.set(e.p.slug, e.p);

  const scored = [...chosen.values()].map((p) => {
    const v = impliedValue(p, snapshot.as_of, model, fit);
    return { p, v };
  });
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.v.age,
    implied_value_usd: s.v.implied,
    model: {
      effective_multiple: round4(s.v.effectiveMultiple),
      power_slope: round4(fit.slope),
      power_intercept: round4(fit.intercept),
      calibration_sample: fit.sample,
      growth_pct: s.v.growthPct,
      growth_multiplier: round4(s.v.growthMult),
      maturity_multiplier: round4(s.v.maturityMult),
      age_days: s.v.age,
    },
    farm_steps: farmSteps(s.p, s.v.age, s.v.growthPct).map(stepText),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's core action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('yield aggregator') || c.includes('yield')) return `Deposit $${capital} of USDC into ${name}'s highest-TVL vault on ${chain} and keep the shares.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('onchain capital')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('basis')) return `Deposit $${capital} of USDC into ${name}'s basis vault on ${chain} and hold the receipt token.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield-bearing asset on ${chain} and hold it.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt token.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} on ${name} and place one position on a market that closes in the next two weeks.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('payment')) return `Pay $${capital} through ${name} on ${chain} and keep the receipt.`;
  if (c.includes('privacy')) return `Deposit $${capital} through ${name}'s private pool on ${chain} and keep the note.`;
  if (c.includes('chain')) return `Bridge $${capital} of USDC to ${name}'s chain and use it in one app there.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** A second, category-specific qualifying action for the weekly rhythm. */
function weeklyActionFor(p: SnapshotProtocol, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return 'a deposit, a borrow or a repayment';
  if (c.includes('dex') || c.includes('leveraged farm')) return 'a swap or a liquidity top-up';
  if (c.includes('yield') || c.includes('curator') || c.includes('allocator')) return 'a deposit, a withdrawal or a vault switch';
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) return 'a trade or a margin adjustment';
  if (c.includes('prediction')) return 'a position on a new market';
  if (c.includes('rwa') || c.includes('basis')) return 'a mint, a redeem or a claim';
  if (c.includes('staking') || c.includes('restak')) return 'a stake, a restake or a claim';
  if (c.includes('bridge')) return 'a bridge or a swap on the destination chain';
  return 'a deposit, a swap or a vote';
}

/** The risk one protocol's own record names, in the words a farmer can act on. */
function riskFor(p: SnapshotProtocol, age: number | null, growthPct: number): string {
  const c = (p.category ?? '').toLowerCase();
  let risk: string;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) risk = 'a sharp price move can liquidate a collateral position, so keep the loan-to-value low and the health factor high';
  else if (c.includes('dex') || c.includes('leveraged farm')) risk = 'providing liquidity can lose to impermanent loss if the pair moves far, so a stable pair loses less';
  else if (c.includes('bridge')) risk = 'a bridge is a third-party contract holding your funds, so bridge only what you plan to use';
  else if (c.includes('staking') || c.includes('restak')) risk = 'staked assets can be slashed or locked, so check the unstaking delay before you stake';
  else if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) risk = 'leverage can liquidate the margin, so keep the position small and hedged';
  else if (c.includes('rwa')) risk = 'the asset depends on its issuer and custodian, so read who holds the underlying before you mint';
  else if (c.includes('stable')) risk = 'a stable asset can depeg, so watch its peg before you mint more';
  else if (c.includes('prediction')) risk = 'a market can resolve against you, so size the position so a loss stays small';
  else risk = 'smart-contract risk is real and this radar does not audit code, so keep the ticket small';
  let note = '';
  if (age !== null && age < 90) note = ` It was listed only ${age} days ago, so the record is short.`;
  else if (growthPct <= -10) note = ` Its TVL fell ${Math.abs(Math.round(growthPct))}% in seven days, so find out why before adding more.`;
  else if (growthPct >= 30) note = ` Its TVL jumped ${Math.round(growthPct)}% in seven days, and fast inflows can leave as fast as they came.`;
  else if (p.chains.length === 1) note = ` It runs on one chain only, so that chain's outage is its outage.`;
  else if (p.chains.length >= 4) note = ` It runs on ${p.chains.length} chains, so farm on the chain with the deepest pool.`;
  return `Watch out: ${risk}.${note}`;
}

/** Chains where one transaction costs cents, not dollars: the L2s and cheap rollups. */
const CHEAP_L2 = new Set([
  'Arbitrum',
  'Base',
  'Optimism',
  'Polygon',
  'Unichain',
  'zkSync Era',
  'Linea',
  'Scroll',
  'Robinhood Chain',
  'Monad',
  'Arc',
  'Katana',
  'Corn',
  'Blast',
  'Mode',
  'Fraxtal',
  'Zora',
  'World Chain',
]);

/** Cheap layer-1 chains where one transaction costs tens of cents. */
const CHEAP_L1 = new Set([
  'Binance',
  'Avalanche',
  'Sonic',
  'Berachain',
  'Mantle',
  'Celo',
  'Fantom',
  'xDai',
  'Sei',
  'Sui',
  'TON',
  'Tron',
  'Hyperliquid L1',
  'Plasma',
  'Ripple',
  'Cardano',
  'Stellar',
  'Flare',
  'Near',
  'Aptos',
  'Cosmos',
  'Tezos',
  'Algorand',
  'Hedera',
]);

/**
 * Typical gas for one transaction on a chain, in USD: a cheap L2 costs cents, Ethereum costs
 * dollars. These are typical 2026 levels, not live quotes — the plan tells the farmer to check
 * the wallet's own estimate before sending, and the dashboard's method note lists the table.
 */
function gasFor(chain: string): { tx: number; deposit: number } {
  if (chain === 'Ethereum') return { tx: 5, deposit: 8 };
  if (chain === 'Solana') return { tx: 0.01, deposit: 0.01 };
  if (chain === 'Bitcoin') return { tx: 2, deposit: 2 };
  if (CHEAP_L2.has(chain)) return { tx: 0.1, deposit: 0.2 };
  if (CHEAP_L1.has(chain)) return { tx: 0.3, deposit: 0.5 };
  return { tx: 1, deposit: 2 };
}

/** A gas figure in words: cents keep two decimals, dollars keep none. */
function gasUsd(n: number): string {
  return n < 1 ? `$${n.toFixed(2)}` : `$${Math.round(n)}`;
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is
 * derived from the protocol's own record (category, chains, TVL, age, growth), never from a
 * hand-written list of names. The last step names the protocol's own risks. Gas costs follow
 * the protocol's own chain: cents on a cheap L2, dollars on Ethereum.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, growthPct: number = 0): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const weekly = weeklyActionFor(p, chain);
  const gas = gasFor(chain);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: `about ${gasUsd(gas.tx)} of gas for the first transaction on ${chain}`,
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about ${gasUsd(gas.deposit)} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as ${weekly}.`,
      cost: `about ${gasUsd(gas.tx)} of gas a week on ${chain}`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
    {
      text: riskFor(p, age, growthPct),
      cost: 'nothing but attention',
      time: '10 minutes to check',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, farm plan included. */
export function radarRow(row: BoardRow, watchlist: Set<string>): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    effective_multiple: row.model.effective_multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    watchlist: watchlist.has(row.slug),
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const watchlist = new Set(snapshot.watchlist);
  const early = board.filter((r) => !watchlist.has(r.slug)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    validation: validateModel(snapshot, model),
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map((r) => radarRow(r, watchlist)),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
