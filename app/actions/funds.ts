"use server";

import { revalidatePath } from "next/cache";
import {
  AuthenticationError,
  AuthenticationServiceError,
  requireAuthenticatedAccount,
} from "@/lib/auth/session";
import { depositFunds, withdrawFunds } from "@/lib/trading/fund-service";
import { TradingServiceError } from "@/lib/trading/errors";
import { TradingValidationError } from "@/lib/trading/validation";

export type FundActionResponse = {
  success: boolean;
  amount?: number;
  availableCash?: number;
  error?: string;
};

function fundActionError(error: unknown): FundActionResponse {
  if (error instanceof AuthenticationError) {
    return { success: false, error: "Please sign in with an active account to continue." };
  }
  if (error instanceof AuthenticationServiceError) {
    return { success: false, error: "Unable to verify your account right now." };
  }
  if (error instanceof TradingValidationError || error instanceof TradingServiceError) {
    return { success: false, error: error.message };
  }

  console.error("Funds action failed.");
  return { success: false, error: "Unable to update account funds right now." };
}

async function runFundAction(
  amount: unknown,
  operation: typeof depositFunds | typeof withdrawFunds
): Promise<FundActionResponse> {
  try {
    const { accountId } = await requireAuthenticatedAccount();
    const result = await operation(accountId, amount);
    revalidatePath("/dashboard");
    revalidatePath("/dashboard/funds");
    return result;
  } catch (error) {
    return fundActionError(error);
  }
}

export async function depositFundsAction(amount: unknown): Promise<FundActionResponse> {
  return runFundAction(amount, depositFunds);
}

export async function withdrawFundsAction(amount: unknown): Promise<FundActionResponse> {
  return runFundAction(amount, withdrawFunds);
}
