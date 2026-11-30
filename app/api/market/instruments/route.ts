import { NextRequest, NextResponse } from "next/server";
import { authenticateMarketRequest, marketRequestError } from "@/lib/market-data/http";
import { marketDataProvider } from "@/lib/market-data";
import {
  getSingleQueryParameter,
  MarketQueryError,
  parseLimitParameter,
} from "@/lib/market-data/validation";

export async function GET(request: NextRequest) {
  const authenticationError = await authenticateMarketRequest();

  if (authenticationError) {
    return authenticationError;
  }

  try {
    const query = getSingleQueryParameter(request.nextUrl.searchParams, "q")?.trim();

    if (query && query.length > 100) {
      throw new MarketQueryError("The search query must be 100 characters or fewer.");
    }

    const limit = parseLimitParameter(
      getSingleQueryParameter(request.nextUrl.searchParams, "limit"),
      20,
      100
    );
    const instruments = await marketDataProvider.searchInstruments(query || undefined, limit);

    return NextResponse.json({ instruments });
  } catch (error) {
    return marketRequestError(error);
  }
}
