import { roundMoney } from "../trading/money.ts";

export type AssetValuationInput = {
  quantity: number;
  averageCost: number;
  lastPrice: number;
  reservedQuantity?: number;
};

export type AssetValuation = {
  marketValue: number;
  unrealizedPnL: number;
  pnlPercent: number;
  reservedQuantity: number;
};

export type PortfolioMetrics = {
  totalInvested: number;
  currentHoldingsValue: number;
  holdingsUnrealizedPnL: number;
  positionsUnrealizedPnL: number;
  unrealizedPnL: number;
};

function assertValuationInput(input: AssetValuationInput): void {
  if (
    !Number.isFinite(input.quantity) ||
    input.quantity < 0 ||
    !Number.isFinite(input.averageCost) ||
    input.averageCost < 0 ||
    !Number.isFinite(input.lastPrice) ||
    input.lastPrice < 0 ||
    (input.reservedQuantity !== undefined &&
      (!Number.isFinite(input.reservedQuantity) || input.reservedQuantity < 0))
  ) {
    throw new RangeError("Portfolio valuation requires finite non-negative values.");
  }
}

export function calculateAssetValuation(input: AssetValuationInput): AssetValuation {
  assertValuationInput(input);
  const unrealizedPnL = roundMoney((input.lastPrice - input.averageCost) * input.quantity);
  return {
    marketValue: roundMoney(input.lastPrice * input.quantity),
    unrealizedPnL,
    pnlPercent:
      input.averageCost > 0
        ? Number((((input.lastPrice - input.averageCost) / input.averageCost) * 100).toFixed(2))
        : 0,
    reservedQuantity: Math.min(input.quantity, input.reservedQuantity ?? 0),
  };
}

export function formatPnlPercent(value: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError("A finite percentage is required.");
  }

  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

export function calculatePortfolioMetrics(
  holdings: readonly AssetValuationInput[],
  positions: readonly AssetValuationInput[]
): PortfolioMetrics {
  const holdingValues = holdings.map((holding) => {
    assertValuationInput(holding);
    return {
      invested: roundMoney(holding.averageCost * holding.quantity),
      ...calculateAssetValuation(holding),
    };
  });
  const positionValues = positions.map((position) => calculateAssetValuation(position));
  const totalInvested = roundMoney(
    holdingValues.reduce((sum, holding) => sum + holding.invested, 0)
  );
  const currentHoldingsValue = roundMoney(
    holdingValues.reduce((sum, holding) => sum + holding.marketValue, 0)
  );
  const holdingsUnrealizedPnL = roundMoney(
    holdingValues.reduce((sum, holding) => sum + holding.unrealizedPnL, 0)
  );
  const positionsUnrealizedPnL = roundMoney(
    positionValues.reduce((sum, position) => sum + position.unrealizedPnL, 0)
  );

  return {
    totalInvested,
    currentHoldingsValue,
    holdingsUnrealizedPnL,
    positionsUnrealizedPnL,
    unrealizedPnL: roundMoney(holdingsUnrealizedPnL + positionsUnrealizedPnL),
  };
}
