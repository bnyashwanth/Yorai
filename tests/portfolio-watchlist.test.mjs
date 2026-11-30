import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateAssetValuation,
  calculatePortfolioMetrics,
  formatPnlPercent,
} from "../lib/portfolio/valuation.ts";
import { reconstructClosedMisPositions } from "../lib/portfolio/position-history.ts";
import {
  normalizeWatchlistSymbols,
  WatchlistValidationError,
} from "../lib/watchlist/validation.ts";

test("portfolio valuation computes market value, unrealized P&L, and percent", () => {
  assert.deepEqual(
    calculateAssetValuation({
      quantity: 3,
      averageCost: 100,
      lastPrice: 110,
      reservedQuantity: 1,
    }),
    {
      marketValue: 330,
      unrealizedPnL: 30,
      pnlPercent: 10,
      reservedQuantity: 1,
    }
  );

  assert.equal(formatPnlPercent(10), "+10.00%");
  assert.equal(formatPnlPercent(-2.5), "-2.50%");
  assert.equal(formatPnlPercent(0), "+0.00%");
});

test("portfolio metrics combine CNC investment and open MIS unrealized P&L", () => {
  assert.deepEqual(
    calculatePortfolioMetrics(
      [
        { quantity: 2, averageCost: 100, lastPrice: 110 },
        { quantity: 1, averageCost: 50, lastPrice: 45 },
      ],
      [
        { quantity: 3, averageCost: 20, lastPrice: 22 },
        { quantity: 0, averageCost: 10, lastPrice: 15 },
      ]
    ),
    {
      totalInvested: 250,
      currentHoldingsValue: 265,
      holdingsUnrealizedPnL: 15,
      positionsUnrealizedPnL: 6,
      unrealizedPnL: 21,
    }
  );
});

test("empty portfolio metrics stay at zero", () => {
  assert.deepEqual(calculatePortfolioMetrics([], []), {
    totalInvested: 0,
    currentHoldingsValue: 0,
    holdingsUnrealizedPnL: 0,
    positionsUnrealizedPnL: 0,
    unrealizedPnL: 0,
  });
});

test("closed MIS position history reconstructs realized P&L from fills", () => {
  assert.deepEqual(
    reconstructClosedMisPositions([
      { symbol: "INFY", side: "BUY", quantity: 2, price: 100, executedAt: "2026-12-01T10:00:00.000Z" },
      { symbol: "INFY", side: "BUY", quantity: 1, price: 110, executedAt: "2026-12-01T10:01:00.000Z" },
      { symbol: "INFY", side: "SELL", quantity: 3, price: 120, executedAt: "2026-12-01T10:02:00.000Z" },
    ]),
    [
      {
        id: "INFY:1",
        symbol: "INFY",
        quantity: 0,
        averageCost: 103.33,
        lastPrice: 120,
        realizedPnL: 50.01,
        openedAt: "2026-12-01T10:00:00.000Z",
        closedAt: "2026-12-01T10:02:00.000Z",
        status: "CLOSED",
      },
    ]
  );
});

test("watchlist symbols normalize and deduplicate case-insensitively", () => {
  assert.deepEqual(normalizeWatchlistSymbols([" tcs ", "INFY", "TCS", "nifty 50"]), [
    "TCS",
    "INFY",
    "NIFTY 50",
  ]);
});

test("watchlist symbol validation rejects invalid entries and oversized lists", () => {
  assert.throws(() => normalizeWatchlistSymbols(["***"]), WatchlistValidationError);
  assert.throws(() => normalizeWatchlistSymbols(["  "]), WatchlistValidationError);
  assert.throws(
    () => normalizeWatchlistSymbols(Array.from({ length: 251 }, (_, index) => `S${index}`)),
    WatchlistValidationError
  );
});
