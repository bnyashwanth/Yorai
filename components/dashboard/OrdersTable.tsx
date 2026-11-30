"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { cancelOrderAction, modifyOrderAction } from "@/app/actions/trade";
import type { AccountOrder } from "@/lib/portfolio/service";

type Tab = "OPEN" | "HISTORY" | "ALL";

function money(value: number) {
  return value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function time(value: string) {
  return new Date(value).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" });
}

export default function OrdersTable({ openOrders, historyOrders }: { openOrders: AccountOrder[]; historyOrders: AccountOrder[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("OPEN");
  const [query, setQuery] = useState("");
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [editingOrder, setEditingOrder] = useState<AccountOrder | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [limitPrice, setLimitPrice] = useState(0);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const allOrders = useMemo(() => [...openOrders, ...historyOrders], [openOrders, historyOrders]);
  const visibleOrders = (tab === "OPEN" ? openOrders : tab === "HISTORY" ? historyOrders : allOrders)
    .filter((order) => `${order.symbol} ${order.name} ${order.status}`.toLowerCase().includes(query.trim().toLowerCase()));

  async function cancel(order: AccountOrder) {
    setBusyOrderId(order.id);
    setError("");
    const result = await cancelOrderAction(order.id);
    if (!result.success) setError(result.error ?? "Unable to cancel this order.");
    else router.refresh();
    setBusyOrderId(null);
  }

  function beginEdit(order: AccountOrder) {
    setEditingOrder(order);
    setQuantity(order.quantity);
    setLimitPrice(order.limitPrice ?? order.price);
    setError("");
  }

  async function saveEdit() {
    if (!editingOrder) return;
    setBusyOrderId(editingOrder.id);
    setError("");
    const result = await modifyOrderAction(editingOrder.id, { quantity, limitPrice });
    if (!result.success) setError(result.error ?? "Unable to modify this order.");
    else {
      setEditingOrder(null);
      router.refresh();
    }
    setBusyOrderId(null);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-5 text-[13px]">
          {(["OPEN", "HISTORY", "ALL"] as const).map((value) => (
            <button key={value} type="button" onClick={() => setTab(value)} className={`border-b-2 pb-2 ${tab === value ? "border-[#f36616] text-[#f36616]" : "border-transparent text-[#777] hover:text-[#424242]"}`}>
              {value === "OPEN" ? `Open (${openOrders.length})` : value === "HISTORY" ? `History (${historyOrders.length})` : "All"}
            </button>
          ))}
        </div>
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search orders" aria-label="Search orders" className="w-full rounded border border-[#eee] bg-[#fafafa] px-3 py-2 text-xs outline-none focus:border-[#387ed1] sm:w-56" />
      </div>

      {error && <p role="alert" className="mb-3 rounded bg-[#fff3cd] px-3 py-2 text-xs text-[#856404]">{error}</p>}

      {visibleOrders.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#999]">{tab === "OPEN" ? "No open orders." : "No orders match this view."}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs text-[#424242]">
            <thead className="border-b border-[#eee] text-[10px] uppercase text-[#999]"><tr>
              <th className="px-3 py-3 font-normal">Time</th><th className="px-3 py-3 font-normal">Instrument</th><th className="px-3 py-3 font-normal">Side</th><th className="px-3 py-3 text-right font-normal">Qty. / Filled</th><th className="px-3 py-3 text-right font-normal">Price</th><th className="px-3 py-3 font-normal">Status</th><th className="px-3 py-3 font-normal">Executions</th><th className="px-3 py-3 font-normal">Actions</th>
            </tr></thead>
            <tbody>
              {visibleOrders.map((order) => {
                const isOpen = openOrders.some((item) => item.id === order.id);
                return (
                  <tr key={order.id} className="border-b border-[#eee] align-top hover:bg-[#fbfbfb]">
                    <td className="whitespace-nowrap px-3 py-3 text-[#888]">{time(order.submittedAt)}</td>
                    <td className="px-3 py-3"><div className="font-medium">{order.symbol}</div><div className="mt-0.5 text-[10px] text-[#999]">{order.product} · {order.exchange} · {order.orderType}</div>{order.rejectionReason && <div className="mt-1 max-w-48 text-[10px] text-[#b42318]">{order.rejectionReason.replaceAll("_", " ")}</div>}</td>
                    <td className={`px-3 py-3 font-medium ${order.side === "BUY" ? "text-[#387ed1]" : "text-[#f36616]"}`}>{order.side}</td>
                    <td className="px-3 py-3 text-right">{order.quantity} / {order.filledQuantity}</td>
                    <td className="px-3 py-3 text-right">{money(order.averageExecutionPrice ?? order.limitPrice ?? order.price)}</td>
                    <td className="px-3 py-3"><span className={order.status === "FILLED" || order.status === "COMPLETED" ? "text-[#4caf50]" : order.status === "REJECTED" ? "text-[#e53935]" : "text-[#387ed1]"}>{order.status}</span></td>
                    <td className="px-3 py-3">
                      {order.executions.length > 0 ? <button type="button" onClick={() => setExpandedOrderId(expandedOrderId === order.id ? null : order.id)} className="text-[#387ed1] hover:underline">{expandedOrderId === order.id ? "Hide" : `${order.executions.length} fill(s)`}</button> : <span className="text-[#aaa]">—</span>}
                      {expandedOrderId === order.id && <div className="mt-2 min-w-52 space-y-1">{order.executions.map((execution) => <div key={execution.id} className="border-t border-[#eee] pt-1 text-[10px] text-[#777]">{execution.quantity} @ {money(execution.price)} · fees {money(execution.fees)} · {time(execution.executedAt)}</div>)}</div>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {isOpen && <div className="flex gap-2">
                        {order.orderType === "LIMIT" && <button type="button" onClick={() => beginEdit(order)} disabled={busyOrderId !== null} className="text-[#387ed1] hover:underline disabled:opacity-50">Modify</button>}
                        <button type="button" onClick={() => void cancel(order)} disabled={busyOrderId !== null} className="text-[#e53935] hover:underline disabled:opacity-50">{busyOrderId === order.id ? "Working…" : "Cancel"}</button>
                      </div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editingOrder && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-4">
        <div className="w-full max-w-md rounded border border-[#ddd] bg-white p-5 shadow-xl">
          <h3 className="mb-4 text-lg font-medium">Modify {editingOrder.symbol} limit order</h3>
          <div className="grid grid-cols-2 gap-4">
            <label className="text-xs text-[#777]">Quantity<input type="number" min={1} step={1} value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} className="mt-1 w-full rounded border border-[#ddd] px-3 py-2 text-sm text-[#424242]" /></label>
            <label className="text-xs text-[#777]">Limit price<input type="number" min={0.05} step={0.05} value={limitPrice} onChange={(event) => setLimitPrice(Number(event.target.value))} className="mt-1 w-full rounded border border-[#ddd] px-3 py-2 text-sm text-[#424242]" /></label>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => setEditingOrder(null)} className="rounded border border-[#ddd] px-4 py-2 text-xs">Cancel</button>
            <button type="button" onClick={() => void saveEdit()} disabled={busyOrderId !== null || !Number.isFinite(quantity) || quantity < 1 || !Number.isFinite(limitPrice) || limitPrice <= 0} className="rounded bg-[#387ed1] px-4 py-2 text-xs text-white disabled:opacity-50">{busyOrderId === editingOrder.id ? "Saving…" : "Save changes"}</button>
          </div>
        </div>
      </div>}
    </>
  );
}
