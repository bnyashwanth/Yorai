import { calculateRealizedPnL, calculateWeightedAverageCost } from "../trading/accounting.ts";
import { roundMoney } from "../trading/money.ts";

export type MisExecutionEvent = {
  symbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  price: number;
  executedAt: string | Date;
};

export type ClosedMisPosition = {
  id: string;
  symbol: string;
  quantity: 0;
  averageCost: number;
  lastPrice: number;
  realizedPnL: number;
  openedAt: string;
  closedAt: string;
  status: "CLOSED";
};

type OpenCycle = {
  symbol: string;
  quantity: number;
  averageCost: number;
  realizedPnL: number;
  openedAt: string;
  lastPrice: number;
  cycleNumber: number;
};

function timestamp(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) {
    throw new RangeError("A valid execution timestamp is required.");
  }
  return date.toISOString();
}

export function reconstructClosedMisPositions(
  events: readonly MisExecutionEvent[]
): ClosedMisPosition[] {
  const orderedEvents = events
    .map((event, index) => ({ event, index, time: timestamp(event.executedAt) }))
    .sort((left, right) => left.time.localeCompare(right.time) || left.index - right.index);
  const openCycles = new Map<string, OpenCycle>();
  const nextCycleNumber = new Map<string, number>();
  const closed: ClosedMisPosition[] = [];

  for (const { event, time } of orderedEvents) {
    const symbol = event.symbol.trim().toUpperCase();
    if (
      !symbol ||
      !Number.isSafeInteger(event.quantity) ||
      event.quantity <= 0 ||
      !Number.isFinite(event.price) ||
      event.price <= 0
    ) {
      continue;
    }

    const current = openCycles.get(symbol);
    if (event.side === "BUY") {
      const cycleNumber = current?.cycleNumber ?? (nextCycleNumber.get(symbol) ?? 0) + 1;
      openCycles.set(symbol, {
        symbol,
        quantity: (current?.quantity ?? 0) + event.quantity,
        averageCost: calculateWeightedAverageCost(
          current?.quantity ?? 0,
          current?.averageCost ?? 0,
          event.quantity,
          event.price
        ),
        realizedPnL: current?.realizedPnL ?? 0,
        openedAt: current?.openedAt ?? time,
        lastPrice: event.price,
        cycleNumber,
      });
      continue;
    }

    if (!current || current.quantity === 0) continue;
    const soldQuantity = Math.min(current.quantity, event.quantity);
    const realizedPnL = calculateRealizedPnL(event.price, current.averageCost, soldQuantity);
    const remainingQuantity = current.quantity - soldQuantity;
    const accumulatedPnL = roundMoney(current.realizedPnL + realizedPnL);

    if (remainingQuantity === 0) {
      closed.push({
        id: `${symbol}:${current.cycleNumber}`,
        symbol,
        quantity: 0,
        averageCost: current.averageCost,
        lastPrice: event.price,
        realizedPnL: accumulatedPnL,
        openedAt: current.openedAt,
        closedAt: time,
        status: "CLOSED",
      });
      openCycles.delete(symbol);
      nextCycleNumber.set(symbol, current.cycleNumber);
      continue;
    }

    openCycles.set(symbol, {
      ...current,
      quantity: remainingQuantity,
      realizedPnL: accumulatedPnL,
      lastPrice: event.price,
    });
  }

  return closed.sort((left, right) => right.closedAt.localeCompare(left.closedAt));
}
