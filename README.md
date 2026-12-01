# btc-trend-rider-24h

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/anggianugrah214-eng/btc-trend-rider-24h/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/anggianugrah214-eng/btc-trend-rider-24h/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A BTC trading bot for make.fun's "Race a BTC trading bot live for 24 hours" bounty ($100 in USDC). It trades Coinbase Wrapped BTC (cbBTC) against USDC, minute by minute, in the bars-replay harness.

## Strategy

One-minute bars are mostly noise (about 7 bps of jitter per minute) while a full-size round trip costs roughly 30 bps in fees, slippage and price impact, so trading often is a guaranteed bleed. This bot trades rarely and only with the trend:

- **Enter once, full size**, when the close has recovered to sit 0.3% above its slow 120-bar EMA.
- **Hold through the chop.** No profit target, no re-trading of every wiggle.
- **Exit only on a real break**: a 2% trailing drawdown from the peak close, or a 3% loss against cost.
- **Cool down 120 bars** after an exit, and never open a new position in the last hour of the window, when no move is left to pay back the round-trip cost.

Long only, no leverage, no shorts, no clock, no randomness — the same bars always give the same orders.

## Local result (dev window)

Graded with the kit's own grader (`node cli/makefun.mjs grade-local`):

- **Net PnL: +$31.71 USDC** on the 24h dev window (return +3.17%)
- Trades: 1 · Max drawdown: 1.94% · Fees: $0.81
- Guardrails: compliant (≥1 trade, drawdown ≤ 25%)
- Deterministic: two runs produce byte-identical action logs

## Run it

```sh
node main.ts
```

The bot speaks agent-fun/bars-replay/v1 on stdin/stdout; `vendor/makefun-bars.ts` is the kit's SDK shim, copied byte-identical.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
