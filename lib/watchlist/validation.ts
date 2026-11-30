export const MAX_WATCHLIST_SYMBOLS = 250;

const SYMBOL_PATTERN = /^[A-Z0-9][A-Z0-9&._ -]{0,19}$/;

export class WatchlistValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WatchlistValidationError";
  }
}

export function normalizeWatchlistSymbol(value: unknown): string {
  if (typeof value !== "string") {
    throw new WatchlistValidationError("Provide a valid instrument symbol.");
  }

  const symbol = value.trim().replace(/\s+/g, " ").toUpperCase();
  if (!SYMBOL_PATTERN.test(symbol)) {
    throw new WatchlistValidationError("Provide a valid instrument symbol.");
  }

  return symbol;
}

export function normalizeWatchlistSymbols(
  values: readonly unknown[],
  maximum = MAX_WATCHLIST_SYMBOLS
): string[] {
  if (!Array.isArray(values) || !Number.isInteger(maximum) || maximum < 1) {
    throw new WatchlistValidationError("Watchlist input is invalid.");
  }

  const symbols = new Set<string>();
  for (const value of values) {
    const symbol = normalizeWatchlistSymbol(value);
    symbols.add(symbol);
    if (symbols.size > maximum) {
      throw new WatchlistValidationError(`A watchlist can contain at most ${maximum} instruments.`);
    }
  }

  return [...symbols];
}
