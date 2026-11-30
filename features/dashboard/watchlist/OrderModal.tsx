"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { calculateTradeFees, roundMoney } from "@/lib/trading/money";
import { useUiStore } from "@/store/ui-store";
import { placeOrderAction } from "@/app/actions/trade";

type OrderType = "MARKET" | "LIMIT";
type Quote = { symbol: string; lastPrice: number; exchange: "NSE" | "BSE"; timestamp: string };

function formatCurrency(value: number): string {
  return `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function OrderModal() {
  const isOpen = useUiStore((state) => state.isOrderModalOpen);
  const symbol = useUiStore((state) => state.selectedSymbol);
  const side = useUiStore((state) => state.orderType);
  const selectedProduct = useUiStore((state) => state.selectedProduct);
  const selectedQuantity = useUiStore((state) => state.selectedQuantity);
  const version = useUiStore((state) => state.orderModalVersion);
  const closeOrderModal = useUiStore((state) => state.closeOrderModal);

  if (!isOpen) return null;

  return (
    <OrderModalForm
      key={version}
      symbol={symbol}
      side={side}
      initialProduct={selectedProduct}
      initialQuantity={selectedQuantity}
      onClose={closeOrderModal}
    />
  );
}

function OrderModalForm({
  symbol,
  side,
  initialProduct,
  initialQuantity,
  onClose,
}: {
  symbol: string;
  side: "BUY" | "SELL";
  initialProduct: "MIS" | "CNC";
  initialQuantity: number;
  onClose: () => void;
}) {
  const [quantity, setQuantity] = useState(initialQuantity);
  const [limitPrice, setLimitPrice] = useState(0);
  const [product, setProduct] = useState<"MIS" | "CNC">(initialProduct);
  const [type, setType] = useState<OrderType>("MARKET");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const userEditedPrice = useRef(false);

  useEffect(() => {
    if (!symbol) return;
    let active = true;
    const controller = new AbortController();
    const refreshQuote = async () => {
      try {
        const response = await fetch(`/api/market/quotes?symbols=${encodeURIComponent(symbol)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const body = (await response.json()) as { quotes?: Quote[]; error?: string };
        if (!response.ok) throw new Error(body.error ?? "Quote unavailable.");
        const nextQuote = body.quotes?.find((item) => item.symbol === symbol) ?? null;
        if (!active) return;
        setQuote(nextQuote);
        setQuoteError(nextQuote ? "" : "No simulated quote is available for this symbol.");
        if (nextQuote && !userEditedPrice.current) setLimitPrice(nextQuote.lastPrice);
      } catch {
        if (active && !controller.signal.aborted) setQuoteError("Unable to load the current simulated quote.");
      }
    };
    void refreshQuote();
    const interval = window.setInterval(() => void refreshQuote(), 4_000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(interval);
    };
  }, [symbol]);

  const referencePrice = type === "MARKET" ? (quote?.lastPrice ?? 0) : limitPrice;
  const notional = Number.isSafeInteger(quantity) && quantity > 0 && referencePrice > 0
    ? roundMoney(quantity * referencePrice)
    : 0;
  const estimatedFees = calculateTradeFees(notional);
  const isBuy = side === "BUY";
  const themeColor = isBuy ? "bg-[#4184f3]" : "bg-[#df514c]";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage("");
    const result = await placeOrderAction({
      symbol,
      quantity,
      side,
      orderType: type,
      limitPrice: type === "LIMIT" ? limitPrice : undefined,
      product,
    });
    setIsSubmitting(false);
    if (!result.success) setErrorMessage(result.error ?? "Unable to place this order.");
    else onClose();
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
      <div className="flex max-h-[90vh] w-full max-w-[550px] flex-col overflow-auto rounded border border-[#ddd] bg-white font-sans shadow-2xl">
        <div className={`${themeColor} flex items-center justify-between px-5 py-3 text-white`}>
          <div className="flex items-center gap-3">
            <h2 className="text-[15px] font-medium tracking-wide">{side} {symbol}</h2>
            <span className="rounded bg-black/20 px-1.5 py-0.5 text-[10px]">{quantity} Qty</span>
          </div>
          <span className="text-xs">{quote?.exchange ?? "—"}</span>
        </div>

        {errorMessage && <p role="alert" className="border-b border-[#ffeeba] bg-[#fff3cd] px-5 py-2 text-xs text-[#856404]">{errorMessage}</p>}
        {quoteError && <p role="status" className="border-b border-[#eee] px-5 py-2 text-xs text-[#9b6500]">{quoteError}</p>}

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col">
          <div className="flex border-b border-[#eee] bg-[#fbfbfb] text-[11px] font-medium text-[#424242]">
            <span className="border-b-2 border-[#4184f3] px-5 py-2.5 text-[#4184f3]">Regular</span>
          </div>

          <div className="p-6">
            <div className="mb-6 flex gap-8">
              {(["MIS", "CNC"] as const).map((value) => (
                <label key={value} className="flex cursor-pointer items-center gap-2 text-[13px]">
                  <input type="radio" name="product" value={value} checked={product === value} onChange={() => setProduct(value)} className={isBuy ? "accent-[#4184f3]" : "accent-[#df514c]"} />
                  <span>{value === "MIS" ? "Intraday" : "Longterm"} <span className="ml-1 text-[10px] text-[#999]">{value}</span></span>
                </label>
              ))}
            </div>

            <div className="mb-6 grid grid-cols-2 gap-4">
              <label className="text-[11px] text-[#9b9b9b]">Quantity
                <input type="number" min={1} step={1} required value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} disabled={isSubmitting} className="mt-1 w-full rounded border border-[#e0e0e0] px-3 py-2 text-[14px] text-[#424242] outline-none focus:border-[#4184f3]" />
              </label>
              <label className="text-[11px] text-[#9b9b9b]">Limit price
                <input type="number" min={0.05} step={0.05} required={type === "LIMIT"} value={type === "MARKET" ? quote?.lastPrice ?? "" : limitPrice || ""} onChange={(event) => { userEditedPrice.current = true; setLimitPrice(Number(event.target.value)); }} disabled={isSubmitting || type === "MARKET"} placeholder={quote ? quote.lastPrice.toFixed(2) : "Loading quote"} className="mt-1 w-full rounded border border-[#e0e0e0] px-3 py-2 text-[14px] text-[#424242] outline-none focus:border-[#4184f3] disabled:bg-[#f5f5f5]" />
              </label>
            </div>

            <div className="flex gap-6 border-t border-[#eee] pt-5">
              {(["MARKET", "LIMIT"] as const).map((value) => (
                <label key={value} className="flex cursor-pointer items-center gap-2 text-[12px]">
                  <input type="radio" name="orderType" checked={type === value} onChange={() => setType(value)} className={isBuy ? "accent-[#4184f3]" : "accent-[#df514c]"} />
                  <span>{value}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-auto flex items-center justify-between border-t border-[#eee] bg-[#f9f9f9] px-6 py-4">
            <div className="text-[12px] text-[#424242]">
              <div>Est. value <b className="text-[#387ed1]">{formatCurrency(notional)}</b></div>
              <div className="mt-1 text-[10px] text-[#888]">Estimated fees {formatCurrency(estimatedFees)} · Simulated quote</div>
            </div>
            <div className="flex items-center gap-3">
              <button type="button" onClick={onClose} disabled={isSubmitting} className="rounded border border-[#e0e0e0] px-5 py-2 text-[13px] font-medium text-[#424242] hover:bg-white">Cancel</button>
              <button type="submit" disabled={isSubmitting || (type === "LIMIT" && (!Number.isFinite(limitPrice) || limitPrice <= 0))} className={`${themeColor} rounded px-8 py-2 text-[13px] font-medium text-white shadow-sm disabled:opacity-60`}>
                {isSubmitting ? "Submitting…" : side}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
