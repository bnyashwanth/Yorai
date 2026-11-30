import { Types } from "mongoose";
import { connectToDatabase } from "../mongodb";
import Instrument from "../../models/Instrument";
import { DEFAULT_INSTRUMENT_CATALOG } from "./catalog";
import type {
  InstrumentStatus,
  InstrumentType,
  MarketDataInstrument,
  MarketDataInstrumentStore,
} from "./types";

type InstrumentDocument = {
  _id: Types.ObjectId;
  symbol: string;
  name: string;
  exchange: "NSE" | "BSE";
  type: InstrumentType;
  currency: string;
  basePrice: number;
  tickSize: number;
  lotSize: number;
  status: InstrumentStatus;
};

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

function toMarketInstrument(document: InstrumentDocument): MarketDataInstrument {
  return {
    id: document._id.toString(),
    symbol: document.symbol,
    name: document.name,
    exchange: document.exchange,
    type: document.type,
    currency: document.currency,
    basePrice: document.basePrice,
    tickSize: document.tickSize,
    lotSize: document.lotSize,
    status: document.status,
  };
}

class MongoMarketDataInstrumentStore implements MarketDataInstrumentStore {
  private catalogPromise: Promise<void> | null = null;

  async ensureDefaultCatalog(): Promise<void> {
    if (!this.catalogPromise) {
      this.catalogPromise = this.populateMissingCatalogEntries().catch((error: unknown) => {
        this.catalogPromise = null;
        throw error;
      });
    }

    return this.catalogPromise;
  }

  private async populateMissingCatalogEntries(): Promise<void> {
    await connectToDatabase();
    await Instrument.createIndexes();

    await Promise.all(
      DEFAULT_INSTRUMENT_CATALOG.map(async (entry) => {
        try {
          await Instrument.updateOne(
            { symbol: entry.symbol },
            { $setOnInsert: entry },
            { upsert: true, timestamps: false, setDefaultsOnInsert: true }
          );
        } catch (error) {
          if (!isDuplicateKeyError(error)) {
            throw error;
          }

          const existingInstrument = await Instrument.exists({ symbol: entry.symbol });

          if (!existingInstrument) {
            throw error;
          }
        }
      })
    );
  }

  async findBySymbolOrId(symbolOrId: string): Promise<MarketDataInstrument | null> {
    const normalized = symbolOrId.trim().toUpperCase();
    const document = /^[a-f\d]{24}$/i.test(normalized)
      ? await Instrument.findById(normalized).lean<InstrumentDocument>()
      : await Instrument.findOne({ symbol: normalized }).lean<InstrumentDocument>();

    return document ? toMarketInstrument(document) : null;
  }

  async findBySymbols(symbols: string[]): Promise<MarketDataInstrument[]> {
    const documents = await Instrument.find({ symbol: { $in: symbols } })
      .lean<InstrumentDocument[]>();

    return documents.map(toMarketInstrument);
  }

  async search(query: string | undefined, limit: number): Promise<MarketDataInstrument[]> {
    const filter = query?.trim()
      ? {
          $or: [
            { symbol: { $regex: escapeRegExp(query.trim()), $options: "i" } },
            { name: { $regex: escapeRegExp(query.trim()), $options: "i" } },
          ],
        }
      : {};
    const documents = await Instrument.find(filter)
      .sort({ symbol: 1 })
      .limit(limit)
      .lean<InstrumentDocument[]>();

    return documents.map(toMarketInstrument);
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const mongoMarketDataInstrumentStore = new MongoMarketDataInstrumentStore();
