"use server";

import { revalidatePath } from "next/cache";
import {
  AuthenticationError,
  AuthenticationServiceError,
  requireAuthenticatedAccount,
} from "@/lib/auth/session";
import {
  cancelOrder,
  modifyOrder,
  placeOrder,
  TradingServiceError,
  type OrderServiceResult,
} from "@/lib/trading/order-service";
import { TradingValidationError } from "@/lib/trading/validation";

export type TradeActionResponse = {
  success: boolean;
  order?: OrderServiceResult["order"];
  execution?: OrderServiceResult["execution"];
  error?: string;
};

function rawRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}
function actionError(error: unknown, fallback: string): TradeActionResponse {
  if (error instanceof AuthenticationError) {
    return { success: false, error: "Please sign in with an active account to continue." };
  }
  if (error instanceof AuthenticationServiceError) {
    return { success: false, error: "Unable to verify your account right now." };
  }
  if (error instanceof TradingValidationError || error instanceof TradingServiceError) {
    return { success: false, error: error.message };
  }

  console.error("Trading action failed.");
  return { success: false, error: fallback };
}

function revalidateTradingPages(includeHoldings = true): void {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/orders");
  if (includeHoldings) revalidatePath("/dashboard/holdings");
  revalidatePath("/dashboard/positions");
  revalidatePath("/dashboard/funds");
}

function normalizeLegacyOrderInput(value: unknown): Record<string, unknown> {
  const raw = rawRecord(value);
  return {
    symbol: raw.symbol,
    instrumentId: raw.instrumentId,
    side: raw.side ?? raw.mode,
    quantity: raw.quantity ?? raw.qty,
    orderType: raw.orderType ?? "MARKET",
    limitPrice: raw.limitPrice,
    product: raw.product ?? "MIS",
    exchange: raw.exchange,
    // Client `price` is deliberately excluded. The service obtains its own quote.
  };
}

export async function placeOrderAction(formData: unknown): Promise<TradeActionResponse> {
  try {
    const { accountId } = await requireAuthenticatedAccount();
    const result = await placeOrder(accountId, normalizeLegacyOrderInput(formData));
    revalidateTradingPages();
    return result;
  } catch (error) {
    return actionError(error, "Unable to place this order right now.");
  }
}

export async function cancelOrderAction(orderId: unknown): Promise<TradeActionResponse> {
  try {
    const { accountId } = await requireAuthenticatedAccount();
    const result = await cancelOrder(accountId, { orderId });
    revalidateTradingPages();
    return result;
  } catch (error) {
    return actionError(error, "Unable to cancel this order right now.");
  }
}

export async function modifyOrderAction(
  orderId: unknown,
  updates: unknown
): Promise<TradeActionResponse> {
  try {
    const { accountId } = await requireAuthenticatedAccount();
    const result = await modifyOrder(
      accountId,
      typeof orderId === "string" ? orderId : "",
      rawRecord(updates)
    );
    revalidateTradingPages();
    return result;
  } catch (error) {
    return actionError(error, "Unable to modify this order right now.");
  }
}
