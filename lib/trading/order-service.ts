import "server-only";

import { Types, type ClientSession } from "mongoose";
import Account from "@/models/Account";
import Execution from "@/models/Execution";
import Fund from "@/models/Fund";
import Holding from "@/models/Holding";
import Instrument from "@/models/Instrument";
import LedgerEntry from "@/models/LedgerEntry";
import Order from "@/models/Order";
import Position from "@/models/Position";
import { connectToDatabase } from "@/lib/mongodb";
import { marketDataProvider } from "@/lib/market-data";
import type { MarketDataProvider, Quote } from "@/lib/market-data/types";
import {
  buildLedgerEntry,
  calculateRealizedPnL,
  calculateReservedAmount,
  calculateWeightedAverageCost,
  type LedgerEntryType,
} from "./accounting.ts";
import { calculateTradeFees, roundMoney, roundedMoneyDeltaPipeline } from "./money.ts";
import {
  TradingValidationError,
  validateCancelOrderInput,
  validateModifyOrderInput,
  validatePlaceOrderInput,
  type ModifyOrderInput,
  type PlaceOrderInput,
  type TradingInstrument,
} from "./validation.ts";
import { runInTransaction } from "./transaction.ts";
import { TradingServiceError } from "./errors.ts";

export { TradingServiceError } from "./errors.ts";

type OrderStatus = "CREATED" | "OPEN" | "FILLED" | "REJECTED" | "CANCELLED";
type Product = "CNC" | "MIS";
type Side = "BUY" | "SELL";

export type OrderSummary = {
  id: string;
  symbol: string;
  side: Side;
  quantity: number;
  status: OrderStatus;
  orderType: "MARKET" | "LIMIT";
  product: Product;
  price: number;
};

export type ExecutionSummary = {
  id: string;
  quantity: number;
  price: number;
  fees: number;
};

export type OrderServiceResult = {
  success: boolean;
  order?: OrderSummary;
  execution?: ExecutionSummary;
  error?: string;
};

export type OrderServiceDependencies = {
  marketData?: MarketDataProvider;
  now?: Date;
};

type InstrumentDocument = TradingInstrument & {
  _id: Types.ObjectId;
  name: string;
  currency: string;
  basePrice: number;
};

type AccountDocument = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
};

type InventoryDocument = {
  _id: Types.ObjectId;
  quantity?: number;
  qty: number;
  reservedQuantity?: number;
  averageCost?: number;
  averagePrice?: number;
  avg: number;
  realizedPnL?: number;
  [key: string]: unknown;
};

type TransactionOptions = { session?: ClientSession };

function transactionOptions(session?: ClientSession): TransactionOptions {
  return session ? { session } : {};
}

function readNumber(record: Record<string, unknown>, key: string, fallback = 0): number {
  const value = record[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function recordOf(document: object): Record<string, unknown> {
  return document as Record<string, unknown>;
}

function quoteLastPrice(quote: Quote | null): number {
  const price = quote?.lastPrice;
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
    throw new TradingServiceError("A current server quote is unavailable.", "QUOTE_UNAVAILABLE");
  }

  return roundMoney(price);
}

function toOrderSummary(order: {
  _id: Types.ObjectId;
  symbol?: string;
  name: string;
  side?: Side;
  mode: Side;
  quantity?: number;
  qty: number;
  status: OrderStatus;
  orderType: "MARKET" | "LIMIT";
  product: Product;
  price: number;
}): OrderSummary {
  return {
    id: order._id.toString(),
    symbol: order.symbol ?? order.name,
    side: order.side ?? order.mode,
    quantity: order.quantity ?? order.qty,
    status: order.status,
    orderType: order.orderType,
    product: order.product,
    price: roundMoney(order.price),
  };
}

function toExecutionSummary(execution: {
  _id: Types.ObjectId;
  quantity: number;
  price: number;
  fees: number;
}): ExecutionSummary {
  return {
    id: execution._id.toString(),
    quantity: execution.quantity,
    price: roundMoney(execution.price),
    fees: roundMoney(execution.fees),
  };
}

async function findActiveAccount(
  accountId: Types.ObjectId,
  session?: ClientSession
): Promise<AccountDocument> {
  const account = await Account.findOne({ _id: accountId, status: "ACTIVE" })
    .select("_id userId")
    .session(session ?? null)
    .lean<AccountDocument>();

  if (!account) {
    throw new TradingServiceError("An active account is required to trade.", "ACCOUNT_UNAVAILABLE");
  }

  return account;
}

async function findInstrument(
  rawInput: unknown,
  session?: ClientSession
): Promise<InstrumentDocument> {
  if (typeof rawInput !== "object" || rawInput === null || Array.isArray(rawInput)) {
    throw new TradingValidationError("Order input is invalid.");
  }

  const raw = rawInput as Record<string, unknown>;
  const locator =
    typeof raw.symbol === "string" && raw.symbol.trim()
      ? { symbol: raw.symbol.trim().replace(/\s+/g, " ").toUpperCase() }
      : typeof raw.instrumentId === "string" && /^[a-f\d]{24}$/i.test(raw.instrumentId)
        ? { _id: new Types.ObjectId(raw.instrumentId) }
        : null;

  if (!locator) {
    throw new TradingValidationError("A symbol or instrument ID is required.");
  }

  const instrument = await Instrument.findOne({
    ...locator,
    type: "EQUITY",
    status: "ACTIVE",
  })
    .session(session ?? null)
    .lean<InstrumentDocument>();

  if (!instrument) {
    throw new TradingValidationError("This equity instrument is unavailable for trading.");
  }

  return instrument;
}

async function getQuote(
  instrument: InstrumentDocument,
  dependencies: OrderServiceDependencies
): Promise<{ quote: Quote; price: number }> {
  const marketData = dependencies.marketData ?? marketDataProvider;
  const quote = await marketData.getQuote(instrument.symbol, dependencies.now);
  return { quote: quote as Quote, price: quoteLastPrice(quote) };
}

async function createLedgerEntry(
  accountId: Types.ObjectId,
  type: LedgerEntryType,
  amount: number,
  referenceType: "ORDER" | "EXECUTION" | "FUND",
  referenceId: Types.ObjectId,
  description: string,
  session?: ClientSession
): Promise<void> {
  const entry = buildLedgerEntry({
    accountId,
    type,
    amount,
    currency: "INR",
    referenceType,
    referenceId,
    description,
  });
  await LedgerEntry.create([entry], transactionOptions(session));
}

async function createOrder(
  account: AccountDocument,
  accountId: Types.ObjectId,
  instrument: InstrumentDocument,
  input: PlaceOrderInput,
  price: number,
  now: Date,
  session?: ClientSession
) {
  const [order] = await Order.create(
    [
      {
        accountId,
        userId: account.userId,
        name: instrument.symbol,
        instrumentId: instrument._id,
        symbol: instrument.symbol,
        side: input.side,
        quantity: input.quantity,
        filledQuantity: 0,
        reservedQuantity: 0,
        reservedAmount: 0,
        orderType: input.orderType,
        limitPrice: input.limitPrice,
        submittedAt: now,
        qty: input.quantity,
        price: roundMoney(price),
        mode: input.side,
        status: "CREATED",
        product: input.product,
        exchange: input.exchange,
      },
    ],
    transactionOptions(session)
  );

  return order;
}

async function markOrderRejected(
  order: Awaited<ReturnType<typeof createOrder>>,
  reason: "INSUFFICIENT_FUNDS" | "INSUFFICIENT_QUANTITY",
  session?: ClientSession
): Promise<OrderServiceResult> {
  order.status = "REJECTED";
  order.rejectionReason = reason;
  order.reservedAmount = 0;
  order.reservedQuantity = 0;
  await order.save(transactionOptions(session));

  return {
    success: false,
    order: toOrderSummary(order),
    error:
      reason === "INSUFFICIENT_FUNDS"
        ? "Insufficient available cash for this order."
        : "Insufficient unreserved quantity for this order.",
  };
}

async function findFund(accountId: Types.ObjectId, session?: ClientSession) {
  const fund = await Fund.findOne({ accountId }).session(session ?? null);
  if (!fund) {
    throw new TradingServiceError("Account funds are not initialized.", "FUND_UNAVAILABLE");
  }
  return fund;
}

async function updateOpenOrder(
  order: Awaited<ReturnType<typeof createOrder>>,
  accountId: Types.ObjectId,
  updates: Record<string, unknown>,
  session?: ClientSession
): Promise<void> {
  const result = await Order.updateOne(
    { _id: order._id, accountId, status: "OPEN" },
    { $set: updates },
    transactionOptions(session)
  );
  if (result.matchedCount !== 1) {
    throw new TradingServiceError("This order has already changed state.", "ORDER_STATE_CONFLICT");
  }

  Object.assign(order, updates);
}

async function debitCash(
  accountId: Types.ObjectId,
  amount: number,
  fees: number,
  session?: ClientSession
): Promise<boolean> {
  const result = await Fund.updateOne(
    { accountId, availableCash: { $gte: amount }, availableMargin: { $gte: amount } },
    roundedMoneyDeltaPipeline({ availableCash: -amount, availableMargin: -amount, charges: fees }),
    { ...transactionOptions(session), updatePipeline: true }
  );

  return result.matchedCount === 1;
}

async function holdCash(
  accountId: Types.ObjectId,
  amount: number,
  session?: ClientSession
): Promise<boolean> {
  const result = await Fund.updateOne(
    { accountId, availableCash: { $gte: amount }, availableMargin: { $gte: amount } },
    roundedMoneyDeltaPipeline({ availableCash: -amount, availableMargin: -amount, usedMargin: amount }),
    { ...transactionOptions(session), updatePipeline: true }
  );

  return result.matchedCount === 1;
}

async function releaseCash(
  accountId: Types.ObjectId,
  amount: number,
  session?: ClientSession
): Promise<boolean> {
  const result = await Fund.updateOne(
    { accountId, usedMargin: { $gte: amount } },
    roundedMoneyDeltaPipeline({ availableCash: amount, availableMargin: amount, usedMargin: -amount }),
    { ...transactionOptions(session), updatePipeline: true }
  );

  return result.matchedCount === 1;
}

async function creditSale(
  accountId: Types.ObjectId,
  proceeds: number,
  fees: number,
  realizedPnL: number,
  session?: ClientSession
): Promise<void> {
  const netProceeds = roundMoney(proceeds - fees);
  const result = await Fund.updateOne(
    { accountId },
    roundedMoneyDeltaPipeline({
      availableCash: netProceeds,
      availableMargin: netProceeds,
      realizedPnL,
      charges: fees,
    }),
    { ...transactionOptions(session), updatePipeline: true }
  );

  if (result.matchedCount !== 1) {
    throw new TradingServiceError("Account funds are not initialized.", "FUND_UNAVAILABLE");
  }
}

function instrumentLabel(instrument: InstrumentDocument): string {
  return instrument.symbol;
}

function percent(value: number, base: number): string {
  if (base <= 0) return "0.00%";
  const change = (value / base) * 100;
  return `${change > 0 ? "+" : ""}${change.toFixed(2)}%`;
}

function currentInventory(
  document: object | null
): { quantity: number; reservedQuantity: number; averageCost: number; realizedPnL: number } | null {
  if (!document) return null;
  const record = recordOf(document);
  return {
    quantity: readNumber(record, "quantity", readNumber(record, "qty")),
    reservedQuantity: readNumber(record, "reservedQuantity"),
    averageCost: readNumber(record, "averageCost", readNumber(record, "averagePrice", readNumber(record, "avg"))),
    realizedPnL: readNumber(record, "realizedPnL"),
  };
}

async function applyBuyFill(
  account: AccountDocument,
  accountId: Types.ObjectId,
  instrument: InstrumentDocument,
  product: Product,
  quantity: number,
  price: number,
  quote: Quote,
  session?: ClientSession
): Promise<void> {
  const values = product === "CNC"
    ? await Holding.findOne({ accountId, instrumentId: instrument._id }).session(session ?? null)
    : await Position.findOne({ accountId, instrumentId: instrument._id, product }).session(session ?? null);
  const existing = values as unknown as InventoryDocument | null;
  const current = currentInventory(existing);
  const totalQuantity = (current?.quantity ?? 0) + quantity;
  const average = calculateWeightedAverageCost(
    current?.quantity ?? 0,
    current?.averageCost ?? 0,
    quantity,
    price
  );
  const name = instrumentLabel(instrument);
  const lastPrice = price;
  const net = percent(lastPrice - average, average);
  const day = percent(quote.changePercent, 100);
  const unrealizedPnL = roundMoney((lastPrice - average) * totalQuantity);

  if (product === "CNC") {
    const data = {
      accountId,
      userId: account.userId,
      name,
      instrumentId: instrument._id,
      symbol: instrument.symbol,
      quantity: totalQuantity,
      reservedQuantity: current?.reservedQuantity ?? 0,
      averageCost: average,
      currentPrice: lastPrice,
      marketValue: roundMoney(lastPrice * totalQuantity),
      realizedPnL: current?.realizedPnL ?? 0,
      unrealizedPnL,
      qty: totalQuantity,
      avg: average,
      price: lastPrice,
      net,
      day,
      isLoss: lastPrice < average,
    };
    if (existing) {
      Object.assign(existing, data);
      await (existing as unknown as { save(options?: TransactionOptions): Promise<unknown> }).save(transactionOptions(session));
    } else {
      await Holding.create([data], transactionOptions(session));
    }
    return;
  }

  const data = {
    accountId,
    userId: account.userId,
    product,
    name,
    instrumentId: instrument._id,
    symbol: instrument.symbol,
    quantity: totalQuantity,
    reservedQuantity: current?.reservedQuantity ?? 0,
    averagePrice: average,
    realizedPnL: current?.realizedPnL ?? 0,
    unrealizedPnL,
    lastPrice,
    qty: totalQuantity,
    avg: average,
    price: lastPrice,
    net,
    day,
    isLoss: lastPrice < average,
  };
  if (existing) {
    Object.assign(existing, data);
    await (existing as unknown as { save(options?: TransactionOptions): Promise<unknown> }).save(transactionOptions(session));
  } else {
    await Position.create([data], transactionOptions(session));
  }
}

async function changeInventoryReservation(
  accountId: Types.ObjectId,
  instrumentId: Types.ObjectId,
  product: Product,
  delta: number,
  session?: ClientSession
): Promise<boolean> {
  const inventory = product === "CNC"
    ? await Holding.findOne({ accountId, instrumentId }).session(session ?? null)
    : await Position.findOne({ accountId, instrumentId, product }).session(session ?? null);
  const current = currentInventory(inventory as unknown as InventoryDocument | null);
  if (!current) return false;

  const available = current.quantity - current.reservedQuantity;
  if (delta > 0 && available < delta) return false;
  if (delta < 0 && current.reservedQuantity < Math.abs(delta)) return false;

  const nextReserved = current.reservedQuantity + delta;
  const document = inventory as unknown as InventoryDocument;
  const record = recordOf(document);
  const quantityFilter = record.quantity === undefined
    ? { quantity: { $exists: false }, qty: current.quantity }
    : { quantity: current.quantity };
  const reservationFilter = record.reservedQuantity === undefined
    ? { reservedQuantity: { $exists: false } }
    : { reservedQuantity: current.reservedQuantity };
  const filter = { _id: document._id, accountId, ...quantityFilter, ...reservationFilter };
  const Model = product === "CNC" ? Holding : Position;
  const result = await Model.updateOne(
    filter,
    { $set: { reservedQuantity: nextReserved } },
    transactionOptions(session)
  );
  return result.matchedCount === 1;
}

async function applySellFill(
  accountId: Types.ObjectId,
  instrument: InstrumentDocument,
  product: Product,
  quantity: number,
  price: number,
  quote: Quote,
  session?: ClientSession
): Promise<number | null> {
  const inventory = product === "CNC"
    ? await Holding.findOne({ accountId, instrumentId: instrument._id }).session(session ?? null)
    : await Position.findOne({ accountId, instrumentId: instrument._id, product }).session(session ?? null);
  const existing = inventory as unknown as InventoryDocument | null;
  const current = currentInventory(existing);
  if (!current || current.quantity - current.reservedQuantity < quantity) return null;

  const realizedPnL = calculateRealizedPnL(price, current.averageCost, quantity);
  const nextQuantity = current.quantity - quantity;
  const nextRealizedPnL = roundMoney(current.realizedPnL + realizedPnL);
  const name = instrumentLabel(instrument);
  const net = percent(price - current.averageCost, current.averageCost);
  const day = percent(quote.changePercent, 100);

  if (nextQuantity === 0) {
    const result = await (product === "CNC" ? Holding : Position).deleteOne(
      { _id: existing?._id, accountId, instrumentId: instrument._id },
      transactionOptions(session)
    );
    if (result.deletedCount !== 1) return null;
    return realizedPnL;
  }

  const commonFilter = {
    _id: existing?._id,
    accountId,
    ...(recordOf(existing as object).quantity === undefined
      ? { quantity: { $exists: false }, qty: current.quantity }
      : { quantity: current.quantity }),
    ...(recordOf(existing as object).reservedQuantity === undefined
      ? { reservedQuantity: { $exists: false } }
      : { reservedQuantity: current.reservedQuantity }),
  };

  const data = product === "CNC"
    ? {
        quantity: nextQuantity,
        qty: nextQuantity,
        currentPrice: price,
        marketValue: roundMoney(price * nextQuantity),
        realizedPnL: nextRealizedPnL,
        unrealizedPnL: roundMoney((price - current.averageCost) * nextQuantity),
        price,
        name,
        net,
        day,
        isLoss: price < current.averageCost,
      }
    : {
        quantity: nextQuantity,
        qty: nextQuantity,
        lastPrice: price,
        realizedPnL: nextRealizedPnL,
        unrealizedPnL: roundMoney((price - current.averageCost) * nextQuantity),
        price,
        name,
        net,
        day,
        isLoss: price < current.averageCost,
      };

  const result = await (product === "CNC" ? Holding : Position).updateOne(
    commonFilter,
    { $set: data },
    transactionOptions(session)
  );
  return result.matchedCount === 1 ? realizedPnL : null;
}

async function createExecution(
  accountId: Types.ObjectId,
  orderId: Types.ObjectId,
  instrument: InstrumentDocument,
  side: Side,
  quantity: number,
  price: number,
  fees: number,
  executedAt: Date,
  session?: ClientSession
) {
  const [execution] = await Execution.create(
    [
      {
        accountId,
        orderId,
        instrumentId: instrument._id,
        symbol: instrument.symbol,
        side,
        quantity,
        price,
        fees,
        executedAt,
        source: "SIMULATOR",
        metadata: { currency: "INR" },
      },
    ],
    transactionOptions(session)
  );
  return execution;
}

async function writeBuyFillEntries(
  accountId: Types.ObjectId,
  executionId: Types.ObjectId,
  symbol: string,
  notional: number,
  fees: number,
  session?: ClientSession
): Promise<void> {
  await createLedgerEntry(accountId, "TRADE_DEBIT", notional, "EXECUTION", executionId, `Buy ${symbol}`, session);
  if (fees > 0) {
    await createLedgerEntry(accountId, "FEE", fees, "EXECUTION", executionId, `Simulated fees for ${symbol}`, session);
  }
}

async function writeSellFillEntries(
  accountId: Types.ObjectId,
  executionId: Types.ObjectId,
  symbol: string,
  notional: number,
  fees: number,
  realizedPnL: number,
  session?: ClientSession
): Promise<void> {
  await createLedgerEntry(accountId, "TRADE_CREDIT", notional, "EXECUTION", executionId, `Sell ${symbol}`, session);
  if (fees > 0) {
    await createLedgerEntry(accountId, "FEE", fees, "EXECUTION", executionId, `Simulated fees for ${symbol}`, session);
  }
  await createLedgerEntry(accountId, "REALIZED_PNL", realizedPnL, "EXECUTION", executionId, `Realized P&L for ${symbol}`, session);
}

function isMarketable(side: Side, orderType: "MARKET" | "LIMIT", limitPrice: number | undefined, price: number): boolean {
  if (orderType === "MARKET") return true;
  return side === "BUY" ? price <= (limitPrice ?? 0) : price >= (limitPrice ?? Number.POSITIVE_INFINITY);
}

export async function placeOrder(
  accountId: Types.ObjectId,
  rawInput: unknown,
  dependencies: OrderServiceDependencies = {}
): Promise<OrderServiceResult> {
  await connectToDatabase();
  const instrument = await findInstrument(rawInput);
  const input = validatePlaceOrderInput(rawInput, instrument);
  const { quote, price } = await getQuote(instrument, dependencies);
  const submittedAt = dependencies.now ?? new Date();
  const shouldFill = isMarketable(input.side, input.orderType, input.limitPrice, price);
  const calculationPrice = shouldFill ? price : input.limitPrice as number;
  const notional = roundMoney(calculationPrice * input.quantity);
  const fees = calculateTradeFees(notional);
  const reservedAmount = calculateReservedAmount(calculationPrice, input.quantity, fees);

  return runInTransaction(async (session) => {
    const account = await findActiveAccount(accountId, session);
    await findFund(accountId, session);
    const activeInstrument = await Instrument.findOne({
      _id: instrument._id,
      type: "EQUITY",
      status: "ACTIVE",
    })
      .session(session ?? null)
      .lean<InstrumentDocument>();
    if (!activeInstrument) {
      throw new TradingServiceError("This instrument is no longer available for trading.", "INSTRUMENT_UNAVAILABLE");
    }

    const order = await createOrder(account, accountId, activeInstrument, input, calculationPrice, submittedAt, session);

    if (input.side === "BUY") {
      if (!shouldFill) {
        const held = await holdCash(accountId, reservedAmount, session);
        if (!held) return markOrderRejected(order, "INSUFFICIENT_FUNDS", session);

        order.status = "OPEN";
        order.reservedAmount = reservedAmount;
        await order.save(transactionOptions(session));
        await createLedgerEntry(accountId, "ORDER_HOLD", reservedAmount, "ORDER", order._id, `Reserve funds for ${input.symbol}`, session);
        return { success: true, order: toOrderSummary(order) };
      }

      const tradeNotional = roundMoney(price * input.quantity);
      const tradeFees = calculateTradeFees(tradeNotional);
      const cashRequired = roundMoney(tradeNotional + tradeFees);
      if (!(await debitCash(accountId, cashRequired, tradeFees, session))) {
        return markOrderRejected(order, "INSUFFICIENT_FUNDS", session);
      }

      const execution = await createExecution(accountId, order._id, activeInstrument, "BUY", input.quantity, price, tradeFees, submittedAt, session);
      await writeBuyFillEntries(accountId, execution._id, input.symbol, tradeNotional, tradeFees, session);
      await applyBuyFill(account, accountId, activeInstrument, input.product, input.quantity, price, quote, session);

      order.status = "FILLED";
      order.filledQuantity = input.quantity;
      order.averageExecutionPrice = price;
      order.price = price;
      await order.save(transactionOptions(session));
      return { success: true, order: toOrderSummary(order), execution: toExecutionSummary(execution) };
    }

    const inventory = input.product === "CNC"
      ? await Holding.findOne({ accountId, instrumentId: activeInstrument._id }).session(session ?? null)
      : await Position.findOne({ accountId, instrumentId: activeInstrument._id, product: input.product }).session(session ?? null);
    const current = currentInventory(inventory as unknown as InventoryDocument | null);
    const available = current ? current.quantity - current.reservedQuantity : 0;
    if (!current || available < input.quantity) {
      return markOrderRejected(order, "INSUFFICIENT_QUANTITY", session);
    }

    if (!shouldFill) {
      if (!(await changeInventoryReservation(accountId, activeInstrument._id, input.product, input.quantity, session))) {
        return markOrderRejected(order, "INSUFFICIENT_QUANTITY", session);
      }
      order.status = "OPEN";
      order.reservedQuantity = input.quantity;
      await order.save(transactionOptions(session));
      return { success: true, order: toOrderSummary(order) };
    }

    const tradeNotional = roundMoney(price * input.quantity);
    const tradeFees = calculateTradeFees(tradeNotional);
    const realizedPnL = await applySellFill(accountId, activeInstrument, input.product, input.quantity, price, quote, session);
    if (realizedPnL === null) {
      return markOrderRejected(order, "INSUFFICIENT_QUANTITY", session);
    }

    await creditSale(accountId, tradeNotional, tradeFees, realizedPnL, session);
    const execution = await createExecution(accountId, order._id, activeInstrument, "SELL", input.quantity, price, tradeFees, submittedAt, session);
    await writeSellFillEntries(accountId, execution._id, input.symbol, tradeNotional, tradeFees, realizedPnL, session);

    order.status = "FILLED";
    order.filledQuantity = input.quantity;
    order.averageExecutionPrice = price;
    order.price = price;
    await order.save(transactionOptions(session));
    return { success: true, order: toOrderSummary(order), execution: toExecutionSummary(execution) };
  });
}

export async function cancelOrder(
  accountId: Types.ObjectId,
  rawInput: unknown
): Promise<OrderServiceResult> {
  const { orderId } = validateCancelOrderInput(rawInput);
  const id = new Types.ObjectId(orderId);

  return runInTransaction(async (session) => {
    await findActiveAccount(accountId, session);
    const order = await Order.findOne({ _id: id, accountId, status: "OPEN" }).session(session ?? null);
    if (!order) {
      throw new TradingServiceError("Open order was not found for this account.", "ORDER_NOT_FOUND");
    }

    const transitioned = await Order.updateOne(
      { _id: id, accountId, status: "OPEN" },
      { $set: { status: "CANCELLED", reservedAmount: 0, reservedQuantity: 0 } },
      transactionOptions(session)
    );
    if (transitioned.matchedCount !== 1) {
      throw new TradingServiceError("This order has already changed state.", "ORDER_STATE_CONFLICT");
    }

    const side = (order.side ?? order.mode) as Side;
    const product = order.product as Product;
    const reservedAmount = readNumber(recordOf(order), "reservedAmount");
    const reservedQuantity = readNumber(recordOf(order), "reservedQuantity", order.quantity ?? order.qty);
    if (side === "BUY" && reservedAmount > 0) {
      if (!(await releaseCash(accountId, reservedAmount, session))) {
        throw new TradingServiceError("Reserved funds could not be released.", "RESERVATION_CONFLICT");
      }
      await createLedgerEntry(accountId, "ORDER_RELEASE", reservedAmount, "ORDER", id, `Release funds for ${order.name}`, session);
    } else if (side === "SELL" && order.instrumentId && reservedQuantity > 0) {
      const released = await changeInventoryReservation(accountId, order.instrumentId, product, -reservedQuantity, session);
      if (!released) {
        throw new TradingServiceError("Reserved quantity could not be released.", "RESERVATION_CONFLICT");
      }
    }

    order.status = "CANCELLED";
    order.reservedAmount = 0;
    order.reservedQuantity = 0;
    return { success: true, order: toOrderSummary(order) };
  });
}

export async function modifyOrder(
  accountId: Types.ObjectId,
  orderId: unknown,
  rawUpdates: unknown,
  dependencies: OrderServiceDependencies = {}
): Promise<OrderServiceResult> {
  const orderIdInput = validateCancelOrderInput({ orderId });
  const id = new Types.ObjectId(orderIdInput.orderId);
  await connectToDatabase();
  const outsideOrder = await Order.findOne({ _id: id, accountId, status: "OPEN", orderType: "LIMIT" }).lean<{ instrumentId?: Types.ObjectId }>();
  if (!outsideOrder?.instrumentId) {
    throw new TradingServiceError("Open limit order was not found for this account.", "ORDER_NOT_FOUND");
  }
  const outsideInstrument = await Instrument.findOne({
    _id: outsideOrder.instrumentId,
    type: "EQUITY",
    status: "ACTIVE",
  }).lean<InstrumentDocument>();
  if (!outsideInstrument) {
    throw new TradingServiceError("This instrument is no longer available for trading.", "INSTRUMENT_UNAVAILABLE");
  }
  const marketData = dependencies.marketData ?? marketDataProvider;
  const quote = await marketData.getQuote(outsideInstrument.symbol, dependencies.now);
  const price = quoteLastPrice(quote);
  const executionTime = dependencies.now ?? new Date();

  return runInTransaction(async (session) => {
    await findActiveAccount(accountId, session);
    const order = await Order.findOne({ _id: id, accountId, status: "OPEN", orderType: "LIMIT" })
      .session(session ?? null);
    if (!order || !order.instrumentId) {
      throw new TradingServiceError("Open limit order was not found for this account.", "ORDER_NOT_FOUND");
    }

    const instrument = await Instrument.findOne({
      _id: order.instrumentId,
      type: "EQUITY",
      status: "ACTIVE",
    })
      .session(session ?? null)
      .lean<InstrumentDocument>();
    if (!instrument) {
      throw new TradingServiceError("This instrument is no longer available for trading.", "INSTRUMENT_UNAVAILABLE");
    }

    const updates: ModifyOrderInput = validateModifyOrderInput(
      { ...recordOf(rawUpdates as object), orderId: orderIdInput.orderId },
      instrument
    );
    if (updates.orderId !== orderIdInput.orderId) {
      throw new TradingValidationError("Order ID does not match the requested order.");
    }
    const input = {
      quantity: updates.quantity ?? order.quantity ?? order.qty,
      limitPrice: updates.limitPrice ?? order.limitPrice,
    };
    if (typeof input.limitPrice !== "number") {
      throw new TradingServiceError("The open order has no limit price.", "ORDER_INVALID");
    }
    const side = (order.side ?? order.mode) as Side;
    const product = order.product as Product;
    const shouldFill = isMarketable(side, "LIMIT", input.limitPrice, price);
    const oldReservedAmount = readNumber(recordOf(order), "reservedAmount");
    const oldReservedQuantity = readNumber(recordOf(order), "reservedQuantity", order.quantity ?? order.qty);

    if (side === "BUY") {
      const newLimitNotional = roundMoney(input.limitPrice * input.quantity);
      const newFees = calculateTradeFees(newLimitNotional);
      const newReservedAmount = calculateReservedAmount(input.limitPrice, input.quantity, newFees);

      if (shouldFill) {
        if (oldReservedAmount > 0) {
          if (!(await releaseCash(accountId, oldReservedAmount, session))) {
            throw new TradingServiceError("Reserved funds could not be released.", "RESERVATION_CONFLICT");
          }
          await createLedgerEntry(accountId, "ORDER_RELEASE", oldReservedAmount, "ORDER", id, `Release funds for ${order.name}`, session);
        }

        const notional = roundMoney(price * input.quantity);
        const fees = calculateTradeFees(notional);
        const cashRequired = roundMoney(notional + fees);
        if (!(await debitCash(accountId, cashRequired, fees, session))) {
          throw new TradingServiceError("Insufficient available cash for the modified order.", "INSUFFICIENT_FUNDS");
        }

        const execution = await createExecution(accountId, id, instrument, "BUY", input.quantity, price, fees, executionTime, session);
        await writeBuyFillEntries(accountId, execution._id, instrument.symbol, notional, fees, session);
        const account = await findActiveAccount(accountId, session);
        await applyBuyFill(account, accountId, instrument, product, input.quantity, price, quote as Quote, session);
        await updateOpenOrder(order, accountId, {
          quantity: input.quantity,
          qty: input.quantity,
          limitPrice: input.limitPrice,
          reservedAmount: 0,
          reservedQuantity: 0,
          filledQuantity: input.quantity,
          averageExecutionPrice: price,
          price,
          status: "FILLED",
        }, session);
        return { success: true, order: toOrderSummary(order), execution: toExecutionSummary(execution) };
      }

      if (newReservedAmount > oldReservedAmount) {
        const difference = roundMoney(newReservedAmount - oldReservedAmount);
        if (!(await holdCash(accountId, difference, session))) {
          throw new TradingServiceError("Insufficient available cash for the modified order.", "INSUFFICIENT_FUNDS");
        }
        await createLedgerEntry(accountId, "ORDER_HOLD", difference, "ORDER", id, `Increase fund hold for ${order.name}`, session);
      } else if (oldReservedAmount > newReservedAmount) {
        const difference = roundMoney(oldReservedAmount - newReservedAmount);
        if (!(await releaseCash(accountId, difference, session))) {
          throw new TradingServiceError("Reserved funds could not be released.", "RESERVATION_CONFLICT");
        }
        await createLedgerEntry(accountId, "ORDER_RELEASE", difference, "ORDER", id, `Reduce fund hold for ${order.name}`, session);
      }

      await updateOpenOrder(order, accountId, {
        quantity: input.quantity,
        qty: input.quantity,
        limitPrice: input.limitPrice,
        price: input.limitPrice,
        reservedAmount: newReservedAmount,
      }, session);
      return { success: true, order: toOrderSummary(order) };
    }

    const inventory = product === "CNC"
      ? await Holding.findOne({ accountId, instrumentId: instrument._id }).session(session ?? null)
      : await Position.findOne({ accountId, instrumentId: instrument._id, product }).session(session ?? null);
    const current = currentInventory(inventory as unknown as InventoryDocument | null);
    if (!current || current.quantity - current.reservedQuantity + oldReservedQuantity < input.quantity) {
      throw new TradingServiceError("Insufficient unreserved quantity for the modified order.", "INSUFFICIENT_QUANTITY");
    }

    if (shouldFill) {
      if (!(await changeInventoryReservation(accountId, instrument._id, product, -oldReservedQuantity, session))) {
        throw new TradingServiceError("Reserved quantity could not be released.", "RESERVATION_CONFLICT");
      }
      const notional = roundMoney(price * input.quantity);
      const fees = calculateTradeFees(notional);
      const realizedPnL = await applySellFill(accountId, instrument, product, input.quantity, price, quote as Quote, session);
      if (realizedPnL === null) {
        throw new TradingServiceError("Insufficient unreserved quantity for the modified order.", "INSUFFICIENT_QUANTITY");
      }
      await creditSale(accountId, notional, fees, realizedPnL, session);
      const execution = await createExecution(accountId, id, instrument, "SELL", input.quantity, price, fees, executionTime, session);
      await writeSellFillEntries(accountId, execution._id, instrument.symbol, notional, fees, realizedPnL, session);
      await updateOpenOrder(order, accountId, {
        quantity: input.quantity,
        qty: input.quantity,
        limitPrice: input.limitPrice,
        reservedQuantity: 0,
        filledQuantity: input.quantity,
        averageExecutionPrice: price,
        price,
        status: "FILLED",
      }, session);
      return { success: true, order: toOrderSummary(order), execution: toExecutionSummary(execution) };
    }

    const reservationDelta = input.quantity - oldReservedQuantity;
    if (
      reservationDelta !== 0 &&
      !(await changeInventoryReservation(accountId, instrument._id, product, reservationDelta, session))
    ) {
      throw new TradingServiceError("Insufficient unreserved quantity for the modified order.", "INSUFFICIENT_QUANTITY");
    }
    await updateOpenOrder(order, accountId, {
      quantity: input.quantity,
      qty: input.quantity,
      limitPrice: input.limitPrice,
      price: input.limitPrice,
      reservedQuantity: input.quantity,
    }, session);
    return { success: true, order: toOrderSummary(order) };
  });
}
