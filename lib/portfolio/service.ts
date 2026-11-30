import "server-only";

import { Types } from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import Execution from "@/models/Execution";
import Fund from "@/models/Fund";
import Holding from "@/models/Holding";
import LedgerEntry from "@/models/LedgerEntry";
import Order from "@/models/Order";
import Position from "@/models/Position";
import { marketDataProvider } from "@/lib/market-data";
import type { Quote } from "@/lib/market-data/types";
import {
  reconcileAvailableCash,
  reconcileUsedMargin,
  type LedgerEntryType,
} from "@/lib/trading/accounting";
import { roundMoney } from "@/lib/trading/money";
import {
  calculateAssetValuation,
  calculatePortfolioMetrics,
  formatPnlPercent,
} from "./valuation";
import { reconstructClosedMisPositions } from "./position-history";

export { calculateAssetValuation, calculatePortfolioMetrics, formatPnlPercent } from "./valuation";

type RawHolding = {
  _id: Types.ObjectId;
  accountId: Types.ObjectId;
  name: string;
  symbol?: string;
  instrumentId?: Types.ObjectId;
  quantity?: number;
  qty: number;
  averageCost?: number;
  avg: number;
  currentPrice?: number;
  price: number;
  reservedQuantity?: number;
  realizedPnL?: number;
};

type RawPosition = {
  _id: Types.ObjectId;
  accountId: Types.ObjectId;
  product: string;
  name: string;
  symbol?: string;
  instrumentId?: Types.ObjectId;
  quantity?: number;
  qty: number;
  averagePrice?: number;
  avg: number;
  lastPrice?: number;
  price: number;
  reservedQuantity?: number;
  realizedPnL?: number;
  openedAt?: Date;
};

type RawOrder = {
  _id: Types.ObjectId;
  accountId: Types.ObjectId;
  instrumentId?: Types.ObjectId;
  name: string;
  symbol?: string;
  side?: "BUY" | "SELL";
  mode: "BUY" | "SELL";
  quantity?: number;
  qty: number;
  filledQuantity?: number;
  reservedQuantity?: number;
  orderType: string;
  limitPrice?: number;
  averageExecutionPrice?: number;
  price: number;
  status: string;
  rejectionReason?: string;
  product: string;
  exchange: string;
  submittedAt: Date;
  createdAt: Date;
};

type RawExecution = {
  _id: Types.ObjectId;
  accountId: Types.ObjectId;
  orderId: Types.ObjectId;
  instrumentId: Types.ObjectId;
  symbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  price: number;
  fees: number;
  executedAt: Date;
};

type RawLedgerEntry = {
  _id: Types.ObjectId;
  accountId: Types.ObjectId;
  type: LedgerEntryType;
  amount: number;
  currency: string;
  referenceType: "ORDER" | "EXECUTION" | "FUND";
  referenceId: Types.ObjectId;
  description: string;
  createdAt: Date;
};

type RawFund = {
  _id: Types.ObjectId;
  accountId: Types.ObjectId;
  availableCash: number;
  availableMargin: number;
  usedMargin: number;
  openingBalance: number;
  payin: number;
  payout: number;
  realizedPnL: number;
  charges: number;
};

export type AccountHolding = {
  id: string;
  instrumentId?: string;
  symbol: string;
  name: string;
  exchange?: string;
  quantity: number;
  averageCost: number;
  lastPrice: number;
  marketValue: number;
  unrealizedPnL: number;
  pnlPercent: number;
  pnlPercentLabel: string;
  reservedQuantity: number;
  quoteTimestamp?: string;
  quoteSource: "SIMULATED" | "LEGACY_FALLBACK";
};

export type AccountPosition = {
  id: string;
  instrumentId?: string;
  symbol: string;
  name: string;
  product: "MIS";
  status: "OPEN" | "CLOSED";
  quantity: number;
  averageCost: number;
  lastPrice: number;
  unrealizedPnL: number;
  realizedPnL: number;
  reservedQuantity: number;
  openedAt?: string;
  closedAt?: string;
  quoteTimestamp?: string;
  quoteSource: "SIMULATED" | "LEGACY_FALLBACK";
};

export type ExecutionSummary = {
  id: string;
  orderId: string;
  instrumentId: string;
  symbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  price: number;
  fees: number;
  executedAt: string;
};

export type AccountOrder = {
  id: string;
  symbol: string;
  name: string;
  side: "BUY" | "SELL";
  quantity: number;
  filledQuantity: number;
  reservedQuantity: number;
  orderType: string;
  limitPrice?: number;
  averageExecutionPrice?: number;
  price: number;
  status: string;
  rejectionReason?: string;
  product: string;
  exchange: string;
  submittedAt: string;
  executions: ExecutionSummary[];
};

export type AccountFund = {
  availableCash: number;
  availableMargin: number;
  usedMargin: number;
  openingBalance: number;
  payin: number;
  payout: number;
  realizedPnL: number;
  charges: number;
};

function numeric(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function symbolOf(symbol: string | undefined, name: string): string {
  return (symbol?.trim() || name.trim()).replace(/\s+/g, " ").toUpperCase();
}

function isPotentialSymbol(value: string): boolean {
  return /^[A-Z0-9][A-Z0-9&._ -]{0,19}$/.test(value);
}

async function quoteMapFor(symbols: readonly string[]): Promise<Map<string, Quote>> {
  const uniqueSymbols = [...new Set(symbols.filter(isPotentialSymbol))];
  if (uniqueSymbols.length === 0) return new Map();
  const quotes = await marketDataProvider.getQuotes(uniqueSymbols);
  return new Map(quotes.map((quote) => [quote.symbol, quote]));
}

function quoteOrFallback(
  quotes: Map<string, Quote>,
  symbol: string,
  fallbackPrice: number
): { lastPrice: number; quote?: Quote } {
  const quote = quotes.get(symbol);
  return {
    lastPrice: roundMoney(quote?.lastPrice ?? fallbackPrice),
    quote,
  };
}

function quantityAndAverage(record: RawHolding | RawPosition): {
  quantity: number;
  averageCost: number;
} {
  const raw = record as RawHolding & RawPosition;
  return {
    quantity: numeric(raw.quantity, numeric(raw.qty)),
    averageCost: numeric(raw.averageCost, numeric(raw.averagePrice, numeric(raw.avg))),
  };
}

function serializeExecution(execution: RawExecution): ExecutionSummary {
  return {
    id: execution._id.toString(),
    orderId: execution.orderId.toString(),
    instrumentId: execution.instrumentId.toString(),
    symbol: execution.symbol,
    side: execution.side,
    quantity: execution.quantity,
    price: roundMoney(execution.price),
    fees: roundMoney(execution.fees),
    executedAt: execution.executedAt.toISOString(),
  };
}

export async function getAccountHoldings(
  accountId: Types.ObjectId
): Promise<AccountHolding[]> {
  await connectToDatabase();
  const rows = await Holding.find({
    accountId,
    $or: [
      { quantity: { $gt: 0 } },
      { quantity: { $exists: false }, qty: { $gt: 0 } },
    ],
  })
    .sort({ name: 1 })
    .lean<RawHolding[]>();
  const symbols = rows.map((row) => symbolOf(row.symbol, row.name));
  const quotes = await quoteMapFor(symbols);

  return rows.map((row) => {
    const { quantity, averageCost } = quantityAndAverage(row);
    const symbol = symbolOf(row.symbol, row.name);
    const reservedQuantity = numeric(row.reservedQuantity);
    const { lastPrice, quote } = quoteOrFallback(
      quotes,
      symbol,
      numeric(row.currentPrice, numeric(row.price, averageCost))
    );
    const valuation = calculateAssetValuation({
      quantity,
      averageCost,
      lastPrice,
      reservedQuantity,
    });

    return {
      id: row._id.toString(),
      instrumentId: row.instrumentId?.toString(),
      symbol,
      name: row.name || symbol,
      exchange: quote?.exchange,
      quantity,
      averageCost: roundMoney(averageCost),
      lastPrice,
      marketValue: valuation.marketValue,
      unrealizedPnL: valuation.unrealizedPnL,
      pnlPercent: valuation.pnlPercent,
      pnlPercentLabel: formatPnlPercent(valuation.pnlPercent),
      reservedQuantity: valuation.reservedQuantity,
      quoteTimestamp: quote?.timestamp,
      quoteSource: quote ? "SIMULATED" : "LEGACY_FALLBACK",
    };
  });
}

export async function getAccountPositions(
  accountId: Types.ObjectId
): Promise<AccountPosition[]> {
  await connectToDatabase();
  const [positionRows, misOrders] = await Promise.all([
    Position.find({
      accountId,
      product: "MIS",
      $or: [
        { quantity: { $gt: 0 } },
        { quantity: { $exists: false }, qty: { $gt: 0 } },
      ],
    })
      .sort({ name: 1 })
      .lean<RawPosition[]>(),
    Order.find({ accountId, product: "MIS" })
      .select("_id product symbol name")
      .lean<Pick<RawOrder, "_id" | "product" | "symbol" | "name">[]>(),
  ]);
  const misOrderIds = misOrders.map((order) => order._id);
  const executions = misOrderIds.length
    ? await Execution.find({ accountId, orderId: { $in: misOrderIds } })
        .sort({ executedAt: 1, _id: 1 })
        .lean<RawExecution[]>()
    : [];
  const misOrderSet = new Set(misOrderIds.map((id) => id.toString()));
  const closedRows = reconstructClosedMisPositions(
    executions
      .filter((execution) => misOrderSet.has(execution.orderId.toString()))
      .map((execution) => ({
        symbol: execution.symbol,
        side: execution.side,
        quantity: execution.quantity,
        price: execution.price,
        executedAt: execution.executedAt,
      }))
  );
  const activeSymbols = positionRows.map((row) => symbolOf(row.symbol, row.name));
  const symbols = [...activeSymbols, ...closedRows.map((row) => row.symbol)];
  const quotes = await quoteMapFor(symbols);

  const activePositions = positionRows.map((row): AccountPosition => {
    const { quantity, averageCost } = quantityAndAverage(row);
    const symbol = symbolOf(row.symbol, row.name);
    const { lastPrice, quote } = quoteOrFallback(
      quotes,
      symbol,
      numeric(row.lastPrice, numeric(row.price, averageCost))
    );
    const valuation = calculateAssetValuation({
      quantity,
      averageCost,
      lastPrice,
      reservedQuantity: numeric(row.reservedQuantity),
    });

    return {
      id: row._id.toString(),
      instrumentId: row.instrumentId?.toString(),
      symbol,
      name: row.name || symbol,
      product: "MIS",
      status: "OPEN",
      quantity,
      averageCost: roundMoney(averageCost),
      lastPrice,
      unrealizedPnL: valuation.unrealizedPnL,
      realizedPnL: roundMoney(numeric(row.realizedPnL)),
      reservedQuantity: valuation.reservedQuantity,
      openedAt: row.openedAt?.toISOString(),
      quoteTimestamp: quote?.timestamp,
      quoteSource: quote ? "SIMULATED" : "LEGACY_FALLBACK",
    };
  });

  const historicalPositions = closedRows.map((row): AccountPosition => {
    const { lastPrice, quote } = quoteOrFallback(quotes, row.symbol, row.lastPrice);
    return {
      ...row,
      name: row.symbol,
      product: "MIS",
      status: "CLOSED",
      averageCost: roundMoney(row.averageCost),
      lastPrice,
      unrealizedPnL: 0,
      reservedQuantity: 0,
      quoteTimestamp: quote?.timestamp,
      quoteSource: quote ? "SIMULATED" : "LEGACY_FALLBACK",
    };
  });

  return [...activePositions, ...historicalPositions];
}

export async function getAccountOrdersAndExecutions(accountId: Types.ObjectId): Promise<{
  openOrders: AccountOrder[];
  historyOrders: AccountOrder[];
}> {
  await connectToDatabase();
  const [openRows, historyRows] = await Promise.all([
    Order.find({ accountId, status: { $in: ["CREATED", "OPEN", "PARTIALLY_FILLED"] } })
      .sort({ submittedAt: -1 })
      .lean<RawOrder[]>(),
    Order.find({
      accountId,
      status: { $nin: ["CREATED", "OPEN", "PARTIALLY_FILLED"] },
    })
      .sort({ submittedAt: -1 })
      .lean<RawOrder[]>(),
  ]);
  const orderRows = [...openRows, ...historyRows];
  const orderIds = orderRows.map((order) => order._id);
  const executions = orderIds.length
    ? await Execution.find({ accountId, orderId: { $in: orderIds } })
        .sort({ executedAt: -1 })
        .lean<RawExecution[]>()
    : [];
  const executionMap = new Map<string, ExecutionSummary[]>();

  for (const execution of executions) {
    const key = execution.orderId.toString();
    const linked = executionMap.get(key) ?? [];
    linked.push(serializeExecution(execution));
    executionMap.set(key, linked);
  }

  const mapOrder = (order: RawOrder): AccountOrder => ({
    id: order._id.toString(),
    symbol: order.symbol ?? order.name,
    name: order.name,
    side: order.side ?? order.mode,
    quantity: numeric(order.quantity, numeric(order.qty)),
    filledQuantity: numeric(order.filledQuantity),
    reservedQuantity: numeric(order.reservedQuantity),
    orderType: order.orderType,
    limitPrice: order.limitPrice,
    averageExecutionPrice: order.averageExecutionPrice,
    price: roundMoney(order.averageExecutionPrice ?? order.price),
    status: order.status,
    rejectionReason: order.rejectionReason,
    product: order.product,
    exchange: order.exchange,
    submittedAt: (order.submittedAt ?? order.createdAt).toISOString(),
    executions: executionMap.get(order._id.toString()) ?? [],
  });

  return {
    openOrders: openRows.map(mapOrder),
    historyOrders: historyRows.map(mapOrder),
  };
}

export async function getDashboardSummary(accountId: Types.ObjectId): Promise<{
  availableCash: number;
  availableMargin: number;
  usedMargin: number;
  totalInvested: number;
  currentHoldingsValue: number;
  unrealizedPnL: number;
  realizedPnL: number;
  totalCharges: number;
  openOrderCount: number;
  recentExecutions: ExecutionSummary[];
}> {
  await connectToDatabase();
  const [holdings, positions, fund, openOrderCount, executionRows] = await Promise.all([
    getAccountHoldings(accountId),
    getAccountPositions(accountId),
    Fund.findOne({ accountId }).lean<RawFund | null>(),
    Order.countDocuments({ accountId, status: "OPEN" }),
    Execution.find({ accountId }).sort({ executedAt: -1 }).limit(8).lean<RawExecution[]>(),
  ]);
  const metrics = calculatePortfolioMetrics(
    holdings.map((holding) => ({
      quantity: holding.quantity,
      averageCost: holding.averageCost,
      lastPrice: holding.lastPrice,
      reservedQuantity: holding.reservedQuantity,
    })),
    positions
      .filter((position) => position.status === "OPEN")
      .map((position) => ({
        quantity: position.quantity,
        averageCost: position.averageCost,
        lastPrice: position.lastPrice,
        reservedQuantity: position.reservedQuantity,
      }))
  );

  return {
    availableCash: roundMoney(numeric(fund?.availableCash)),
    availableMargin: roundMoney(numeric(fund?.availableMargin)),
    usedMargin: roundMoney(numeric(fund?.usedMargin)),
    ...metrics,
    realizedPnL: roundMoney(numeric(fund?.realizedPnL)),
    totalCharges: roundMoney(numeric(fund?.charges)),
    openOrderCount,
    recentExecutions: executionRows.map(serializeExecution),
  };
}

export async function getAccountFundsAndLedger(
  accountId: Types.ObjectId,
  limit = 50
): Promise<{
  fund: AccountFund | null;
  ledger: Array<Omit<RawLedgerEntry, "_id" | "accountId" | "referenceId"> & {
    id: string;
    referenceId: string;
  }>;
  reconciliation: {
    ledgerAvailableCash: number;
    cashDifference: number;
    ledgerUsedMargin: number;
    usedMarginDifference: number;
  };
}> {
  await connectToDatabase();
  const pageSize = Number.isSafeInteger(limit) ? Math.min(200, Math.max(1, limit)) : 50;
  const [fund, ledgerRows, groupedTotals] = await Promise.all([
    Fund.findOne({ accountId }).lean<RawFund | null>(),
    LedgerEntry.find({ accountId }).sort({ createdAt: -1 }).limit(pageSize).lean<RawLedgerEntry[]>(),
    LedgerEntry.aggregate<{ _id: LedgerEntryType; total: number }>([
      { $match: { accountId } },
      { $group: { _id: "$type", total: { $sum: "$amount" } } },
    ]),
  ]);
  const totals = groupedTotals.map(({ _id, total }) => ({ type: _id, amount: total }));
  const ledgerAvailableCash = reconcileAvailableCash(totals);
  const ledgerUsedMargin = reconcileUsedMargin(totals);
  const availableCash = roundMoney(numeric(fund?.availableCash));
  const usedMargin = roundMoney(numeric(fund?.usedMargin));

  const serializedFund: AccountFund | null = fund
    ? {
        availableCash,
        availableMargin: roundMoney(numeric(fund.availableMargin)),
        usedMargin,
        openingBalance: roundMoney(numeric(fund.openingBalance)),
        payin: roundMoney(numeric(fund.payin)),
        payout: roundMoney(numeric(fund.payout)),
        realizedPnL: roundMoney(numeric(fund.realizedPnL)),
        charges: roundMoney(numeric(fund.charges)),
      }
    : null;

  return {
    fund: serializedFund,
    ledger: ledgerRows.map((entry) => ({
      id: entry._id.toString(),
      type: entry.type,
      amount: entry.amount,
      currency: entry.currency,
      referenceType: entry.referenceType,
      referenceId: entry.referenceId.toString(),
      description: entry.description,
      createdAt: entry.createdAt,
    })),
    reconciliation: {
      ledgerAvailableCash,
      cashDifference: roundMoney(availableCash - ledgerAvailableCash),
      ledgerUsedMargin,
      usedMarginDifference: roundMoney(usedMargin - ledgerUsedMargin),
    },
  };
}
