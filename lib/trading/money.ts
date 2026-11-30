const PAISE_PER_RUPEE = 100;

function toPaise(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new RangeError("A finite INR amount is required.");
  }

  const absolutePaise = Math.round((Math.abs(amount) + Number.EPSILON) * PAISE_PER_RUPEE);

  if (!Number.isSafeInteger(absolutePaise)) {
    throw new RangeError("The INR amount exceeds the supported precision.");
  }

  return Math.sign(amount) * absolutePaise;
}

function fromPaise(paise: number): number {
  return Number((paise / PAISE_PER_RUPEE).toFixed(2));
}

export function roundMoney(amount: number): number {
  return fromPaise(toPaise(amount));
}

export function roundedMoneyDeltaPipeline(deltas: Record<string, number>) {
  const $set = Object.fromEntries(
    Object.entries(deltas).map(([field, delta]) => [
      field,
      { $round: [{ $add: [`$${field}`, delta] }, 2] },
    ])
  );

  return [{ $set }];
}

export function isPriceAlignedToTick(price: number, tickSize: number): boolean {
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(tickSize) || tickSize <= 0) {
    return false;
  }

  const tickCount = price / tickSize;
  return Math.abs(tickCount - Math.round(tickCount)) <= 1e-8;
}

/** Simulated brokerage (0.03%, capped at ₹20) plus a 0.01% statutory estimate. */
export function calculateTradeFees(notional: number): number {
  if (!Number.isFinite(notional) || notional < 0) {
    throw new RangeError("Trade notional must be a finite non-negative amount.");
  }

  if (notional === 0) {
    return 0;
  }

  const brokerage = Math.min(20, notional * 0.0003);
  const statutoryEstimate = notional * 0.0001;
  return roundMoney(brokerage + statutoryEstimate);
}
