# BTC Ledger — Confirmed-Trend Rider

A paper-trading bot for the make.fun BTC Ledger bounty. It reads one
15-minute candle JSON object per line on stdin (ETH, SOL, RAY quoted in BTC)
and answers each line with one decision JSON object: hold, buy, or sell.
See STRATEGY.md for how it decides.

## Run it

```sh
node main.ts
```
