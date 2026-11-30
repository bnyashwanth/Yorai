export class MarketQueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MarketQueryError";
  }
}

const SYMBOL_PATTERN = /^[A-Z0-9][A-Z0-9&._ -]{0,19}$/;
const ALLOWED_INTERVALS = ["1m", "5m", "15m", "1h", "1d"] as const;

export type OhlcInterval = (typeof ALLOWED_INTERVALS)[number];

export function getSingleQueryParameter(
  searchParams: URLSearchParams,
  name: string
): string | null {
  const values = searchParams.getAll(name);

  if (values.length > 1) {
    throw new MarketQueryError(`Provide the ${name} parameter only once.`);
  }

  return values[0] ?? null;
}

export function normalizeMarketSymbol(value: string): string {
  const symbol = value.trim().replace(/\s+/g, " ").toUpperCase();

  if (!SYMBOL_PATTERN.test(symbol)) {
    throw new MarketQueryError("Provide a valid market symbol.");
  }

  return symbol;
}

export function parseSymbolsParameter(
  value: string | null,
  maxSymbols = 20
): string[] {
  if (!value?.trim()) {
    throw new MarketQueryError("The symbols parameter is required.");
  }

  const values = value.split(",");

  if (values.length > maxSymbols) {
    throw new MarketQueryError(`Request no more than ${maxSymbols} symbols.`);
  }

  const symbols = values.map((symbol) => normalizeMarketSymbol(symbol));
  return [...new Set(symbols)];
}

export function parseLimitParameter(
  value: string | null,
  defaultLimit: number,
  maxLimit: number
): number {
  if (value === null) {
    return defaultLimit;
  }

  if (!/^\d+$/.test(value)) {
    throw new MarketQueryError("The limit parameter must be a whole number.");
  }

  const limit = Number(value);

  if (limit < 1 || limit > maxLimit) {
    throw new MarketQueryError(`The limit parameter must be between 1 and ${maxLimit}.`);
  }

  return limit;
}

export function parseIntervalParameter(value: string | null): OhlcInterval {
  if (!ALLOWED_INTERVALS.some((interval) => interval === value)) {
    throw new MarketQueryError("Use one of these intervals: 1m, 5m, 15m, 1h, or 1d.");
  }

  return value as OhlcInterval;
}
