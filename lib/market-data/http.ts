import { NextResponse } from "next/server";
import {
  AuthenticationError,
  AuthenticationServiceError,
  requireAuthenticatedAccount,
} from "@/lib/auth/session";
import { MarketQueryError } from "./validation";

export async function authenticateMarketRequest(): Promise<NextResponse | null> {
  try {
    await requireAuthenticatedAccount();
    return null;
  } catch (error) {
    if (error instanceof AuthenticationError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (error instanceof AuthenticationServiceError) {
      return NextResponse.json(
        { error: "Unable to verify the account right now." },
        { status: 500 }
      );
    }

    console.error("Market API authentication failed.");
    return NextResponse.json(
      { error: "Authentication is temporarily unavailable." },
      { status: 500 }
    );
  }
}

export function marketRequestError(error: unknown): NextResponse {
  if (error instanceof MarketQueryError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  console.error("Market data request failed.");
  return NextResponse.json(
    { error: "Market data is temporarily unavailable." },
    { status: 500 }
  );
}
