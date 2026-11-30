"use client";

import type { AccountPosition } from "@/lib/portfolio/service";
import { useUiStore } from "@/store/ui-store";

function money(amount: number) {
  return amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function PositionsTable({ positions }: { positions: AccountPosition[] }) {
  const openOrderModal = useUiStore((state) => state.openOrderModal);

  return (
    <div className="overflow-x-auto rounded-md border border-[#eee]">
      <table className="w-full text-left text-sm text-[#424242]">
        <thead className="border-b border-[#eee] bg-[#fbfbfb] text-xs uppercase text-[#9b9b9b]">
          <tr>
            <th className="px-4 py-4 font-normal">Product</th>
            <th className="px-4 py-4 font-normal">Instrument</th>
            <th className="px-4 py-4 text-right font-normal">Qty.</th>
            <th className="px-4 py-4 text-right font-normal">Avg.</th>
            <th className="px-4 py-4 text-right font-normal">LTP</th>
            <th className="px-4 py-4 text-right font-normal">Realized</th>
            <th className="px-4 py-4 text-right font-normal">Unrealized</th>
            <th className="px-4 py-4 text-right font-normal">Status</th>
            <th className="px-4 py-4 font-normal" />
          </tr>
        </thead>
        <tbody>
          {positions.length === 0 ? (
            <tr><td colSpan={9} className="px-6 py-12 text-center text-[#9b9b9b]">No positions or closed trades yet.</td></tr>
          ) : positions.map((position) => (
            <tr key={position.id} className="border-b border-[#eee] hover:bg-[#fbfbfb]">
              <td className="px-4 py-3 text-xs">MIS</td>
              <td className="px-4 py-3">
                <div className="font-medium">{position.symbol}</div>
                {position.status === "CLOSED" && <div className="text-[10px] text-[#999]">Closed {position.closedAt ? new Date(position.closedAt).toLocaleString("en-IN") : ""}</div>}
              </td>
              <td className="px-4 py-3 text-right">{position.quantity}</td>
              <td className="px-4 py-3 text-right">{money(position.averageCost)}</td>
              <td className="px-4 py-3 text-right">{money(position.lastPrice)}</td>
              <td className={`px-4 py-3 text-right ${position.realizedPnL >= 0 ? "text-[#4caf50]" : "text-[#e53935]"}`}>{position.realizedPnL >= 0 ? "+" : ""}{money(position.realizedPnL)}</td>
              <td className={`px-4 py-3 text-right ${position.unrealizedPnL >= 0 ? "text-[#4caf50]" : "text-[#e53935]"}`}>{position.unrealizedPnL >= 0 ? "+" : ""}{money(position.unrealizedPnL)}</td>
              <td className="px-4 py-3 text-right text-xs text-[#888]">{position.status}</td>
              <td className="px-4 py-3 text-right">
                {position.status === "OPEN" && position.quantity > position.reservedQuantity && (
                  <button
                    type="button"
                    onClick={() => openOrderModal(position.symbol, "SELL", { product: "MIS", quantity: position.quantity - position.reservedQuantity })}
                    className="rounded bg-[#ff5722] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#e64a19]"
                  >
                    Exit
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
