"use client";

import { useEffect, useState } from "react";

type IndexQuote = {
  symbol: string;
  lastPrice: number;
  change: number;
  changePercent: number;
};

export default function MarketIndices() {
  const [quotes, setQuotes] = useState<Record<string, IndexQuote>>({});

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const response = await fetch("/api/market/quotes?symbols=NIFTY%2050,SENSEX", {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) return;
        const body = (await response.json()) as { quotes?: IndexQuote[] };
        if (active) setQuotes(Object.fromEntries((body.quotes ?? []).map((quote) => [quote.symbol, quote])));
      } catch {
        // Keep the most recent quote visible if a refresh fails.
      }
    };

    void refresh();
    const interval = window.setInterval(() => void refresh(), 4_000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(interval);
    };
  }, []);

  return (
    <div className="flex h-[60px] items-center justify-between gap-2 border-b border-[#eee] px-4 text-[12px]">
      {(["NIFTY 50", "SENSEX"] as const).map((symbol) => {
        const quote = quotes[symbol];
        const isUp = (quote?.change ?? 0) >= 0;
        return (
          <div key={symbol} className="min-w-0">
            <span className="mr-2 font-medium text-[#424242]">{symbol}</span>
            <span className={isUp ? "text-[#387ed1]" : "text-[#e53935]"}>
              {quote ? quote.lastPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 }) : "—"}
            </span>
            <span className={`ml-1 hidden text-[10px] sm:inline ${isUp ? "text-[#387ed1]" : "text-[#e53935]"}`}>
              {quote ? `${quote.change >= 0 ? "+" : ""}${quote.change.toFixed(2)} (${quote.changePercent.toFixed(2)}%)` : "Simulated"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
