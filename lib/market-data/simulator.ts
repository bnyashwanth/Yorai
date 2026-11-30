import { buildDeterministicCandle, calculatePriceForBucket, snapToTick } from "./simulation-math.ts";
import { normalizeMarketSymbol } from "./validation.ts";
import type {
  InstrumentSummary,
  MarketDataInstrument,
  MarketDataInstrumentStore,
  MarketDataProvider,
  MarketDepth,
  MarketDepthLevel,
  OHLCCandle,
  OhlcInterval,
  Quote,
} from "./types.ts";

const QUOTE_TICK_MS = 1_000;
const DAY_MS = 24 * 60 * 60 * 1_000;
const INTERVAL_MS: Record<OhlcInterval, number> = {
  "1m": 60 * 1_000,
  "5m": 5 * 60 * 1_000,
  "15m": 15 * 60 * 1_000,
  "1h": 60 * 60 * 1_000,
  "1d": DAY_MS,
};

function assertDate(now: Date): number {
  const timestamp = now.getTime();

  if (!Number.isFinite(timestamp)) {
    throw new RangeError("A valid date is required for simulated market data.");
  }

  return timestamp;
}

function deterministicInteger(key: string, minimum: number, range: number): number {
  let hash = 0x811c9dc5;

  for (let index = 0; index < key.length; index += 1) {
    hash = Math.imul(hash ^ key.charCodeAt(index), 0x01000193) >>> 0;
  }

  return minimum + (hash % range);
}

function toSummary(instrument: MarketDataInstrument): InstrumentSummary {
  return {
    id: instrument.id,
    symbol: instrument.symbol,
    name: instrument.name,
    exchange: instrument.exchange,
    type: instrument.type,
    currency: instrument.currency,
    status: instrument.status,
  };
}

function quoteForInstrument(instrument: MarketDataInstrument, now: Date): Quote {
  const timestampMs = assertDate(now);
  const timeBucket = Math.floor(timestampMs / QUOTE_TICK_MS);
  const quoteTimeMs = timeBucket * QUOTE_TICK_MS;
  const price = calculatePriceForBucket(instrument, timeBucket);
  const previousClose = snapToTick(instrument.basePrice, instrument.tickSize);
  const dayStartMs = Math.floor(quoteTimeMs / DAY_MS) * DAY_MS;
  const dayElapsedMs = Math.max(QUOTE_TICK_MS, quoteTimeMs - dayStartMs + QUOTE_TICK_MS);
  const dailyCandle = buildDeterministicCandle(
    instrument,
    dayStartMs,
    dayElapsedMs
  );
  const change = snapToTick(price - previousClose, instrument.tickSize);

  return {
    instrumentId: instrument.id,
    symbol: instrument.symbol,
    name: instrument.name,
    exchange: instrument.exchange,
    type: instrument.type,
    currency: instrument.currency,
    lastPrice: price,
    price,
    previousClose,
    change,
    changePercent: Number(((change / previousClose) * 100).toFixed(2)),
    open: dailyCandle.open,
    high: Math.max(dailyCandle.high, price),
    low: Math.min(dailyCandle.low, price),
    volume: dailyCandle.volume,
    timestamp: new Date(quoteTimeMs).toISOString(),
  };
}

function depthLevel(price: number, seed: string, tickSize: number): MarketDepthLevel {
  return {
    price: Math.max(tickSize, snapToTick(price, tickSize)),
    quantity: deterministicInteger(`${seed}:quantity`, 10, 990),
    orderCount: deterministicInteger(`${seed}:orders`, 1, 25),
  };
}

export class DeterministicMarketDataSimulator implements MarketDataProvider {
  private readonly store: MarketDataInstrumentStore;

  constructor(store: MarketDataInstrumentStore) {
    this.store = store;
  }

  async getQuote(symbolOrId: string, now = new Date()): Promise<Quote | null> {
    await this.store.ensureDefaultCatalog();
    const instrument = await this.store.findBySymbolOrId(symbolOrId.trim());

    if (!instrument || instrument.status !== "ACTIVE") {
      return null;
    }

    return quoteForInstrument(instrument, now);
  }

  async getQuotes(symbols: string[], now = new Date()): Promise<Quote[]> {
    await this.store.ensureDefaultCatalog();
    const normalizedSymbols = [...new Set(symbols.map(normalizeMarketSymbol))];
    const instruments = await this.store.findBySymbols(normalizedSymbols);
    const bySymbol = new Map(instruments.map((instrument) => [instrument.symbol, instrument]));

    return normalizedSymbols.flatMap((symbol) => {
      const instrument = bySymbol.get(symbol);

      return instrument?.status === "ACTIVE" ? [quoteForInstrument(instrument, now)] : [];
    });
  }

  async getOHLC(
    symbol: string,
    interval: OhlcInterval,
    limit = 100,
    now = new Date()
  ): Promise<OHLCCandle[]> {
    const intervalMs = INTERVAL_MS[interval];

    if (!intervalMs || !Number.isInteger(limit) || limit < 1 || limit > 500) {
      throw new RangeError("Use a supported interval and a limit from 1 to 500.");
    }

    const instrument = await this.getActiveInstrument(symbol);

    if (!instrument) {
      return [];
    }

    const timestampMs = assertDate(now);
    const latestBucketStart = Math.floor(timestampMs / intervalMs) * intervalMs;
    const firstBucketStart = latestBucketStart - (limit - 1) * intervalMs;
    const candles: OHLCCandle[] = [];

    for (let index = 0; index < limit; index += 1) {
      const bucketStart = firstBucketStart + index * intervalMs;
      candles.push(buildDeterministicCandle(instrument, bucketStart, intervalMs));
    }

    return candles;
  }

  async getMarketDepth(symbol: string, now = new Date()): Promise<MarketDepth | null> {
    const instrument = await this.getActiveInstrument(symbol);

    if (!instrument) {
      return null;
    }

    const quote = quoteForInstrument(instrument, now);
    const bids = Array.from({ length: 5 }, (_, index) => {
      const level = index + 1;
      return depthLevel(
        quote.price - level * instrument.tickSize,
        `${instrument.symbol}:${quote.timestamp}:bid:${level}`,
        instrument.tickSize
      );
    });
    const asks = Array.from({ length: 5 }, (_, index) => {
      const level = index + 1;
      return depthLevel(
        quote.price + level * instrument.tickSize,
        `${instrument.symbol}:${quote.timestamp}:ask:${level}`,
        instrument.tickSize
      );
    });

    return {
      instrumentId: instrument.id,
      symbol: instrument.symbol,
      timestamp: quote.timestamp,
      bids,
      asks,
    };
  }

  async searchInstruments(query?: string, limit = 20): Promise<InstrumentSummary[]> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      throw new RangeError("Instrument search limit must be from 1 to 100.");
    }

    if (query && query.length > 100) {
      throw new RangeError("Instrument search query must be 100 characters or fewer.");
    }

    await this.store.ensureDefaultCatalog();
    const instruments = await this.store.search(query?.trim() || undefined, limit);
    return instruments.map(toSummary);
  }

  private async getActiveInstrument(symbol: string): Promise<MarketDataInstrument | null> {
    await this.store.ensureDefaultCatalog();
    const instrument = await this.store.findBySymbolOrId(normalizeMarketSymbol(symbol));

    return instrument?.status === "ACTIVE" ? instrument : null;
  }
}
