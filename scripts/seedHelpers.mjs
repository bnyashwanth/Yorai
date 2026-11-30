import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { createRequire } from "node:module";

dotenv.config({ path: ".env.local" });

const require = createRequire(import.meta.url);
const defaultInstrumentCatalog = require("../lib/market-data/catalog-data.json");

export const STARTING_PAPER_CASH = 150_000;

export async function connectSeedDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error("MONGODB_URI is required in .env.local to run seed scripts.");
  }

  await mongoose.connect(uri, { bufferCommands: false });

  if (!mongoose.connection.db) {
    throw new Error("Could not open the configured MongoDB database.");
  }

  return mongoose.connection.db;
}

export async function ensureInstrumentCatalog(db) {
  const instruments = db.collection("instruments");
  await instruments.createIndex({ symbol: 1 }, { unique: true });

  await Promise.all(
    defaultInstrumentCatalog.map(async (instrument) => {
      const now = new Date();

      try {
        await instruments.updateOne(
          { symbol: instrument.symbol },
          {
            $setOnInsert: {
              ...instrument,
              createdAt: now,
              updatedAt: now,
            },
          },
          { upsert: true }
        );
      } catch (error) {
        if (error?.code !== 11000) {
          throw error;
        }

        const existingInstrument = await instruments.findOne({ symbol: instrument.symbol });

        if (!existingInstrument) {
          throw error;
        }
      }
    })
  );
}

export async function ensureDevelopmentAccount(db, email = process.env.SEED_USER_EMAIL) {
  if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Set SEED_USER_EMAIL or provide a valid email address.");
  }

  await ensureInstrumentCatalog(db);

  const normalizedEmail = email.trim().toLowerCase();
  const users = db.collection("users");
  const accounts = db.collection("accounts");
  let user = await users.findOne({ email: normalizedEmail });
  let createdUser = false;

  if (!user) {
    const password = process.env.SEED_USER_PASSWORD;

    if (!password || password.length < 8) {
      throw new Error(
        "Set SEED_USER_PASSWORD to at least 8 characters to create the development user."
      );
    }

    const now = new Date();
    const result = await users.insertOne({
      name: process.env.SEED_USER_NAME?.trim() || "Yorai Development User",
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      createdAt: now,
      updatedAt: now,
    });
    user = await users.findOne({ _id: result.insertedId });
    createdUser = true;
  }

  if (!user) {
    throw new Error("Could not load the development user after creation.");
  }

  let account = await accounts.findOne({ userId: user._id, status: "ACTIVE" });

  if (!account) {
    const existingAccount = await accounts.findOne({ userId: user._id });

    if (existingAccount) {
      throw new Error("The development user has no active account.");
    }

    const now = new Date();
    const result = await accounts.insertOne({
      userId: user._id,
      name: "Primary Paper Account",
      type: "SIMULATED",
      baseCurrency: "INR",
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    });
    account = await accounts.findOne({ _id: result.insertedId });
  }

  if (!account) {
    if (createdUser) {
      await users.deleteOne({ _id: user._id });
    }
    throw new Error("Could not load the development account after creation.");
  }

  const funds = db.collection("funds");
  let fund = await funds.findOne({ accountId: account._id });

  if (!fund) {
    const legacyFund = await funds.findOne({
      userId: user._id,
      accountId: { $exists: false },
    });

    if (legacyFund) {
      await funds.updateOne(
        { _id: legacyFund._id },
        { $set: { accountId: account._id, updatedAt: new Date() } }
      );
    } else {
      const now = new Date();
      const result = await funds.insertOne({
        userId: user._id,
        accountId: account._id,
        availableMargin: STARTING_PAPER_CASH,
        usedMargin: 0,
        availableCash: STARTING_PAPER_CASH,
        openingBalance: STARTING_PAPER_CASH,
        payin: 0,
        createdAt: now,
        updatedAt: now,
      });
      try {
        await db.collection("ledgerentries").insertOne({
          accountId: account._id,
          type: "DEPOSIT",
          amount: STARTING_PAPER_CASH,
          currency: "INR",
          referenceType: "FUND",
          referenceId: result.insertedId,
          description: "Initial simulated account cash",
          createdAt: now,
        });
      } catch (error) {
        await funds.deleteOne({ _id: result.insertedId, accountId: account._id });
        throw error;
      }
    }
  }

  return { user, account };
}

export async function prepareSeedCollection(collection, accountId, reset, label) {
  const existingCount = await collection.countDocuments({ accountId });

  if (reset) {
    await collection.deleteMany({ accountId });
    return;
  }

  if (existingCount > 0) {
    throw new Error(
      `${existingCount} ${label} already exist for this account; pass --reset to replace them.`
    );
  }
}

export async function disconnectSeedDatabase() {
  await mongoose.disconnect();
}
