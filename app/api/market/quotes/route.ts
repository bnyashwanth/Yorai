import { NextRequest, NextResponse } from "next/server";
import { authenticateMarketRequest, marketRequestError } from "@/lib/market-data/http";
import { INDEX_SYMBOLS, marketDataProvider } from "@/lib/market-data";
import {
  getSingleQueryParameter,
  parseSymbolsParameter,
} from "@/lib/market-data/validation";

export async function GET(request: NextRequest) {
  const authenticationError = await authenticateMarketRequest();

  if (authenticationError) {
    return authenticationError;
  }

  try {
    const symbols = parseSymbolsParameter(
      getSingleQueryParameter(request.nextUrl.searchParams, "symbols"),
      20
    );
    const quotes = await marketDataProvider.getQuotes(
      [...symbols, ...INDEX_SYMBOLS],
      new Date()
    );
    const foundSymbols = new Set(quotes.map((quote) => quote.symbol));
    const missingSymbols = symbols.filter((symbol) => !foundSymbols.has(symbol));

    if (missingSymbols.length > 0) {
      return NextResponse.json(
        { error: "One or more instruments were not found or are halted.", symbols: missingSymbols },
        { status: 404 }
      );
    }

    return NextResponse.json({ quotes });
  } catch (error) {
    return marketRequestError(error);
  }
}
