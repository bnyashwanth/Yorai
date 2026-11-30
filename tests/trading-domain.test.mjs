import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateTradeFees,
  isPriceAlignedToTick,
  roundMoney,
} from "../lib/trading/money.ts";
import {
  buildLedgerEntry,
  calculateRealizedPnL,
  calculateReservedAmount,
  calculateWeightedAverageCost,
  CASH_IMPACTING_LEDGER_TYPES,
  reconcileAvailableCash,
  reconcileUsedMargin,
} from "../lib/trading/accounting.ts";
import {
  TradingValidationError,
  validateCancelOrderInput,
  validateFundAmount,
  validateModifyOrderInput,
  validatePlaceOrderInput,
} from "../lib/trading/validation.ts";

const instrument = {
  id: "507f1f77bcf86cd799439011",
  symbol: "TCS",
  exchange: "NSE",
  type: "EQUITY",
  status: "ACTIVE",
  tickSize: 0.05,
  lotSize: 1,
};

test("money rounds to paise and checks instrument tick alignment", () => {
  assert.equal(roundMoney(1.005), 1.01);
  assert.equal(roundMoney(-1.005), -1.01);
  assert.equal(isPriceAlignedToTick(100.1, 0.05), true);
  assert.equal(isPriceAlignedToTick(100.11, 0.05), false);
});

test("simulated trade fees are deterministic, rounded, and zero for zero notional", () => {
  assert.equal(calculateTradeFees(0), 0);
  assert.equal(calculateTradeFees(1_000), 0.4);
  assert.equal(calculateTradeFees(100_000), 30);
});

test("accounting math calculates weighted cost, signed realized P&L, and reserve", () => {
  assert.equal(calculateWeightedAverageCost(3, 100, 2, 110), 104);
  assert.equal(calculateRealizedPnL(115.25, 104, 3), 33.75);
  assert.equal(calculateRealizedPnL(95, 104, 2), -18);
  assert.equal(calculateReservedAmount(100, 2, 0.4), 200.4);
});

test("ledger builders apply signed cash conventions and reconcile balances", () => {
  const entries = [
    buildLedgerEntry({ type: "DEPOSIT", amount: 1_000 }),
    buildLedgerEntry({ type: "WITHDRAWAL", amount: 10 }),
    buildLedgerEntry({ type: "ORDER_HOLD", amount: 200 }),
    buildLedgerEntry({ type: "ORDER_HOLD", amount: 50 }),
    buildLedgerEntry({ type: "ORDER_RELEASE", amount: 200 }),
    buildLedgerEntry({ type: "TRADE_DEBIT", amount: 99 }),
    buildLedgerEntry({ type: "FEE", amount: 1 }),
    buildLedgerEntry({ type: "TRADE_CREDIT", amount: 50 }),
    buildLedgerEntry({ type: "ADJUSTMENT", amount: -5 }),
    buildLedgerEntry({ type: "REALIZED_PNL", amount: 20 }),
  ];

  assert.deepEqual(
    entries.map(({ type, amount }) => [type, amount]),
    [
      ["DEPOSIT", 1_000],
      ["WITHDRAWAL", -10],
      ["ORDER_HOLD", -200],
      ["ORDER_HOLD", -50],
      ["ORDER_RELEASE", 200],
      ["TRADE_DEBIT", -99],
      ["FEE", -1],
      ["TRADE_CREDIT", 50],
      ["ADJUSTMENT", -5],
      ["REALIZED_PNL", 20],
    ]
  );
  assert.equal(reconcileAvailableCash(entries), 885);
  assert.equal(reconcileUsedMargin(entries), 50);
  assert.ok(CASH_IMPACTING_LEDGER_TYPES.includes("TRADE_CREDIT"));
  assert.ok(!CASH_IMPACTING_LEDGER_TYPES.includes("REALIZED_PNL"));
});

test("place order validation normalizes valid input and rejects unsafe orders", () => {
  assert.deepEqual(
    validatePlaceOrderInput(
      {
        symbol: " tcs ",
        side: "BUY",
        quantity: 2,
        orderType: "LIMIT",
        limitPrice: 100.1,
        product: "CNC",
        exchange: "NSE",
      },
      instrument
    ),
    {
      symbol: "TCS",
      side: "BUY",
      quantity: 2,
      orderType: "LIMIT",
      limitPrice: 100.1,
      product: "CNC",
      exchange: "NSE",
    }
  );

  for (const [input, resolvedInstrument] of [
    [{ symbol: "TCS", side: "SHORT", quantity: 1, product: "CNC", orderType: "MARKET" }, instrument],
    [{ symbol: "TCS", side: "BUY", quantity: 1.5, product: "CNC", orderType: "MARKET" }, instrument],
    [{ symbol: "TCS", side: "BUY", quantity: 1, product: "CNC", orderType: "LIMIT", limitPrice: 100.11 }, instrument],
    [{ symbol: "NIFTY 50", side: "BUY", quantity: 1, product: "CNC", orderType: "MARKET" }, { ...instrument, symbol: "NIFTY 50", type: "INDEX" }],
    [{ symbol: "TCS", side: "BUY", quantity: 1, product: "CNC", orderType: "MARKET" }, { ...instrument, status: "HALTED" }],
  ]) {
    assert.throws(
      () => validatePlaceOrderInput(input, resolvedInstrument),
      TradingValidationError
    );
  }
});

test("cancel, modify, and funds validators reject malformed requests", () => {
  assert.throws(() => validateCancelOrderInput({ orderId: "bad" }), TradingValidationError);
  assert.throws(() => validateModifyOrderInput({ orderId: "507f1f77bcf86cd799439011" }, instrument), TradingValidationError);
  assert.throws(() => validateModifyOrderInput({ orderId: "507f1f77bcf86cd799439011", limitPrice: 100.11 }, instrument), TradingValidationError);
  assert.throws(() => validateFundAmount(Number.NaN), TradingValidationError);
  assert.throws(() => validateFundAmount(0), TradingValidationError);
  assert.throws(() => validateFundAmount(10_000_001), TradingValidationError);
  assert.equal(validateFundAmount(250), 250);
});
