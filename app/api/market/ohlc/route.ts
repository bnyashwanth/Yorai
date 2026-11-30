import { NextRequest, NextResponse } from "next/server";
import { authenticateMarketRequest, marketRequestError } from "@/lib/market-data/http";
import { marketDataProvider } from "@/lib/market-data";
import {
  getSingleQueryParameter,
  normalizeMarketSymbol,
  parseIntervalParameter,
  parseLimitParameter,
} from "@/lib/market-data/validation";

export async function GET(request: NextRequest) {
  const authenticationError = await authenticateMarketRequest();

  if (authenticationError) {
    return authenticationError;
  }

  try {
    const symbol = normalizeMarketSymbol(
      getSingleQueryParameter(request.nextUrl.searchParams, "symbol") ?? ""
    );
    const interval = parseIntervalParameter(
      getSingleQueryParameter(request.nextUrl.searchParams, "interval")
    );
    const limit = parseLimitParameter(
      getSingleQueryParameter(request.nextUrl.searchParams, "limit"),
      50,
      500
    );
    const candles = await marketDataProvider.getOHLC(symbol, interval, limit, new Date());

    if (candles.length === 0) {
      return NextResponse.json({ error: "Instrument not found or halted." }, { status: 404 });
    }

    return NextResponse.json({ symbol, interval, candles });
  } catch (error) {
    return marketRequestError(error);
  }
}
