export type InstrumentExchange = "NSE" | "BSE";
export type InstrumentType = "EQUITY" | "INDEX";
export type InstrumentStatus = "ACTIVE" | "HALTED";
export type OhlcInterval = "1m" | "5m" | "15m" | "1h" | "1d";

export type MarketDataInstrument = {
  id: string;
  symbol: string;
  name: string;
  exchange: InstrumentExchange;
  type: InstrumentType;
  currency: string;
  basePrice: number;
  tickSize: number;
  lotSize: number;
  status: InstrumentStatus;
};

export type InstrumentSummary = Pick<
  MarketDataInstrument,
  "id" | "symbol" | "name" | "exchange" | "type" | "currency" | "status"
>;

export type Quote = {
  instrumentId: string;
  symbol: string;
  name: string;
  exchange: InstrumentExchange;
  type: InstrumentType;
  currency: string;
  lastPrice: number;
  /** Kept as an alias for existing Market Data consumers. */
  price: number;
  previousClose: number;
  change: number;
  changePercent: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  timestamp: string;
};

export type OHLCCandle = {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type MarketDepthLevel = {
  price: number;
  quantity: number;
  orderCount: number;
};

export type MarketDepth = {
  instrumentId: string;
  symbol: string;
  timestamp: string;
  bids: MarketDepthLevel[];
  asks: MarketDepthLevel[];
};

export interface MarketDataProvider {
  getQuote(symbolOrId: string, now?: Date): Promise<Quote | null>;
  getQuotes(symbols: string[], now?: Date): Promise<Quote[]>;
  getOHLC(
    symbol: string,
    interval: OhlcInterval,
    limit?: number,
    now?: Date
  ): Promise<OHLCCandle[]>;
  getMarketDepth(symbol: string, now?: Date): Promise<MarketDepth | null>;
  searchInstruments(query?: string, limit?: number): Promise<InstrumentSummary[]>;
}

export interface MarketDataInstrumentStore {
  ensureDefaultCatalog(): Promise<void>;
  findBySymbolOrId(symbolOrId: string): Promise<MarketDataInstrument | null>;
  findBySymbols(symbols: string[]): Promise<MarketDataInstrument[]>;
  search(query: string | undefined, limit: number): Promise<MarketDataInstrument[]>;
}
