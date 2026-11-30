import "server-only";

import { Types, type ClientSession } from "mongoose";
import Account from "@/models/Account";
import Fund from "@/models/Fund";
import LedgerEntry from "@/models/LedgerEntry";
import { buildLedgerEntry } from "./accounting.ts";
import { roundMoney, roundedMoneyDeltaPipeline } from "./money.ts";
import { TradingValidationError, validateFundAmount } from "./validation.ts";
import { runInTransaction } from "./transaction.ts";
import { TradingServiceError } from "./errors.ts";

export type FundServiceResult = {
  success: true;
  amount: number;
  availableCash: number;
};

type TransactionOptions = { session?: ClientSession };

function transactionOptions(session?: ClientSession): TransactionOptions {
  return session ? { session } : {};
}

async function requireFund(accountId: Types.ObjectId, session?: ClientSession) {
  const account = await Account.findOne({ _id: accountId, status: "ACTIVE" })
    .select("_id")
    .session(session ?? null)
    .lean<{ _id: Types.ObjectId }>();
  if (!account) {
    throw new TradingServiceError("An active account is required to manage funds.", "ACCOUNT_UNAVAILABLE");
  }

  const fund = await Fund.findOne({ accountId }).session(session ?? null);
  if (!fund) {
    throw new TradingServiceError("Account funds are not initialized.", "FUND_UNAVAILABLE");
  }
  return fund;
}

async function appendFundLedgerEntry(
  accountId: Types.ObjectId,
  fundId: Types.ObjectId,
  type: "DEPOSIT" | "WITHDRAWAL",
  amount: number,
  session?: ClientSession
): Promise<void> {
  const entry = buildLedgerEntry({
    accountId,
    type,
    amount,
    currency: "INR",
    referenceType: "FUND",
    referenceId: fundId,
    description: type === "DEPOSIT" ? "Paper funds deposit" : "Paper funds withdrawal",
  });
  await LedgerEntry.create([entry], transactionOptions(session));
}

async function depositFundsInSession(
  accountId: Types.ObjectId,
  amount: number,
  session?: ClientSession
): Promise<FundServiceResult> {
  const fund = await requireFund(accountId, session);
  const updatedFund = await Fund.findOneAndUpdate(
    { _id: fund._id, accountId },
    roundedMoneyDeltaPipeline({ availableCash: amount, availableMargin: amount, payin: amount }),
    { ...transactionOptions(session), returnDocument: "after", updatePipeline: true }
  );
  if (!updatedFund) {
    throw new TradingServiceError("Funds could not be updated.", "FUND_UPDATE_FAILED");
  }

  await appendFundLedgerEntry(accountId, fund._id, "DEPOSIT", amount, session);
  return {
    success: true,
    amount,
    availableCash: roundMoney(updatedFund.availableCash),
  };
}

async function withdrawFundsInSession(
  accountId: Types.ObjectId,
  amount: number,
  session?: ClientSession
): Promise<FundServiceResult> {
  const fund = await requireFund(accountId, session);
  const updatedFund = await Fund.findOneAndUpdate(
    {
      _id: fund._id,
      accountId,
      availableCash: { $gte: amount },
      availableMargin: { $gte: amount },
    },
    roundedMoneyDeltaPipeline({ availableCash: -amount, availableMargin: -amount, payout: amount }),
    { ...transactionOptions(session), returnDocument: "after", updatePipeline: true }
  );
  if (!updatedFund) {
    throw new TradingServiceError("Insufficient available cash for this withdrawal.", "INSUFFICIENT_FUNDS");
  }

  await appendFundLedgerEntry(accountId, fund._id, "WITHDRAWAL", amount, session);
  return {
    success: true,
    amount,
    availableCash: roundMoney(updatedFund.availableCash),
  };
}

function normalizeAmount(rawAmount: unknown): number {
  try {
    return roundMoney(validateFundAmount(rawAmount));
  } catch (error) {
    if (error instanceof TradingValidationError) throw error;
    throw new TradingValidationError("Amount must be a finite positive value.");
  }
}

export async function depositFunds(
  accountId: Types.ObjectId,
  rawAmount: unknown
): Promise<FundServiceResult> {
  const amount = normalizeAmount(rawAmount);
  return runInTransaction((session) => depositFundsInSession(accountId, amount, session));
}

export async function withdrawFunds(
  accountId: Types.ObjectId,
  rawAmount: unknown
): Promise<FundServiceResult> {
  const amount = normalizeAmount(rawAmount);
  return runInTransaction((session) => withdrawFundsInSession(accountId, amount, session));
}
