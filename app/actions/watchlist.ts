"use server";

import { revalidatePath } from "next/cache";
import {
  AuthenticationError,
  AuthenticationServiceError,
  requireAuthenticatedAccount,
} from "@/lib/auth/session";
import {
  addAccountWatchlistInstrument,
  getAccountWatchlist,
  removeAccountWatchlistInstrument,
  type WatchlistInstrument,
} from "@/lib/watchlist/service";
import { WatchlistValidationError } from "@/lib/watchlist/validation";

export type WatchlistActionResponse = {
  success: boolean;
  instruments?: WatchlistInstrument[];
  error?: string;
};

function errorMessage(error: unknown): string {
  if (error instanceof AuthenticationError) {
    return "Please sign in with an active account to continue.";
  }
  if (error instanceof AuthenticationServiceError) {
    return "Unable to verify your account right now.";
  }
  if (error instanceof WatchlistValidationError) return error.message;
  console.error("Watchlist action failed.");
  return "Unable to update the Watchlist right now.";
}

export async function getWatchlistAction(): Promise<WatchlistActionResponse> {
  try {
    const { accountId } = await requireAuthenticatedAccount();
    return { success: true, instruments: await getAccountWatchlist(accountId) };
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
}

export async function addWatchlistInstrumentAction(symbol: unknown): Promise<WatchlistActionResponse> {
  try {
    const { accountId } = await requireAuthenticatedAccount();
    const instruments = await addAccountWatchlistInstrument(accountId, symbol);
    revalidatePath("/dashboard");
    return { success: true, instruments };
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
}

export async function removeWatchlistInstrumentAction(symbol: unknown): Promise<WatchlistActionResponse> {
  try {
    const { accountId } = await requireAuthenticatedAccount();
    const instruments = await removeAccountWatchlistInstrument(accountId, symbol);
    revalidatePath("/dashboard");
    return { success: true, instruments };
  } catch (error) {
    return { success: false, error: errorMessage(error) };
  }
}
