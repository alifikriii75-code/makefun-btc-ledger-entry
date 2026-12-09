# Strategy

One position at a time, only in a confirmed uptrend against BTC.

- Track EMA(12), EMA(48), and 48-candle (12h) momentum of each asset's
  BTC-quoted 15-minute closes.
- Buy 100% of total holdings in the first asset with EMA(12) above EMA(48),
  close above EMA(48), and 12h momentum over +0.3%.
- Exit the whole position on a 1.5% fall from the entry close, a 1.5% fall
  from the highest close since entry (trailing stop), or EMA(12) crossing
  back under EMA(48).
- Otherwise hold, and wait 16 candles after an exit before re-entering the
  same asset. Entries are rare on purpose: every trade pays 0.3%, and the
  score multiplies final BTC by one minus the worst drawdown, so cutting a
  reversed trend early matters more than catching every move.
