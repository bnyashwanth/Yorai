import assert from "node:assert/strict";
import test from "node:test";

import {
  buildDeterministicCandle,
  calculatePriceForBucket,
} from "../lib/market-data/simulation-math.ts";
import { DeterministicMarketDataSimulator } from "../lib/market-data/simulator.ts";
import {
  getSingleQueryParameter,
  MarketQueryError,
  parseIntervalParameter,
  parseLimitParameter,
  parseSymbolsParameter,
} from "../lib/market-data/validation.ts";

const instrument = {
  symbol: "TCS",
  basePrice: 3_800,
  tickSize: 0.05,
};

const marketInstrument = {
  id: "507f1f77bcf86cd799439011",
  symbol: "TCS",
  name: "Tata Consultancy Services Limited",
  exchange: "NSE",
  type: "EQUITY",
  currency: "INR",
  basePrice: 3_800,
  tickSize: 0.05,
  lotSize: 1,
  status: "ACTIVE",
};

function inMemoryInstrumentStore(entry = marketInstrument) {
  return {
    async ensureDefaultCatalog() {},
    async findBySymbolOrId(symbolOrId) {
      return symbolOrId.toUpperCase() === entry.symbol || symbolOrId === entry.id
        ? entry
        : null;
    },
    async findBySymbols(symbols) {
      return symbols.includes(entry.symbol) ? [entry] : [];
    },
    async search() {
      return [entry];
    },
  };
}

test("simulated price is stable per bucket, bounded, and tick-aligned", () => {
  const bucket = 1_796_000_000;
  const first = calculatePriceForBucket(instrument, bucket);
  const second = calculatePriceForBucket(instrument, bucket);

  assert.equal(first, second);
  assert.ok(first >= instrument.basePrice * 0.7);
  assert.ok(first <= instrument.basePrice * 1.3);
  assert.ok(Math.abs(first / instrument.tickSize - Math.round(first / instrument.tickSize)) < 1e-8);
});

test("OHLC candle is deterministic and encloses its open and close", () => {
  const bucketStart = 1_796_000_000_000;
  const first = buildDeterministicCandle(instrument, bucketStart, 60_000);
  const second = buildDeterministicCandle(instrument, bucketStart, 60_000);

  assert.deepEqual(first, second);
  assert.ok(first.high >= first.open);
  assert.ok(first.high >= first.close);
  assert.ok(first.low <= first.open);
  assert.ok(first.low <= first.close);
  assert.ok(first.low > 0);
});

test("provider outputs repeat within a quote tick and at an explicit time", async () => {
  const provider = new DeterministicMarketDataSimulator(inMemoryInstrumentStore());
  const firstTime = new Date("2026-12-01T10:15:30.100Z");
  const sameTick = new Date("2026-12-01T10:15:30.900Z");

  assert.deepEqual(
    await provider.getQuote("TCS", firstTime),
    await provider.getQuote("tcs", sameTick)
  );
  assert.deepEqual(
    await provider.getOHLC("TCS", "15m", 5, firstTime),
    await provider.getOHLC("TCS", "15m", 5, firstTime)
  );

  const depth = await provider.getMarketDepth("TCS", firstTime);
  assert.equal(depth?.bids.length, 5);
  assert.equal(depth?.asks.length, 5);
  assert.deepEqual(depth, await provider.getMarketDepth("TCS", firstTime));
});

test("provider does not quote halted instruments", async () => {
  const haltedInstrument = { ...marketInstrument, status: "HALTED" };
  const provider = new DeterministicMarketDataSimulator(
    inMemoryInstrumentStore(haltedInstrument)
  );

  assert.equal(await provider.getQuote("TCS", new Date("2026-12-01T10:15:30Z")), null);
});

test("symbol query is normalized and de-duplicated", () => {
  assert.deepEqual(parseSymbolsParameter(" nifty 50, M&M, tcs, TCS "), [
    "NIFTY 50",
    "M&M",
    "TCS",
  ]);
});

test("symbol query rejects missing, malformed, and oversized lists", () => {
  assert.throws(() => parseSymbolsParameter(null), MarketQueryError);
  assert.throws(() => parseSymbolsParameter("TCS,***"), MarketQueryError);
  assert.throws(
    () => parseSymbolsParameter(Array.from({ length: 21 }, (_, i) => `S${i}`).join(","), 20),
    MarketQueryError
  );
});

test("repeated query parameters are rejected as ambiguous", () => {
  assert.throws(
    () => getSingleQueryParameter(new URLSearchParams("symbol=TCS&symbol=INFY"), "symbol"),
    MarketQueryError
  );
});

test("limit and interval query parameters enforce their allowed ranges", () => {
  assert.equal(parseLimitParameter(null, 50, 500), 50);
  assert.equal(parseLimitParameter("150", 50, 500), 150);
  assert.throws(() => parseLimitParameter("0", 50, 500), MarketQueryError);
  assert.throws(() => parseLimitParameter("501", 50, 500), MarketQueryError);
  assert.equal(parseIntervalParameter("15m"), "15m");
  assert.throws(() => parseIntervalParameter("2m"), MarketQueryError);
});
