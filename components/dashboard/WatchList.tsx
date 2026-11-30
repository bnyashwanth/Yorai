"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Search, Trash2 } from "lucide-react";
import {
  addWatchlistInstrumentAction,
  getWatchlistAction,
  removeWatchlistInstrumentAction,
} from "@/app/actions/watchlist";
import type { WatchlistInstrument } from "@/lib/watchlist/service";
import { MAX_WATCHLIST_SYMBOLS } from "@/lib/watchlist/validation";
import { useUiStore } from "@/store/ui-store";

type Quote = {
  symbol: string;
  exchange: string;
  lastPrice: number;
  change: number;
  changePercent: number;
  timestamp: string;
};

type InstrumentSuggestion = {
  id: string;
  symbol: string;
  name: string;
  exchange: "NSE" | "BSE";
  type: "EQUITY";
  status: "ACTIVE" | "HALTED";
};

export default function WatchList() {
  const openOrderModal = useUiStore((state) => state.openOrderModal);
  const [instruments, setInstruments] = useState<WatchlistInstrument[]>([]);
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [suggestions, setSuggestions] = useState<InstrumentSuggestion[]>([]);
  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [savingSymbol, setSavingSymbol] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getWatchlistAction().then((result) => {
      if (!active) return;
      if (result.success) setInstruments(result.instruments ?? []);
      else setError(result.error ?? "Unable to load the Watchlist.");
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const symbols = useMemo(() => instruments.map((instrument) => instrument.symbol), [instruments]);
  const symbolsKey = symbols.join(",");

  useEffect(() => {
    if (!symbolsKey) {
      return;
    }

    let active = true;
    const controller = new AbortController();
    const refreshQuotes = async () => {
      try {
        const response = await fetch(`/api/market/quotes?symbols=${encodeURIComponent(symbolsKey)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const body = (await response.json()) as { quotes?: Quote[]; error?: string };
        if (!response.ok) throw new Error(body.error ?? "Market quotes are unavailable.");
        if (!active) return;
        setQuotes(Object.fromEntries((body.quotes ?? []).map((quote) => [quote.symbol, quote])));
      } catch {
        if (active && !controller.signal.aborted) setError("Live simulated quotes are temporarily unavailable.");
      }
    };

    void refreshQuotes();
    const interval = window.setInterval(() => void refreshQuotes(), 4_000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(interval);
    };
  }, [symbolsKey]);

  useEffect(() => {
    const trimmedQuery = query.trim();
    if (trimmedQuery.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      void fetch(`/api/market/instruments?q=${encodeURIComponent(trimmedQuery)}&limit=8`, {
        signal: controller.signal,
        cache: "no-store",
      })
        .then(async (response) => {
          const body = (await response.json()) as { instruments?: InstrumentSuggestion[] };
          if (!response.ok) throw new Error("Instrument search is unavailable.");
          setSuggestions((body.instruments ?? []).filter(
            (instrument) => instrument.type === "EQUITY" && instrument.status === "ACTIVE"
          ));
        })
        .catch(() => {
          if (!controller.signal.aborted) setSuggestions([]);
        });
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  async function addInstrument(symbol: string) {
    setSavingSymbol(symbol);
    setError("");
    const result = await addWatchlistInstrumentAction(symbol);
    if (result.success) {
      setInstruments(result.instruments ?? []);
      setQuery("");
      setSuggestions([]);
    } else {
      setError(result.error ?? "Unable to add this instrument.");
    }
    setSavingSymbol(null);
  }

  async function removeInstrument(symbol: string) {
    setSavingSymbol(symbol);
    setError("");
    const result = await removeWatchlistInstrumentAction(symbol);
    if (result.success) setInstruments(result.instruments ?? []);
    else setError(result.error ?? "Unable to remove this instrument.");
    setSavingSymbol(null);
  }

  return (
    <aside className="flex h-full w-full flex-col bg-white text-[#424242]">
      <div className="px-3 pt-3 pb-2">
        <div className="relative flex h-10 items-center rounded border border-[#e6e6e6] bg-white">
          <div className="flex h-full w-10 shrink-0 items-center justify-center border-r border-[#eee]">
            <Search size={16} className="text-[#9b9b9b]" />
          </div>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search equities to add"
            aria-label="Search equities to add to Watchlist"
            className="h-full min-w-0 flex-1 bg-transparent px-3 text-[13px] outline-none placeholder:text-[#9b9b9b]"
          />
          {query.trim().length >= 2 && suggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-auto rounded border border-[#e6e6e6] bg-white shadow-lg">
              {suggestions.map((instrument) => {
                const alreadyAdded = instruments.some((item) => item.symbol === instrument.symbol);
                return (
                  <button
                    key={instrument.id}
                    type="button"
                    disabled={alreadyAdded || savingSymbol !== null || instruments.length >= MAX_WATCHLIST_SYMBOLS}
                    onClick={() => void addInstrument(instrument.symbol)}
                    className="flex w-full items-center justify-between border-b border-[#f0f0f0] px-3 py-2 text-left text-[12px] last:border-0 hover:bg-[#fafafa] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span><b>{instrument.symbol}</b><span className="ml-2 text-[#999]">{instrument.name}</span></span>
                    <span className="text-[#999]">{alreadyAdded ? "Added" : instrument.exchange}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <span className="text-[#888]">Watchlist ({instruments.length} / {MAX_WATCHLIST_SYMBOLS})</span>
        <span className="text-[10px] text-[#999]">Simulated</span>
      </div>
      {error && <p role="status" className="px-3 pb-2 text-[11px] text-[#b42318]">{error}</p>}

      <div className="mx-3 overflow-hidden rounded border border-[#dcdcdc]">
        <div className="flex h-10 items-center justify-between bg-[#fafafa] px-3">
          <span className="text-[12px] font-medium text-[#424242]">Default ({instruments.length})</span>
          <span className="text-[10px] text-[#999]">NSE equities</span>
        </div>
        <div>
          {isLoading ? (
            <p className="border-t border-[#eee] px-3 py-6 text-center text-[12px] text-[#999]">Loading Watchlist…</p>
          ) : instruments.length === 0 ? (
            <p className="border-t border-[#eee] px-3 py-6 text-center text-[12px] text-[#999]">Search for an equity to get started.</p>
          ) : instruments.map((instrument) => {
            const quote = quotes[instrument.symbol];
            const change = quote?.change ?? 0;
            const isUp = change >= 0;
            return (
              <div key={instrument.instrumentId} className="group flex min-h-[52px] items-center border-t border-[#eee] px-3 hover:bg-[#fafafa]">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-1">
                    <span className="text-[14px]">{instrument.symbol}</span>
                    <span className="text-[9px] text-[#999]">{instrument.exchange}</span>
                  </div>
                  <span className="block truncate text-[10px] text-[#999]">{instrument.name}</span>
                </div>
                <div className="flex items-center gap-2 text-[12px]">
                  <span className={`hidden w-16 text-right sm:inline ${isUp ? "text-[#387ed1]" : "text-[#f04444]"}`}>
                    {quote ? `${change >= 0 ? "+" : ""}${change.toFixed(2)}` : "—"}
                  </span>
                  <span className={`w-[58px] text-right ${isUp ? "text-[#387ed1]" : "text-[#f04444]"}`}>
                    {quote ? quote.lastPrice.toFixed(2) : "—"}
                  </span>
                </div>
                <div className="ml-2 hidden items-center gap-1 group-hover:flex">
                  <button type="button" onClick={() => openOrderModal(instrument.symbol, "BUY")} className="h-7 w-8 rounded bg-[#387ed1] text-xs font-medium text-white" aria-label={`Buy ${instrument.symbol}`}>B</button>
                  <button type="button" onClick={() => openOrderModal(instrument.symbol, "SELL")} className="h-7 w-8 rounded bg-[#ff5722] text-xs font-medium text-white" aria-label={`Sell ${instrument.symbol}`}>S</button>
                  <button type="button" onClick={() => void removeInstrument(instrument.symbol)} disabled={savingSymbol !== null} className="flex h-7 w-8 items-center justify-center rounded border border-[#ddd] text-[#777] hover:text-[#e53935] disabled:opacity-50" title="Remove from Watchlist" aria-label={`Remove ${instrument.symbol}`}>
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="ml-2 flex items-center group-hover:hidden">
                  {isUp ? <ChevronUp size={13} className="text-[#387ed1]" /> : <ChevronDown size={13} className="text-[#f04444]" />}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-auto border-t border-[#eee] px-3 py-3 text-[10px] text-[#999]">
        Quotes refresh every few seconds. Prices are simulated.
      </div>
    </aside>
  );
}
