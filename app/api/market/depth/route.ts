import { NextRequest, NextResponse } from "next/server";
import { authenticateMarketRequest, marketRequestError } from "@/lib/market-data/http";
import { marketDataProvider } from "@/lib/market-data";
import {
  getSingleQueryParameter,
  normalizeMarketSymbol,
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
    const depth = await marketDataProvider.getMarketDepth(symbol, new Date());

    if (!depth) {
      return NextResponse.json({ error: "Instrument not found or halted." }, { status: 404 });
    }

    return NextResponse.json({ depth });
  } catch (error) {
    return marketRequestError(error);
  }
}
