import catalogData from "./catalog-data.json";

export type InstrumentCatalogEntry = {
  symbol: string;
  name: string;
  exchange: "NSE" | "BSE";
  type: "EQUITY" | "INDEX";
  currency: string;
  basePrice: number;
  tickSize: number;
  lotSize: number;
  status: "ACTIVE" | "HALTED";
};

export const DEFAULT_INSTRUMENT_CATALOG =
  catalogData as InstrumentCatalogEntry[];

export const INDEX_SYMBOLS = ["NIFTY 50", "SENSEX"] as const;
