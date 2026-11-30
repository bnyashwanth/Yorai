import { roundMoney } from "./money.ts";

export const LEDGER_ENTRY_TYPES = [
  "DEPOSIT",
  "WITHDRAWAL",
  "ORDER_HOLD",
  "ORDER_RELEASE",
  "TRADE_DEBIT",
  "TRADE_CREDIT",
  "FEE",
  "REALIZED_PNL",
  "ADJUSTMENT",
] as const;

export type LedgerEntryType = (typeof LEDGER_ENTRY_TYPES)[number];

export const CASH_IMPACTING_LEDGER_TYPES = [
  "DEPOSIT",
  "WITHDRAWAL",
  "ORDER_HOLD",
  "ORDER_RELEASE",
  "TRADE_DEBIT",
  "TRADE_CREDIT",
  "FEE",
  "ADJUSTMENT",
] as const satisfies readonly LedgerEntryType[];

export type LedgerEntryDraft = {
  accountId?: unknown;
  type: LedgerEntryType;
  amount: number;
  currency?: string;
  referenceType?: "ORDER" | "EXECUTION" | "FUND";
  referenceId?: unknown;
  description?: string;
};

export type LedgerEntryRecord = LedgerEntryDraft & { amount: number };

export function calculateWeightedAverageCost(
  currentQuantity: number,
  currentAverageCost: number,
  addedQuantity: number,
  fillPrice: number
): number {
  if (
    !Number.isSafeInteger(currentQuantity) ||
    currentQuantity < 0 ||
    !Number.isSafeInteger(addedQuantity) ||
    addedQuantity <= 0 ||
    !Number.isFinite(currentAverageCost) ||
    currentAverageCost < 0 ||
    !Number.isFinite(fillPrice) ||
    fillPrice <= 0
  ) {
    throw new RangeError("Valid quantities and prices are required to calculate average cost.");
  }

  if (currentQuantity === 0) {
    return roundMoney(fillPrice);
  }

  const totalQuantity = currentQuantity + addedQuantity;
  const totalCost = currentQuantity * currentAverageCost + addedQuantity * fillPrice;
  return roundMoney(totalCost / totalQuantity);
}

export function calculateRealizedPnL(
  fillPrice: number,
  averageCost: number,
  quantity: number
): number {
  if (
    !Number.isFinite(fillPrice) ||
    fillPrice <= 0 ||
    !Number.isFinite(averageCost) ||
    averageCost < 0 ||
    !Number.isSafeInteger(quantity) ||
    quantity <= 0
  ) {
    throw new RangeError("Valid prices and quantity are required to calculate realized P&L.");
  }

  return roundMoney((fillPrice - averageCost) * quantity);
}

export function calculateReservedAmount(
  unitPrice: number,
  quantity: number,
  fees: number
): number {
  if (
    !Number.isFinite(unitPrice) ||
    unitPrice <= 0 ||
    !Number.isSafeInteger(quantity) ||
    quantity <= 0 ||
    !Number.isFinite(fees) ||
    fees < 0
  ) {
    throw new RangeError("A valid price, quantity, and fee amount are required.");
  }

  return roundMoney(unitPrice * quantity + fees);
}

function signedLedgerAmount(type: LedgerEntryType, amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new RangeError("Ledger amount must be finite.");
  }

  switch (type) {
    case "WITHDRAWAL":
    case "ORDER_HOLD":
    case "TRADE_DEBIT":
    case "FEE":
      return roundMoney(-Math.abs(amount));
    case "DEPOSIT":
    case "ORDER_RELEASE":
    case "TRADE_CREDIT":
      return roundMoney(Math.abs(amount));
    case "ADJUSTMENT":
    case "REALIZED_PNL":
      return roundMoney(amount);
  }
}

export function buildLedgerEntry(
  draft: LedgerEntryDraft
): LedgerEntryRecord {
  return { ...draft, amount: signedLedgerAmount(draft.type, draft.amount) };
}

export function reconcileAvailableCash(
  entries: readonly Pick<LedgerEntryRecord, "type" | "amount">[]
): number {
  const cashTypes = new Set<string>(CASH_IMPACTING_LEDGER_TYPES);
  return roundMoney(
    entries.reduce(
      (total, entry) => total + (cashTypes.has(entry.type) ? entry.amount : 0),
      0
    )
  );
}

export function reconcileUsedMargin(
  entries: readonly Pick<LedgerEntryRecord, "type" | "amount">[]
): number {
  return roundMoney(
    -entries.reduce(
      (total, entry) =>
        total +
        (entry.type === "ORDER_HOLD" || entry.type === "ORDER_RELEASE"
          ? entry.amount
          : 0),
      0
    )
  );
}
