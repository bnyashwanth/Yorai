import type {
  InstrumentSummary,
  MarketDataProvider,
  MarketDepth,
  OHLCCandle,
  Quote,
} from "../../lib/market-data/types.ts";

export class MockMarketDataProvider implements MarketDataProvider {
  private readonly quotes: Map<string, Quote>;

  constructor(quotes: Quote[]) {
    this.quotes = new Map(quotes.map((quote) => [quote.symbol.toUpperCase(), quote]));
  }

  setQuote(quote: Quote): void {
    this.quotes.set(quote.symbol.toUpperCase(), quote);
  }

  async getQuote(symbolOrId: string): Promise<Quote | null> {
    const normalized = symbolOrId.trim().toUpperCase();
    return (
      [...this.quotes.values()].find(
        (quote) =>
          quote.symbol.toUpperCase() === normalized ||
          quote.instrumentId === symbolOrId
      ) ?? null
    );
  }

  async getQuotes(symbols: string[]): Promise<Quote[]> {
    const quotes = await Promise.all(symbols.map((symbol) => this.getQuote(symbol)));
    return quotes.filter((quote): quote is Quote => quote !== null);
  }

  async getOHLC(): Promise<OHLCCandle[]> {
    return [];
  }

  async getMarketDepth(): Promise<MarketDepth | null> {
    return null;
  }

  async searchInstruments(query = "", limit = 50): Promise<InstrumentSummary[]> {
    const normalized = query.trim().toUpperCase();
    return [...this.quotes.values()]
      .filter((quote) => !normalized || quote.symbol.includes(normalized) || quote.name.toUpperCase().includes(normalized))
      .slice(0, limit)
      .map(({ instrumentId, symbol, name, exchange, type, currency }) => ({
        id: instrumentId,
        symbol,
        name,
        exchange,
        type,
        currency,
        status: "ACTIVE",
      }));
  }
}
