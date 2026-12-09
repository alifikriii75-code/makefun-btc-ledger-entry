// BTC Ledger bot: confirmed-trend rider, one position at a time.
//
// Per asset (ETH, SOL, RAY quoted in BTC) it tracks EMA(12) and EMA(48) of the
// 15-minute closes plus the 48-candle (12h) momentum. It buys 100% of total
// holdings in the first asset whose fast EMA is above its slow EMA, whose close
// is above the slow EMA, and whose 12h momentum is over +0.3% — a trend that is
// already confirmed, not a one-candle wiggle. It exits the whole position when
// the close falls 1.5% below the entry close or 1.5% below the highest close
// since entry (trailing stop), or when the fast EMA crosses back under the
// slow EMA. Only one position is held at a time, so the drawdown the score
// penalises stays tied to a single asset, and the tight trailing stop cuts a
// reversed trend before it can deepen that drawdown. Fees are 0.3% a trade, so
// entries are deliberately rare: on the practice window this made 17 trades.
//
// Orders decided on a candle fill at the next candle's open; a pending order
// whose asset has no candle at the next step is rejected by the replay, so the
// bot only marks a position open/closed when the asset's next line arrives
// exactly one step later, mirroring the baseline's bookkeeping.

import { createInterface } from "node:readline";

const STEP_MS = 15 * 60_000;
const FAST = 12;
const SLOW = 48;
const MOM_LB = 48;
const MOM_MIN = 0.003;
const STOP = 0.015;
const TRAIL = 0.015;
const COOL_MS = 16 * STEP_MS;

type View = {
  emaFast: number | null;
  emaSlow: number | null;
  closes: number[];
  held: boolean;
  entry: number;
  peak: number;
  pending: { side: "buy" | "sell"; t: number } | null;
  coolUntil: number;
};

const views = new Map<string, View>();

function view(asset: string): View {
  let v = views.get(asset);
  if (!v) {
    v = { emaFast: null, emaSlow: null, closes: [], held: false, entry: 0, peak: 0, pending: null, coolUntil: 0 };
    views.set(asset, v);
  }
  return v;
}

function decide(line: string): object {
  let c: any;
  try {
    c = JSON.parse(line);
  } catch {
    return { action: "hold" };
  }
  if (!c || typeof c !== "object") return { action: "hold" };
  const { asset, t, close } = c;
  if (typeof asset !== "string" || typeof t !== "number") return { action: "hold" };
  if (typeof close !== "string" || !/^\d+$/.test(close) || close.length > 20) return { action: "hold" };
  const price = Number(BigInt(close)) / 1e12;
  if (!(price > 0)) return { action: "hold" };

  const v = view(asset);
  if (v.pending && t === v.pending.t + STEP_MS) {
    v.held = v.pending.side === "buy";
  }
  v.pending = null;

  const kf = 2 / (FAST + 1);
  const ks = 2 / (SLOW + 1);
  v.emaFast = v.emaFast === null ? price : v.emaFast + kf * (price - v.emaFast);
  v.emaSlow = v.emaSlow === null ? price : v.emaSlow + ks * (price - v.emaSlow);
  v.closes.push(price);
  if (v.closes.length > MOM_LB + 1) v.closes.shift();

  if (v.held) {
    if (price > v.peak) v.peak = price;
    if (v.pending?.side === "sell") return { action: "hold" };
    if (price <= v.entry * (1 - STOP) || price <= v.peak * (1 - TRAIL) || v.emaFast < v.emaSlow) {
      v.pending = { side: "sell", t };
      v.coolUntil = t + COOL_MS;
      return { action: "sell", pct: 100 };
    }
    return { action: "hold" };
  }

  const anyHeld = [...views.values()].some((x) => x.held || x.pending?.side === "buy");
  const mom = v.closes.length > MOM_LB ? price / v.closes[0] - 1 : 0;
  if (
    !anyHeld &&
    t > v.coolUntil &&
    v.closes.length > MOM_LB &&
    v.emaFast > v.emaSlow &&
    price > v.emaSlow &&
    mom > MOM_MIN
  ) {
    v.pending = { side: "buy", t };
    v.entry = price;
    v.peak = price;
    return { action: "buy", pct: 100 };
  }
  return { action: "hold" };
}

const rl = createInterface({ input: process.stdin, terminal: false });
rl.on("line", (line) => {
  process.stdout.write(JSON.stringify(decide(line)) + "\n");
});
