"use client";

import { useState, useEffect } from "react";
import {
  Search,
  ChevronDown,
  ChevronUp,
  MoreVertical,
  BarChart3,
  Maximize2,
  Pencil,
  Layers,
  SlidersHorizontal,
  Trash2,
  AlignJustify,
  LineChart,
} from "lucide-react";
import { useUiStore } from "@/store/ui-store";

const initialWatchlist = [
  { symbol: "HDFCBANK", exchange: "BSE", price: 712.0, change: -1.15, percent: -0.16 },
  { symbol: "INFY", exchange: "", price: 1109.5, change: -20.5, percent: -1.81 },
  { symbol: "TCS", exchange: "BSE", price: 2300.0, change: -0.9, percent: -0.04 },
  { symbol: "ONGC", exchange: "", price: 235.98, change: 1.33, percent: 0.57 },
  { symbol: "HINDUNILVR", exchange: "BSE", price: 1972.5, change: -1.5, percent: -0.08 },
  { symbol: "GOLDBEES", exchange: "", price: 125.7, change: -1.47, percent: -1.16 },
];

export default function WatchList() {
  const { openOrderModal } = useUiStore();

  const [stocks, setStocks] = useState(initialWatchlist);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setStocks((prevStocks) =>
        prevStocks.map((stock) => {
          const drift = (Math.random() - 0.49) * 2;
          const newPrice = Math.max(10, stock.price + drift);

          return {
            ...stock,
            price: newPrice,
            change: stock.change + drift,
            percent: (stock.change / stock.price) * 100,
          };
        })
      );
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <aside className="flex h-full w-full flex-col bg-white text-[#424242]">
      {/* Search */}
      <div className="px-3 pt-3 pb-2">
        <div className="flex h-10 items-center rounded border border-[#e6e6e6] bg-white">
          <div className="flex h-full w-10 shrink-0 items-center justify-center border-r border-[#eee]">
            <Search size={16} className="text-[#9b9b9b]" />
          </div>

          <input
            type="text"
            placeholder="Search eg: infy bse, nifty fut, index fund, etc"
            className="h-full min-w-0 flex-1 bg-transparent px-4 text-[13px] outline-none placeholder:text-[#9b9b9b]"
          />

          <div className="mr-2 hidden h-7 items-center rounded border border-[#e5e5e5] bg-[#fafafa] px-2 text-[11px] text-[#777] sm:flex">
            Ctrl + K
          </div>

          <button className="mr-2 text-[#999]">
            <SlidersHorizontal size={16} />
          </button>
        </div>
      </div>

      {/* Watchlist header */}
      <div className="flex items-center justify-between px-3 py-2 text-[12px]">
        <span className="text-[#888]">Watchlist 1 (6 / 250)</span>

        <button className="text-[#387ed1] hover:text-[#2b6db8]">
          + New group
        </button>
      </div>

      {/* Group */}
      <div className="mx-3 overflow-hidden rounded border border-[#dcdcdc]">
        {/* Group header */}
        <div className="flex h-10 items-center justify-between bg-[#fafafa] px-3">
          <span className="text-[12px] font-medium text-[#424242]">
            Default (6)
          </span>

          <div className="flex items-center gap-4 text-[#777]">
            <button className="hover:text-[#387ed1]" title="Collapse">
              <ChevronUp size={15} />
            </button>

            <button className="hover:text-[#387ed1]" title="Fullscreen">
              <Maximize2 size={14} />
            </button>

            <button className="hover:text-[#387ed1]" title="Edit">
              <Pencil size={14} />
            </button>

            <button className="hover:text-[#387ed1]" title="More">
              <MoreVertical size={15} />
            </button>
          </div>
        </div>

        {/* Stocks */}
        <div>
          {stocks.map((item, index) => {
  const isUp = item.change >= 0;
  const isHovered = hoveredIndex === index;

  return (
    <div
      key={item.symbol}
      onMouseEnter={() => setHoveredIndex(index)}
      onMouseLeave={() => setHoveredIndex(null)}
      className="relative flex h-[53px] items-center border-t border-[#eee] bg-white px-3 hover:bg-[#fafafa]"
    >
      {/* Symbol */}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-1">
          <span
            className={`text-[14px] font-normal ${
              isUp ? "text-[#387ed1]" : "text-[#f04444]"
            }`}
          >
            {item.symbol}
          </span>

          {item.exchange && (
            <span className="text-[9px] text-[#999]">
              {item.exchange}
            </span>
          )}
        </div>
      </div>

      {isHovered ? (
        /* Hover actions */
        <div className="flex items-center gap-1">
          {/* BUY */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              openOrderModal(item.symbol, "BUY");
            }}
            className="flex h-8 w-11 items-center justify-center rounded-[3px] bg-[#387ed1] text-[13px] font-medium text-white hover:bg-[#2f6fba]"
          >
            B
          </button>

          {/* SELL */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              openOrderModal(item.symbol, "SELL");
            }}
            className="flex h-8 w-11 items-center justify-center rounded-[3px] bg-[#ff5722] text-[13px] font-medium text-white hover:bg-[#e64a19]"
          >
            S
          </button>

          {/* Market depth */}
          <button
            onClick={(e) => e.stopPropagation()}
            className="flex h-8 w-12 items-center justify-center rounded-[3px] border border-[#d8d8d8] bg-white text-[#555] hover:bg-[#f5f5f5]"
            title="Market depth"
          >
            <AlignJustify size={16} />
          </button>

          {/* Chart */}
          <button
            onClick={(e) => e.stopPropagation()}
            className="flex h-8 w-12 items-center justify-center rounded-[3px] border border-[#d8d8d8] bg-white text-[#555] hover:bg-[#f5f5f5]"
            title="Chart"
          >
            <LineChart size={16} />
          </button>

          {/* Delete */}
          <button
            onClick={(e) => {
              e.stopPropagation();

              setStocks((prev) =>
                prev.filter((_, stockIndex) => stockIndex !== index)
              );
              setHoveredIndex(null);
            }}
            className="flex h-8 w-12 items-center justify-center rounded-[3px] border border-[#d8d8d8] bg-white text-[#555] hover:bg-[#f5f5f5] hover:text-[#e53935]"
            title="Delete"
          >
            <Trash2 size={16} />
          </button>

          {/* More */}
          <button
            onClick={(e) => e.stopPropagation()}
            className="flex h-8 w-12 items-center justify-center rounded-[3px] border border-[#d8d8d8] bg-white text-[#555] hover:bg-[#f5f5f5]"
            title="More"
          >
            <MoreVertical size={17} />
          </button>
        </div>
      ) : (
        /* Normal market data */
        <div className="flex items-center gap-3 text-[13px]">
          <span
            className={`w-[55px] text-right ${
              isUp ? "text-[#387ed1]" : "text-[#f04444]"
            }`}
          >
            {item.change >= 0 ? "+" : ""}
            {item.change.toFixed(2)}
          </span>

          <span
            className={`w-[52px] text-right ${
              isUp ? "text-[#387ed1]" : "text-[#f04444]"
            }`}
          >
            {item.percent >= 0 ? "+" : ""}
            {item.percent.toFixed(2)}%
          </span>

          {isUp ? (
            <ChevronUp
              size={14}
              className="text-[#387ed1]"
            />
          ) : (
            <ChevronDown
              size={14}
              className="text-[#f04444]"
            />
          )}

          <span
            className={`w-[58px] text-right font-mono ${
              isUp ? "text-[#387ed1]" : "text-[#f04444]"
            }`}
          >
            {item.price.toFixed(2)}
          </span>
        </div>
      )}
    </div>
  );
})}
        </div>
      </div>

      {/* Bottom pagination */}
      <div className="mt-auto flex h-11 items-center border-t border-[#eee] px-5">
        <div className="flex h-full items-center gap-7 text-[13px] text-[#999]">
          <button className="relative h-full text-[#387ed1]">
            1
            <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#ff5722]" />
          </button>

          <button className="hover:text-[#387ed1]">2</button>
          <button className="hover:text-[#387ed1]">3</button>
          <button className="hover:text-[#387ed1]">4</button>
          <button className="hover:text-[#387ed1]">5</button>
          <button className="hover:text-[#387ed1]">6</button>
          <button className="hover:text-[#387ed1]">7</button>
        </div>

        <div className="ml-auto flex items-center gap-3 text-[#777]">
          <button className="hover:text-[#387ed1]">
            <Layers size={16} />
          </button>

          <button className="text-[#387ed1] hover:text-[#2f6fba]">
            +
          </button>
        </div>
      </div>
    </aside>
  );
}