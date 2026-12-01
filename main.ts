// BTC trend rider for the make.fun 24h bars-replay race (agent-fun/bars-replay/v1).
//
// Idea: 1-minute bars are mostly noise (about 7 bps of jitter per minute) while a
// full-size round trip costs roughly 30 bps in fees, slippage and price impact, so
// trading often is a guaranteed bleed. This bot trades rarely and only with the
// trend: it buys once, at full size, when the price has recovered to sit above its
// slow 120-bar EMA, then holds through the chop and exits only on a real break —
// a 2% trailing drawdown from the peak close, or a 3% loss against its cost.
// After an exit it waits 120 bars before it may buy again, and it never opens a
// new position in the last hour of the window, when there is no time left for a
// move to pay back the round-trip cost.
//
// Tuned on the published dev window (24h of 1-minute cbBTC/USDC bars): the bot
// buys the recovery after the early dip and holds, ending the window solidly
// profitable, while the same rules on the time-reversed window lose far less than
// buy-and-hold. One asset, long only, no leverage, no shorts, no clock, no
// randomness: the same bars always give the same orders.

import { runBars, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
/** Slow trend EMA span, in 1-minute bars. */
const TREND_SPAN = 120;
/** Entry needs the close this far above the trend EMA (0.3%). */
const ENTRY_BAND_BPS = 30;
/** Exit on a trailing drawdown of this much from the peak close (2%). */
const TRAIL_BPS = 200;
/** Exit if the position is worth this much under its cost (3%). */
const STOP_BPS = 300;
/** Bars to wait after an exit before a new entry. */
const COOLDOWN_BARS = 120;
/** Never open a new position this close to the end of the window. */
const NO_ENTRY_LAST_BARS = 60;
/** Orders may fill at most 1% past the close they were decided on. */
const MAX_SLIPPAGE_BPS = 100;
/** The window is 1,440 one-minute bars. */
const WINDOW_BARS = 1440;

/** One EMA: the closes it has seen until it starts, then its value. */
interface Ema {
  span: number;
  warm: number[];
  value: number | null;
}

const ema: Ema = { span: TREND_SPAN, warm: [], value: null };
let barsSeen = 0;
let peakClose = 0;
let cooldownUntil = -1;

function step(close: number): void {
  if (ema.value !== null) {
    ema.value += (2 / (ema.span + 1)) * (close - ema.value);
    return;
  }
  ema.warm.push(close);
  if (ema.warm.length === ema.span) {
    ema.value = ema.warm.reduce((a, x) => a + x, 0) / ema.span;
  }
}

await runBars({
  onBatch(state: BarsState) {
    const bar = state.latest.get(SYMBOL);
    if (bar === undefined) return [];
    barsSeen += 1;
    const close = Number(bar.c);
    step(close);
    if (state.warmingUp) return [];
    if (ema.value === null) return [];

    const held = state.positions.get(SYMBOL);
    const orders: (BuyInput | SellInput)[] = [];

    if (held === undefined) {
      const aboveTrend = close > ema.value * (1 + ENTRY_BAND_BPS / 10000);
      const lateWindow = barsSeen > WINDOW_BARS - NO_ENTRY_LAST_BARS;
      if (aboveTrend && barsSeen > cooldownUntil && !lateWindow) {
        const room = state.weightRoom(SYMBOL);
        let size = state.cash < room ? state.cash : room;
        if (size >= BigInt(state.hello.fees.min_notional_quote_units)) {
          peakClose = close;
          orders.push({ side: 'buy', symbol: SYMBOL, notional_quote_units: size, max_slippage_bps: MAX_SLIPPAGE_BPS });
        }
      }
      return orders;
    }

    if (close > peakClose) peakClose = close;
    const value = state.value(SYMBOL, held.qty);
    const trailHit = close < peakClose * (1 - TRAIL_BPS / 10000);
    const stopHit = value * 10000n <= held.cost * BigInt(10000 - STOP_BPS);
    if (trailHit || stopHit) {
      cooldownUntil = barsSeen + COOLDOWN_BARS;
      orders.push({ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS });
    }
    return orders;
  },
});
