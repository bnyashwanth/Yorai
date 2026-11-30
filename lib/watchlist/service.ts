import "server-only";

import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { DEFAULT_INSTRUMENT_CATALOG } from "@/lib/market-data/catalog";
import { marketDataProvider } from "@/lib/market-data";
import Instrument from "@/models/Instrument";
import Watchlist from "@/models/Watchlist";
import {
  MAX_WATCHLIST_SYMBOLS,
  normalizeWatchlistSymbol,
  WatchlistValidationError,
} from "./validation";

type WatchlistInstrumentRecord = {
  _id: Types.ObjectId;
  symbol: string;
  name: string;
  exchange: "NSE" | "BSE";
  type: "EQUITY" | "INDEX";
  status: "ACTIVE" | "HALTED";
};

export type WatchlistInstrument = {
  instrumentId: string;
  symbol: string;
  name: string;
  exchange: "NSE" | "BSE";
};

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

async function ensureWatchlist(accountId: Types.ObjectId) {
  await connectToDatabase();
  const existing = await Watchlist.findOne({ accountId });
  if (existing) return existing;

  const defaults = DEFAULT_INSTRUMENT_CATALOG
    .filter((instrument) => instrument.type === "EQUITY" && instrument.exchange === "NSE")
    .slice(0, 10)
    .map((instrument) => instrument.symbol);
  const instruments = await marketDataProvider.searchInstruments(undefined, 100);
  const idsBySymbol = new Map(instruments.map((instrument) => [instrument.symbol, instrument.id]));
  const instrumentIds = defaults
    .map((symbol) => idsBySymbol.get(symbol))
    .filter((id): id is string => Boolean(id))
    .map((id) => new Types.ObjectId(id));

  try {
    return await Watchlist.create({ accountId, instrumentIds });
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
    const raced = await Watchlist.findOne({ accountId });
    if (raced) return raced;
    throw error;
  }
}

async function instrumentsForWatchlist(accountId: Types.ObjectId): Promise<WatchlistInstrument[]> {
  const watchlist = await ensureWatchlist(accountId);
  const ids = watchlist.instrumentIds as Types.ObjectId[];
  if (ids.length === 0) return [];

  const rows = await Instrument.find({
    _id: { $in: ids },
    type: "EQUITY",
    status: "ACTIVE",
  }).lean<WatchlistInstrumentRecord[]>();
  const rowsById = new Map(rows.map((row) => [row._id.toString(), row]));

  return ids.flatMap((id) => {
    const instrument = rowsById.get(id.toString());
    return instrument
      ? [{
          instrumentId: instrument._id.toString(),
          symbol: instrument.symbol,
          name: instrument.name,
          exchange: instrument.exchange,
        }]
      : [];
  });
}

export async function getAccountWatchlist(accountId: Types.ObjectId) {
  return instrumentsForWatchlist(accountId);
}

export async function addAccountWatchlistInstrument(accountId: Types.ObjectId, rawSymbol: unknown) {
  const symbol = normalizeWatchlistSymbol(rawSymbol);
  await ensureWatchlist(accountId);
  const instrument = (await marketDataProvider.searchInstruments(symbol, 100)).find(
    (candidate) => candidate.symbol === symbol && candidate.type === "EQUITY" && candidate.status === "ACTIVE"
  );

  if (!instrument) {
    throw new WatchlistValidationError("Choose an active equity instrument.");
  }

  const instrumentId = new Types.ObjectId(instrument.id);
  const current = await Watchlist.findOne({ accountId }).select("instrumentIds").lean<{
    instrumentIds: Types.ObjectId[];
  } | null>();
  if (current?.instrumentIds.some((id) => id.equals(instrumentId))) {
    return instrumentsForWatchlist(accountId);
  }
  if ((current?.instrumentIds.length ?? 0) >= MAX_WATCHLIST_SYMBOLS) {
    throw new WatchlistValidationError(`A watchlist can contain at most ${MAX_WATCHLIST_SYMBOLS} instruments.`);
  }

  await Watchlist.updateOne({ accountId }, { $addToSet: { instrumentIds: instrumentId } });
  return instrumentsForWatchlist(accountId);
}

export async function removeAccountWatchlistInstrument(accountId: Types.ObjectId, rawSymbol: unknown) {
  const symbol = normalizeWatchlistSymbol(rawSymbol);
  await ensureWatchlist(accountId);
  const instrument = await Instrument.findOne({ symbol, type: "EQUITY" }).select("_id").lean<{
    _id: Types.ObjectId;
  } | null>();
  if (!instrument) throw new WatchlistValidationError("This instrument is not in the catalog.");

  await Watchlist.updateOne({ accountId }, { $pull: { instrumentIds: instrument._id } });
  return instrumentsForWatchlist(accountId);
}
