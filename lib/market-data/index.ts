import "server-only";

import { mongoMarketDataInstrumentStore } from "./repository";
import { DeterministicMarketDataSimulator } from "./simulator";

export { DEFAULT_INSTRUMENT_CATALOG, INDEX_SYMBOLS } from "./catalog";
export { DeterministicMarketDataSimulator } from "./simulator";
export type * from "./types";

export const marketDataProvider = new DeterministicMarketDataSimulator(
  mongoMarketDataInstrumentStore
);
