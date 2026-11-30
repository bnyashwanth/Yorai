import { isPriceAlignedToTick } from "./money.ts";

const SYMBOL_PATTERN = /^[A-Z0-9][A-Z0-9&._ -]{0,19}$/;
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
export const MAX_ORDER_QUANTITY = 1_000_000;
export const MAX_FUND_TRANSACTION_AMOUNT = 10_000_000;

export class TradingValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TradingValidationError";
  }
}

export type TradingInstrument = {
  id?: string;
  symbol: string;
  exchange: "NSE" | "BSE";
  type: "EQUITY" | "INDEX";
  status: "ACTIVE" | "HALTED";
  tickSize: number;
  lotSize?: number;
};

export type PlaceOrderInput = {
  symbol: string;
  side: "BUY" | "SELL";
  quantity: number;
  orderType: "MARKET" | "LIMIT";
  limitPrice?: number;
  product: "CNC" | "MIS";
  exchange: "NSE" | "BSE";
};

function asRecord(input: unknown, label: string): Record<string, unknown> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new TradingValidationError(`${label} input is invalid.`);
  }

  return input as Record<string, unknown>;
}

function positiveInteger(value: unknown, label: string): number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > MAX_ORDER_QUANTITY
  ) {
    throw new TradingValidationError(`${label} must be a positive whole number.`);
  }

  return value;
}

function positivePrice(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw new TradingValidationError(`${label} must be a finite positive amount.`);
  }

  return value;
}

export function validatePlaceOrderInput(
  input: unknown,
  instrument: TradingInstrument
): PlaceOrderInput {
  const raw = asRecord(input, "Order");
  const symbolValue = raw.symbol;
  const symbol =
    typeof symbolValue === "string" && symbolValue.trim()
      ? symbolValue.trim().replace(/\s+/g, " ").toUpperCase()
      : instrument.symbol.toUpperCase();

  if (!SYMBOL_PATTERN.test(symbol) || symbol !== instrument.symbol.toUpperCase()) {
    throw new TradingValidationError("Choose a valid instrument symbol.");
  }

  if (instrument.type !== "EQUITY" || instrument.status !== "ACTIVE") {
    throw new TradingValidationError("This instrument is not available for trading.");
  }

  const side = raw.side;
  if (side !== "BUY" && side !== "SELL") {
    throw new TradingValidationError("Choose BUY or SELL for the order side.");
  }

  const quantity = positiveInteger(raw.quantity, "Quantity");
  const orderType = raw.orderType;
  if (orderType !== "MARKET" && orderType !== "LIMIT") {
    throw new TradingValidationError("Choose MARKET or LIMIT for the order type.");
  }

  const product = raw.product;
  if (product !== "CNC" && product !== "MIS") {
    throw new TradingValidationError("Choose CNC or MIS for the product.");
  }

  const exchange = raw.exchange ?? instrument.exchange;
  if (
    (exchange !== "NSE" && exchange !== "BSE") ||
    exchange !== instrument.exchange
  ) {
    throw new TradingValidationError("The selected exchange does not match this instrument.");
  }

  let limitPrice: number | undefined;
  if (orderType === "LIMIT") {
    limitPrice = positivePrice(raw.limitPrice, "Limit price");
    if (!isPriceAlignedToTick(limitPrice, instrument.tickSize)) {
      throw new TradingValidationError("Limit price must align with the instrument tick size.");
    }
  }

  return { symbol, side, quantity, orderType, limitPrice, product, exchange };
}

export function validateCancelOrderInput(input: unknown): { orderId: string } {
  const raw = asRecord(input, "Cancel order");
  if (typeof raw.orderId !== "string" || !OBJECT_ID_PATTERN.test(raw.orderId)) {
    throw new TradingValidationError("A valid order ID is required.");
  }

  return { orderId: raw.orderId };
}

export type ModifyOrderInput = {
  orderId: string;
  quantity?: number;
  limitPrice?: number;
};

export function validateModifyOrderInput(
  input: unknown,
  instrument: TradingInstrument
): ModifyOrderInput {
  const raw = asRecord(input, "Modify order");
  const { orderId } = validateCancelOrderInput(raw);
  const hasQuantity = raw.quantity !== undefined;
  const hasLimitPrice = raw.limitPrice !== undefined;

  if (!hasQuantity && !hasLimitPrice) {
    throw new TradingValidationError("Provide a quantity or limit price to modify.");
  }

  const quantity = hasQuantity ? positiveInteger(raw.quantity, "Quantity") : undefined;
  const limitPrice = hasLimitPrice ? positivePrice(raw.limitPrice, "Limit price") : undefined;

  if (
    limitPrice !== undefined &&
    !isPriceAlignedToTick(limitPrice, instrument.tickSize)
  ) {
    throw new TradingValidationError("Limit price must align with the instrument tick size.");
  }

  return { orderId, quantity, limitPrice };
}

export function validateFundAmount(input: unknown): number {
  if (
    typeof input !== "number" ||
    !Number.isFinite(input) ||
    input < 1 ||
    input > MAX_FUND_TRANSACTION_AMOUNT
  ) {
    throw new TradingValidationError(
      `Amount must be between ₹1 and ₹${MAX_FUND_TRANSACTION_AMOUNT.toLocaleString("en-IN")}.`
    );
  }

  const amount = Math.round((input + Number.EPSILON) * 100) / 100;
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new TradingValidationError("Amount must be a finite positive value.");
  }

  return amount;
}
