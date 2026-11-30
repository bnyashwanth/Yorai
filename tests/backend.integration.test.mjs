import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import mongoose, { Types } from "mongoose";
import { after, before, beforeEach, test } from "node:test";

import {
  AuthenticationError,
  AuthenticationServiceError,
  STARTING_PAPER_CASH,
  ensureActiveAccountForUser,
  getSessionFromCookieValue,
  resolveAuthenticatedAccount,
} from "../lib/auth/session.ts";
import {
  MissingJwtSecretError,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
  verifySessionToken,
} from "../lib/auth/session-token.ts";
import { connectToDatabase } from "../lib/mongodb.ts";
import {
  getAccountFundsAndLedger,
  getAccountHoldings,
  getAccountOrdersAndExecutions,
  getAccountPositions,
  getDashboardSummary,
} from "../lib/portfolio/service.ts";
import { getAccountWatchlist } from "../lib/watchlist/service.ts";
import { depositFunds, withdrawFunds } from "../lib/trading/fund-service.ts";
import { calculateTradeFees } from "../lib/trading/money.ts";
import { cancelOrder, modifyOrder, placeOrder } from "../lib/trading/order-service.ts";
import { TradingServiceError } from "../lib/trading/errors.ts";
import { TradingValidationError } from "../lib/trading/validation.ts";
import "../models/Account.ts";
import "../models/Execution.ts";
import "../models/Fund.ts";
import "../models/Holding.ts";
import "../models/Instrument.ts";
import "../models/LedgerEntry.ts";
import "../models/Order.ts";
import "../models/Position.ts";
import "../models/User.ts";
import "../models/Watchlist.ts";
import { runInTransaction } from "../lib/trading/transaction.ts";
import { MockMarketDataProvider } from "./support/mock-market-data-provider.ts";

const Account = mongoose.model("Account");
const Execution = mongoose.model("Execution");
const Fund = mongoose.model("Fund");
const Holding = mongoose.model("Holding");
const Instrument = mongoose.model("Instrument");
const LedgerEntry = mongoose.model("LedgerEntry");
const Order = mongoose.model("Order");
const Position = mongoose.model("Position");
const User = mongoose.model("User");
const Watchlist = mongoose.model("Watchlist");
const models = [Account, Execution, Fund, Holding, Instrument, LedgerEntry, Order, Position, User, Watchlist];
const initialJwtSecret = process.env.JWT_SECRET;

before(async () => {
  assert.ok(process.env.MONGODB_URI, "the test runner must provide an isolated MongoDB URI");
  await connectToDatabase();
  await Promise.all(models.map((model) => model.init()));
});

beforeEach(async () => {
  process.env.JWT_SECRET = initialJwtSecret;
  await Promise.all(models.map((model) => model.collection.deleteMany({})));
});

after(async () => {
  await mongoose.disconnect();
});

function quoteFor(instrument, lastPrice) {
  return {
    instrumentId: instrument._id.toString(),
    symbol: instrument.symbol,
    name: instrument.name,
    exchange: instrument.exchange,
    type: instrument.type,
    currency: instrument.currency,
    lastPrice,
    price: lastPrice,
    previousClose: lastPrice,
    change: 0,
    changePercent: 0,
    open: lastPrice,
    high: lastPrice,
    low: lastPrice,
    volume: 1_000,
    timestamp: "2026-12-01T10:00:00.000Z",
  };
}

function providerFor(...quotes) {
  return new MockMarketDataProvider(quotes);
}

function placeInput(symbol, { side = "BUY", quantity = 1, orderType = "MARKET", limitPrice, product = "CNC", ...extra } = {}) {
  return {
    symbol,
    side,
    quantity,
    orderType,
    ...(limitPrice === undefined ? {} : { limitPrice }),
    product,
    exchange: "NSE",
    ...extra,
  };
}

async function createUserAccount(label) {
  const user = await User.create({
    name: `Test ${label}`,
    email: `${label.toLowerCase()}@example.test`,
    password: "not-used-by-integration-tests",
  });
  const account = await ensureActiveAccountForUser(user._id);
  return { user, account, userId: user._id, accountId: account._id };
}

async function createInstrument(symbol, options = {}) {
  return Instrument.create({
    symbol,
    name: `${symbol} Test Limited`,
    exchange: options.exchange ?? "NSE",
    type: options.type ?? "EQUITY",
    currency: "INR",
    basePrice: options.basePrice ?? 100,
    tickSize: options.tickSize ?? 0.05,
    lotSize: 1,
    status: options.status ?? "ACTIVE",
  });
}

async function fundsFor(accountId) {
  return Fund.findOne({ accountId }).lean();
}

function assertServiceCode(promise, expectedCode) {
  return assert.rejects(promise, (error) => {
    assert.ok(error instanceof TradingServiceError);
    assert.equal(error.code, expectedCode);
    return true;
  });
}

test("session boundary rejects missing, forged, expired tokens and a missing JWT secret", async () => {
  const userId = new Types.ObjectId().toString();
  const token = signSessionToken(userId);

  assert.equal(verifySessionToken(token)?.userId, userId);
  assert.equal(verifySessionToken(token)?.exp - verifySessionToken(token)?.iat, SESSION_MAX_AGE_SECONDS);

  assert.equal(getSessionFromCookieValue(), null);
  await assert.rejects(resolveAuthenticatedAccount(null), AuthenticationError);

  const tamperedToken = token.replace(/.$/, token.endsWith("a") ? "b" : "a");
  assert.equal(verifySessionToken(tamperedToken), null);
  await assert.rejects(resolveAuthenticatedAccount(getSessionFromCookieValue(tamperedToken)), AuthenticationError);

  const expiredToken = jwt.sign(
    { userId, iat: 1, exp: 2 },
    process.env.JWT_SECRET,
    { algorithm: "HS256", noTimestamp: true }
  );
  assert.equal(verifySessionToken(expiredToken), null);
  await assert.rejects(resolveAuthenticatedAccount(getSessionFromCookieValue(expiredToken)), AuthenticationError);

  delete process.env.JWT_SECRET;
  assert.throws(() => signSessionToken(userId), MissingJwtSecretError);
  assert.throws(() => verifySessionToken(token), MissingJwtSecretError);
  assert.throws(() => getSessionFromCookieValue(token), MissingJwtSecretError);
});

test("valid session resolves its User and active Account with the opening cash ledger", async () => {
  const { user, account } = await createUserAccount("auth");
  const token = signSessionToken(user._id.toString());
  const session = verifySessionToken(token);
  assert.ok(session);

  const authenticated = await resolveAuthenticatedAccount(session);
  assert.equal(authenticated.userId.toString(), user._id.toString());
  assert.equal(authenticated.accountId.toString(), account._id.toString());
  assert.equal(authenticated.account.status, "ACTIVE");

  const fund = await Fund.findOne({ accountId: account._id }).lean();
  const openingEntry = await LedgerEntry.findOne({ accountId: account._id }).lean();
  assert.equal(fund?.availableCash, STARTING_PAPER_CASH);
  assert.equal(fund?.availableMargin, STARTING_PAPER_CASH);
  assert.equal(openingEntry?.type, "DEPOSIT");
  assert.equal(openingEntry?.amount, 150_000);
});

test("database-backed account resolution fails closed for missing users and database failures", async () => {
  const missingUserSession = verifySessionToken(signSessionToken(new Types.ObjectId().toString()));
  assert.ok(missingUserSession);
  await assert.rejects(resolveAuthenticatedAccount(missingUserSession), AuthenticationError);

  const originalFindById = User.findById;
  const originalConsoleError = console.error;
  let loggedMessage;
  User.findById = () => {
    throw new Error("private database detail");
  };
  console.error = (...args) => {
    loggedMessage = args;
  };
  try {
    await assert.rejects(resolveAuthenticatedAccount(missingUserSession), AuthenticationServiceError);
  } finally {
    User.findById = originalFindById;
    console.error = originalConsoleError;
  }
  assert.deepEqual(loggedMessage, ["Authenticated account lookup failed."]);
});

test("Account services isolate all portfolio records and reject cross-account order changes", async () => {
  const accountA = await createUserAccount("owner-a");
  const accountB = await createUserAccount("owner-b");
  const tcs = await createInstrument("TCS");
  const infy = await createInstrument("INFY", { basePrice: 200 });
  const market = providerFor(quoteFor(tcs, 100), quoteFor(infy, 200));

  const buyA = await placeOrder(accountA.accountId, placeInput("TCS"), { marketData: market });
  const buyB = await placeOrder(accountB.accountId, placeInput("INFY", { quantity: 2, product: "MIS" }), { marketData: market });
  assert.equal(buyA.order?.status, "FILLED");
  assert.equal(buyB.order?.status, "FILLED");

  const openOrderA = await placeOrder(
    accountA.accountId,
    placeInput("TCS", { orderType: "LIMIT", limitPrice: 90 }),
    { marketData: market }
  );
  assert.equal(openOrderA.order?.status, "OPEN");

  await Watchlist.create({ accountId: accountA.accountId, instrumentIds: [tcs._id] });
  await Watchlist.create({ accountId: accountB.accountId, instrumentIds: [infy._id] });

  await assertServiceCode(cancelOrder(accountB.accountId, { orderId: openOrderA.order.id }), "ORDER_NOT_FOUND");
  await assertServiceCode(
    modifyOrder(accountB.accountId, openOrderA.order.id, { limitPrice: 95 }, { marketData: market }),
    "ORDER_NOT_FOUND"
  );

  assert.equal((await Order.findById(openOrderA.order.id)).status, "OPEN");
  assert.deepEqual((await getAccountHoldings(accountA.accountId)).map((row) => row.symbol), ["TCS"]);
  assert.deepEqual(await getAccountHoldings(accountB.accountId), []);
  assert.deepEqual((await getAccountPositions(accountA.accountId)).map((row) => row.symbol), []);
  assert.deepEqual((await getAccountPositions(accountB.accountId)).map((row) => row.symbol), ["INFY"]);
  assert.deepEqual((await getAccountOrdersAndExecutions(accountA.accountId)).historyOrders.map((row) => row.symbol), ["TCS"]);
  assert.equal((await getAccountOrdersAndExecutions(accountA.accountId)).openOrders.length, 1);
  assert.deepEqual((await getAccountOrdersAndExecutions(accountB.accountId)).historyOrders.map((row) => row.symbol), ["INFY"]);
  assert.deepEqual((await getAccountWatchlist(accountA.accountId)).map((row) => row.symbol), ["TCS"]);
  assert.deepEqual((await getAccountWatchlist(accountB.accountId)).map((row) => row.symbol), ["INFY"]);

  const ledgerA = await getAccountFundsAndLedger(accountA.accountId);
  const ledgerB = await getAccountFundsAndLedger(accountB.accountId);
  assert.ok(ledgerA.ledger.every((entry) => !entry.description.includes("INFY")));
  assert.ok(ledgerB.ledger.every((entry) => !entry.description.includes("TCS")));
  assert.equal(ledgerA.fund?.availableCash, 149_809.92);
  assert.equal(ledgerB.fund?.availableCash, 149_599.84);
  assert.equal((await Execution.countDocuments({ accountId: accountA.accountId })), 1);
  assert.equal((await Execution.countDocuments({ accountId: accountB.accountId })), 1);
  assert.equal((await getDashboardSummary(accountA.accountId)).openOrderCount, 1);
  assert.equal((await getDashboardSummary(accountB.accountId)).openOrderCount, 0);
  assert.equal((await fundsFor(accountB.accountId)).accountId.toString(), accountB.accountId.toString());
});

test("pre-trade validation rejects bad quantities and unavailable or unticked instruments", async () => {
  const { accountId } = await createUserAccount("validation");
  const active = await createInstrument("TCS");
  await createInstrument("HALTED", { status: "HALTED" });
  await createInstrument("NIFTY 50", { type: "INDEX" });
  const market = providerFor(quoteFor(active, 100));

  for (const quantity of [0, -5, 1.5]) {
    await assert.rejects(
      placeOrder(accountId, placeInput("TCS", { quantity }), { marketData: market }),
      TradingValidationError
    );
  }
  for (const symbol of ["HALTED", "UNKNOWN", "NIFTY 50"]) {
    await assert.rejects(
      placeOrder(accountId, placeInput(symbol), { marketData: market }),
      TradingValidationError
    );
  }
  await assert.rejects(
    placeOrder(accountId, placeInput("TCS", { orderType: "LIMIT", limitPrice: 100.03 }), { marketData: market }),
    TradingValidationError
  );
  assert.equal(await Order.countDocuments({ accountId }), 0);
  assert.equal(await LedgerEntry.countDocuments({ accountId }), 1);
});

test("underfunded buys and insufficient sells reject without financial or inventory changes", async () => {
  const { accountId } = await createUserAccount("risk");
  const tcs = await createInstrument("TCS");
  const market = providerFor(quoteFor(tcs, 100));
  await Fund.updateOne({ accountId }, { $set: { availableCash: 10, availableMargin: 10 } });
  const fundBeforeRejectedBuy = await fundsFor(accountId);
  const ledgerCountBeforeRejectedBuy = await LedgerEntry.countDocuments({ accountId });

  const rejectedBuy = await placeOrder(accountId, placeInput("TCS", { quantity: 2 }), { marketData: market });
  assert.equal(rejectedBuy.success, false);
  assert.equal(rejectedBuy.order?.status, "REJECTED");
  assert.equal((await Order.findById(rejectedBuy.order.id)).rejectionReason, "INSUFFICIENT_FUNDS");
  assert.deepEqual(await fundsFor(accountId), fundBeforeRejectedBuy);
  assert.equal(await LedgerEntry.countDocuments({ accountId }), ledgerCountBeforeRejectedBuy);
  assert.equal(await Holding.countDocuments({ accountId }), 0);
  assert.equal(await Position.countDocuments({ accountId }), 0);
  assert.equal(await Execution.countDocuments({ accountId }), 0);

  const rejectedSell = await placeOrder(
    accountId,
    placeInput("TCS", { side: "SELL", quantity: 1 }),
    { marketData: market }
  );
  assert.equal(rejectedSell.success, false);
  assert.equal(rejectedSell.order?.status, "REJECTED");
  assert.equal((await Order.findById(rejectedSell.order.id)).rejectionReason, "INSUFFICIENT_QUANTITY");
  assert.equal(await LedgerEntry.countDocuments({ accountId }), ledgerCountBeforeRejectedBuy);
  assert.equal(await Holding.countDocuments({ accountId }), 0);

  await Fund.updateOne({ accountId }, { $set: { availableCash: 150_000, availableMargin: 150_000 } });
  await placeOrder(accountId, placeInput("TCS", { quantity: 1 }), { marketData: market });
  const fundBeforeOversell = await fundsFor(accountId);
  const ledgerCountBeforeOversell = await LedgerEntry.countDocuments({ accountId });
  const rejectedOversell = await placeOrder(
    accountId,
    placeInput("TCS", { side: "SELL", quantity: 2 }),
    { marketData: market }
  );
  assert.equal(rejectedOversell.order?.status, "REJECTED");
  assert.equal((await Order.findById(rejectedOversell.order.id)).rejectionReason, "INSUFFICIENT_QUANTITY");
  assert.deepEqual(await fundsFor(accountId), fundBeforeOversell);
  assert.equal(await LedgerEntry.countDocuments({ accountId }), ledgerCountBeforeOversell);
  assert.equal((await Holding.findOne({ accountId })).quantity, 1);
});

test("market CNC and MIS fills use server quotes and keep exact fees, average cost, and P&L", async () => {
  const { accountId } = await createUserAccount("fills");
  const tcs = await createInstrument("TCS");
  const market = providerFor(quoteFor(tcs, 100));

  const cncBuyOne = await placeOrder(
    accountId,
    placeInput("TCS", { quantity: 2, product: "CNC", price: 0.01 }),
    { marketData: market }
  );
  assert.equal(cncBuyOne.execution.price, 100);
  assert.equal(cncBuyOne.execution.fees, calculateTradeFees(200));
  assert.equal(cncBuyOne.execution.fees, 0.08);

  market.setQuote(quoteFor(tcs, 110));
  const cncBuyTwo = await placeOrder(
    accountId,
    placeInput("TCS", { quantity: 1, product: "CNC" }),
    { marketData: market }
  );
  assert.equal(cncBuyTwo.execution.price, 110);
  assert.equal(cncBuyTwo.order.status, "FILLED");

  market.setQuote(quoteFor(tcs, 120));
  const cncSell = await placeOrder(
    accountId,
    placeInput("TCS", { side: "SELL", quantity: 1, product: "CNC" }),
    { marketData: market }
  );
  assert.equal(cncSell.execution.price, 120);
  assert.equal(cncSell.execution.fees, 0.05);

  market.setQuote(quoteFor(tcs, 100));
  const misBuy = await placeOrder(
    accountId,
    placeInput("TCS", { quantity: 2, product: "MIS" }),
    { marketData: market }
  );
  assert.equal(misBuy.execution.price, 100);
  market.setQuote(quoteFor(tcs, 120));
  const misSell = await placeOrder(
    accountId,
    placeInput("TCS", { side: "SELL", quantity: 1, product: "MIS" }),
    { marketData: market }
  );
  assert.equal(misSell.execution.price, 120);
  assert.equal(misSell.execution.fees, 0.05);

  const holding = await Holding.findOne({ accountId }).lean();
  const position = await Position.findOne({ accountId, product: "MIS" }).lean();
  const fund = await fundsFor(accountId);
  assert.equal(holding.quantity, 2);
  assert.equal(holding.averageCost, 103.33);
  assert.equal(holding.realizedPnL, 16.67);
  assert.equal(position.quantity, 1);
  assert.equal(position.averagePrice, 100);
  assert.equal(position.realizedPnL, 20);
  assert.equal(fund.availableCash, 149_729.70);
  assert.equal(fund.availableMargin, 149_729.70);
  assert.equal(fund.usedMargin, 0);
  assert.equal(fund.realizedPnL, 36.67);
  assert.equal(fund.charges, 0.30);
  assert.equal(await Execution.countDocuments({ accountId }), 5);
});

test("resting limit buys hold and release cash; resting sells reserve inventory", async () => {
  const { accountId } = await createUserAccount("reservations");
  const tcs = await createInstrument("TCS");
  const market = providerFor(quoteFor(tcs, 100));

  const buy = await placeOrder(
    accountId,
    placeInput("TCS", { orderType: "LIMIT", limitPrice: 90, quantity: 2 }),
    { marketData: market }
  );
  assert.equal(buy.order.status, "OPEN");
  assert.equal((await fundsFor(accountId)).availableCash, 149_819.93);
  assert.equal((await fundsFor(accountId)).usedMargin, 180.07);
  assert.equal((await Order.findById(buy.order.id)).reservedAmount, 180.07);

  const cancelledBuy = await cancelOrder(accountId, { orderId: buy.order.id });
  assert.equal(cancelledBuy.order.status, "CANCELLED");
  assert.equal((await fundsFor(accountId)).availableCash, 150_000);
  assert.equal((await fundsFor(accountId)).usedMargin, 0);
  assertServiceCode(cancelOrder(accountId, { orderId: buy.order.id }), "ORDER_NOT_FOUND");

  await placeOrder(accountId, placeInput("TCS", { quantity: 3 }), { marketData: market });
  const sell = await placeOrder(
    accountId,
    placeInput("TCS", { side: "SELL", quantity: 2, orderType: "LIMIT", limitPrice: 110 }),
    { marketData: market }
  );
  assert.equal(sell.order.status, "OPEN");
  assert.equal((await Holding.findOne({ accountId })).reservedQuantity, 2);

  const blockedSecondSell = await placeOrder(
    accountId,
    placeInput("TCS", { side: "SELL", quantity: 2 }),
    { marketData: market }
  );
  assert.equal(blockedSecondSell.order.status, "REJECTED");
  assert.equal((await Order.findById(blockedSecondSell.order.id)).rejectionReason, "INSUFFICIENT_QUANTITY");

  await cancelOrder(accountId, { orderId: sell.order.id });
  assert.equal((await Holding.findOne({ accountId })).reservedQuantity, 0);
  assertServiceCode(cancelOrder(accountId, { orderId: sell.order.id }), "ORDER_NOT_FOUND");
});

test("limit order modification adjusts a cash hold and fills when marketable", async () => {
  const { accountId } = await createUserAccount("modify");
  const tcs = await createInstrument("TCS");
  const market = providerFor(quoteFor(tcs, 100));
  const resting = await placeOrder(
    accountId,
    placeInput("TCS", { orderType: "LIMIT", limitPrice: 90, quantity: 2 }),
    { marketData: market }
  );

  const increased = await modifyOrder(
    accountId,
    resting.order.id,
    { quantity: 3, limitPrice: 92 },
    { marketData: market }
  );
  assert.equal(increased.order.status, "OPEN");
  assert.equal((await Order.findById(resting.order.id)).reservedAmount, 276.11);
  assert.equal((await fundsFor(accountId)).usedMargin, 276.11);
  assert.equal((await fundsFor(accountId)).availableCash, 149_723.89);

  const filled = await modifyOrder(
    accountId,
    resting.order.id,
    { limitPrice: 100 },
    { marketData: market }
  );
  assert.equal(filled.order.status, "FILLED");
  assert.equal(filled.execution.price, 100);
  assert.equal(filled.execution.quantity, 3);
  assert.equal(filled.execution.fees, 0.12);
  assert.equal((await fundsFor(accountId)).usedMargin, 0);
  assert.equal((await fundsFor(accountId)).availableCash, 149_699.88);
  assert.equal((await Holding.findOne({ accountId })).quantity, 3);
});

test("ledger and balances reconcile after deposits, trades, reservations, partial and full closes", async () => {
  const { accountId } = await createUserAccount("reconcile");
  const tcs = await createInstrument("TCS");
  const market = providerFor(quoteFor(tcs, 100));
  await depositFunds(accountId, 10_000);
  await withdrawFunds(accountId, 5_000);

  await placeOrder(accountId, placeInput("TCS", { quantity: 3, product: "CNC" }), { marketData: market });
  await placeOrder(accountId, placeInput("TCS", { quantity: 2, product: "MIS" }), { marketData: market });
  const restingBuy = await placeOrder(
    accountId,
    placeInput("TCS", { orderType: "LIMIT", limitPrice: 90, quantity: 2 }),
    { marketData: market }
  );
  await cancelOrder(accountId, { orderId: restingBuy.order.id });

  market.setQuote(quoteFor(tcs, 120));
  await placeOrder(accountId, placeInput("TCS", { side: "SELL", quantity: 1, product: "CNC" }), { marketData: market });
  await placeOrder(accountId, placeInput("TCS", { side: "SELL", quantity: 2, product: "CNC" }), { marketData: market });
  await placeOrder(accountId, placeInput("TCS", { side: "SELL", quantity: 1, product: "MIS" }), { marketData: market });
  await placeOrder(accountId, placeInput("TCS", { side: "SELL", quantity: 1, product: "MIS" }), { marketData: market });

  const fund = await fundsFor(accountId);
  const entries = await LedgerEntry.find({ accountId }).lean();
  const fundsAndLedger = await getAccountFundsAndLedger(accountId, 200);
  assert.equal(fund.availableCash, 155_099.55);
  assert.equal(fund.usedMargin, 0);
  assert.equal(fund.realizedPnL, 100);
  assert.equal(fund.charges, 0.45);
  assert.equal(fundsAndLedger.reconciliation.ledgerAvailableCash, fund.availableCash);
  assert.equal(fundsAndLedger.reconciliation.cashDifference, 0);
  assert.equal(fundsAndLedger.reconciliation.ledgerUsedMargin, fund.usedMargin);
  assert.equal(fundsAndLedger.reconciliation.usedMarginDifference, 0);
  assert.equal(entries.filter((entry) => entry.type === "ORDER_HOLD").length, 1);
  assert.equal(entries.filter((entry) => entry.type === "ORDER_RELEASE").length, 1);

  const orders = await Order.find({ accountId }).lean();
  const executions = await Execution.find({ accountId }).lean();
  const ordersById = new Map(orders.map((order) => [order._id.toString(), order]));
  let replayedRealizedPnL = 0;
  for (const product of ["CNC", "MIS"]) {
    const productExecutions = executions
      .filter((execution) => ordersById.get(execution.orderId.toString())?.product === product)
      .sort((left, right) => left.executedAt - right.executedAt);
    let quantity = 0;
    let averageCost = 0;
    for (const execution of productExecutions) {
      if (execution.side === "BUY") {
        averageCost = quantity === 0
          ? execution.price
          : Math.round(((quantity * averageCost + execution.quantity * execution.price) / (quantity + execution.quantity)) * 100) / 100;
        quantity += execution.quantity;
      } else {
        replayedRealizedPnL += Math.round((execution.price - averageCost) * execution.quantity * 100) / 100;
        quantity -= execution.quantity;
      }
    }
    const inventory = product === "CNC"
      ? await Holding.findOne({ accountId, instrumentId: tcs._id }).lean()
      : await Position.findOne({ accountId, instrumentId: tcs._id, product }).lean();
    assert.equal(quantity, inventory?.quantity ?? 0);
    assert.equal(inventory, null);
  }
  assert.equal(replayedRealizedPnL, fund.realizedPnL);
  assert.equal(await Execution.countDocuments({ accountId }), 6);

  const existingEntry = await LedgerEntry.findOne({ accountId });
  existingEntry.description = "attempted rewrite";
  await assert.rejects(existingEntry.save(), /Ledger entries are append-only\./);
  await assert.rejects(
    LedgerEntry.updateOne({ _id: existingEntry._id }, { $set: { description: "attempted rewrite" } }),
    /Ledger entries are append-only\./
  );
  await assert.rejects(
    LedgerEntry.findOneAndUpdate({ _id: existingEntry._id }, { $set: { description: "attempted rewrite" } }),
    /Ledger entries are append-only\./
  );
  await assert.rejects(existingEntry.deleteOne(), /Ledger entries are append-only\./);
  await assert.rejects(LedgerEntry.deleteMany({ accountId }), /Ledger entries are append-only\./);
  assert.equal(await LedgerEntry.countDocuments({ accountId }), entries.length);
});

test("the isolated test database exercises MongoDB replica-set transactions", async () => {
  const { accountId } = await createUserAccount("transactions");
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  assert.equal(typeof hello.setName, "string");

  const originalCash = (await fundsFor(accountId)).availableCash;
  await assert.rejects(
    runInTransaction(async (session) => {
      await Fund.updateOne(
        { accountId },
        { $inc: { availableCash: -1_000 } },
        session ? { session } : {}
      );
      throw new Error("force transaction rollback");
    }),
    /force transaction rollback/
  );
  assert.equal((await fundsFor(accountId)).availableCash, originalCash);
});
