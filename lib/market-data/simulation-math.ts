export type SimulationInstrument = {
  symbol: string;
  basePrice: number;
  tickSize: number;
};

export type DeterministicCandle = {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

const UINT32_RANGE = 0x1_0000_0000;

function hash32(value: string): number {
  let hash = 0x811c9dc5;

  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(hash ^ value.charCodeAt(index), 0x01000193) >>> 0;
  }

  return hash;
}

function unitInterval(seed: number, salt: string): number {
  return hash32(`${seed}:${salt}`) / UINT32_RANGE;
}

function decimalPlaces(value: number): number {
  const text = value.toString().toLowerCase();
  const [coefficient, exponentText] = text.split("e");
  const fractionDigits = coefficient.split(".")[1]?.length ?? 0;
  const exponent = Number(exponentText ?? 0);

  return Math.max(0, fractionDigits - exponent);
}

export function snapToTick(value: number, tickSize: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(tickSize) || tickSize <= 0) {
    throw new RangeError("A finite price and positive tick size are required.");
  }

  const snapped = Math.round(value / tickSize) * tickSize;
  return Number(snapped.toFixed(Math.min(12, decimalPlaces(tickSize) + 2)));
}

export function calculatePriceForBucket(
  instrument: SimulationInstrument,
  timeBucket: number
): number {
  const { symbol, basePrice, tickSize } = instrument;

  if (
    !symbol ||
    !Number.isFinite(basePrice) ||
    basePrice <= 0 ||
    !Number.isFinite(tickSize) ||
    tickSize <= 0 ||
    !Number.isFinite(timeBucket)
  ) {
    throw new RangeError("Valid instrument data and time bucket are required.");
  }

  const seed = hash32(`${symbol}:${basePrice}`);
  const phase = (seed / UINT32_RANGE) * Math.PI * 2;
  const slowWave = Math.sin((timeBucket / 86_400) * Math.PI * 2 + phase) * 0.016;
  const mediumWave =
    Math.sin((timeBucket / 3_600) * Math.PI * 2 + phase * 1.37) * 0.004;
  const fastWave =
    Math.sin((timeBucket / 120) * Math.PI * 2 + phase * 0.73) * 0.0015;
  const boundedMultiplier = Math.min(
    1.3,
    Math.max(0.7, 1 + slowWave + mediumWave + fastWave)
  );

  return Math.max(tickSize, snapToTick(basePrice * boundedMultiplier, tickSize));
}

export function buildDeterministicCandle(
  instrument: SimulationInstrument,
  bucketStartMs: number,
  intervalMs: number
): DeterministicCandle {
  if (
    !Number.isFinite(bucketStartMs) ||
    !Number.isFinite(intervalMs) ||
    intervalMs < 1_000
  ) {
    throw new RangeError("A valid candle time bucket and interval are required.");
  }

  const seed = hash32(`${instrument.symbol}:${instrument.basePrice}:${bucketStartMs}`);
  const lastBucket = Math.floor((bucketStartMs + intervalMs - 1) / 1_000);
  const open = calculatePriceForBucket(
    instrument,
    Math.floor(bucketStartMs / 1_000)
  );
  const close = calculatePriceForBucket(instrument, lastBucket);
  const samples = new Set<number>([open, close]);
  const sampleCount = 8;

  for (let index = 1; index < sampleCount; index += 1) {
    const sampleTime = bucketStartMs + Math.floor((intervalMs * index) / sampleCount);
    samples.add(calculatePriceForBucket(instrument, Math.floor(sampleTime / 1_000)));
  }

  const prices = [...samples];
  const wickSize = instrument.basePrice * (0.0005 + unitInterval(seed, "wick") * 0.002);
  const high = snapToTick(Math.max(...prices) + wickSize, instrument.tickSize);
  const low = Math.max(
    instrument.tickSize,
    snapToTick(Math.min(...prices) - wickSize, instrument.tickSize)
  );

  return {
    timestamp: new Date(bucketStartMs).toISOString(),
    open,
    high: Math.max(high, open, close),
    low: Math.min(low, open, close),
    close,
    volume: Math.floor(1_000 + unitInterval(seed, "volume") * 24_000),
  };
}
