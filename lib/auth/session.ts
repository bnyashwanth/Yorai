import "server-only";

import { cookies } from "next/headers";
import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Account from "@/models/Account";
import Fund from "@/models/Fund";
import LedgerEntry from "@/models/LedgerEntry";
import User from "@/models/User";
import { buildLedgerEntry } from "@/lib/trading/accounting";
import { runInTransaction } from "@/lib/trading/transaction";
import {
  verifySessionToken,
  type SessionClaims,
} from "@/lib/auth/session-token";

export {
  assertJwtSecretConfigured,
  MissingJwtSecretError,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
  type SessionClaims,
} from "@/lib/auth/session-token";

export const STARTING_PAPER_CASH = 150_000;

export class AuthenticationError extends Error {
  constructor() {
    super("Authentication is required.");
    this.name = "AuthenticationError";
  }
}

export class AuthenticationServiceError extends Error {
  constructor() {
    super("Unable to verify the account right now.");
    this.name = "AuthenticationServiceError";
  }
}

export type AuthenticatedUser = {
  _id: Types.ObjectId;
  name: string;
  email: string;
};

export type AuthenticatedAccountRecord = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  name: string;
  type: "SIMULATED" | "BROKER";
  baseCurrency: string;
  status: "ACTIVE" | "SUSPENDED" | "CLOSED";
};

export type AuthenticatedAccount = {
  session: SessionClaims;
  user: AuthenticatedUser;
  account: AuthenticatedAccountRecord;
  userId: Types.ObjectId;
  accountId: Types.ObjectId;
};

export async function getCurrentSession(): Promise<SessionClaims | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("yorai_session")?.value;

  return getSessionFromCookieValue(token);
}

export function getSessionFromCookieValue(token?: string): SessionClaims | null {
  return token ? verifySessionToken(token) : null;
}

async function ensureFundForAccount(
  userId: Types.ObjectId,
  accountId: Types.ObjectId
) {
  const existingFund = await Fund.findOne({ accountId });

  if (existingFund) {
    return existingFund;
  }

  // Preserve a legacy per-user Fund and attach it to the user's primary Account.
  const legacyFund = await Fund.findOne({
    userId,
    accountId: { $exists: false },
  });

  if (legacyFund) {
    legacyFund.accountId = accountId;
    await legacyFund.save();
    return legacyFund;
  }

  const fundId = new Types.ObjectId();
  try {
    return await runInTransaction(async (session) => {
      const [fund] = await Fund.create(
        [
          {
            _id: fundId,
            userId,
            accountId,
            availableMargin: STARTING_PAPER_CASH,
            usedMargin: 0,
            availableCash: STARTING_PAPER_CASH,
            openingBalance: STARTING_PAPER_CASH,
            payin: 0,
          },
        ],
        session ? { session } : {}
      );

      const openingEntry = buildLedgerEntry({
        accountId,
        type: "DEPOSIT",
        amount: STARTING_PAPER_CASH,
        currency: "INR",
        referenceType: "FUND",
        referenceId: fund._id,
        description: "Initial simulated account cash",
      });
      await LedgerEntry.create([openingEntry], session ? { session } : {});
      return fund;
    });
  } catch (error) {
    // The transaction helper may use a standalone development database without
    // transactions; clean up a partial Fund if its opening entry could not be
    // appended.
    await Fund.deleteOne({ _id: fundId, userId, accountId });
    throw error;
  }
}

export async function ensureActiveAccountForUser(userId: Types.ObjectId) {
  await connectToDatabase();

  const activeAccount = await Account.findOne({
    userId,
    status: "ACTIVE",
  }).sort({ createdAt: 1 });

  if (activeAccount) {
    await ensureFundForAccount(userId, activeAccount._id);
    return activeAccount;
  }

  const existingAccount = await Account.exists({ userId });

  if (existingAccount) {
    throw new AuthenticationError();
  }

  const account = await Account.create({ userId });

  try {
    await ensureFundForAccount(userId, account._id);
    return account;
  } catch (error) {
    await Account.deleteOne({ _id: account._id, userId });
    throw error;
  }
}

export async function resolveAuthenticatedAccount(
  session: SessionClaims | null
): Promise<AuthenticatedAccount> {
  if (!session) {
    throw new AuthenticationError();
  }

  try {
    await connectToDatabase();

    const user = await User.findById(session.userId)
      .select("_id name email")
      .lean<AuthenticatedUser>();

    if (!user) {
      throw new AuthenticationError();
    }

    const account = await Account.findOne({
      userId: user._id,
      status: "ACTIVE",
    })
      .sort({ createdAt: 1 })
      .lean<AuthenticatedAccountRecord>();

    if (!account) {
      throw new AuthenticationError();
    }

    return {
      session,
      user,
      account,
      userId: user._id,
      accountId: account._id,
    };
  } catch (error) {
    if (error instanceof AuthenticationError) {
      throw error;
    }

    console.error("Authenticated account lookup failed.");
    throw new AuthenticationServiceError();
  }
}

export async function requireAuthenticatedAccount(): Promise<AuthenticatedAccount> {
  return resolveAuthenticatedAccount(await getCurrentSession());
}
