import VerticalGraph from "@/components/dashboard/VerticalGraph";
import { requireAuthenticatedAccount } from "@/lib/auth/session";
import { getAccountHoldings } from "@/lib/portfolio/service";

export const dynamic = "force-dynamic";

function money(value: number) {
  return value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function HoldingsPage() {
  const { accountId } = await requireAuthenticatedAccount();
  const holdings = await getAccountHoldings(accountId);
  const totalInvestment = holdings.reduce((sum, holding) => sum + holding.averageCost * holding.quantity, 0);
  const totalCurrentValue = holdings.reduce((sum, holding) => sum + holding.marketValue, 0);
  const totalPnl = holdings.reduce((sum, holding) => sum + holding.unrealizedPnL, 0);
  const pnlPercentage = totalInvestment > 0 ? (totalPnl / totalInvestment) * 100 : 0;
  const isPnlPositive = totalPnl >= 0;
  const chartData = {
    labels: holdings.map((holding) => holding.symbol),
    datasets: [{
      label: "Market value (₹)",
      data: holdings.map((holding) => holding.marketValue),
      backgroundColor: "rgba(56, 126, 209, 0.55)",
    }],
  };

  return (
    <div className="bg-white pb-10">
      <h2 className="mb-2 text-[22px] font-medium text-[#424242]">Holdings ({holdings.length})</h2>
      <p className="mb-6 text-xs text-[#999]">Live simulated valuation from account holdings.</p>

      <div className="overflow-x-auto rounded-md border border-[#eee]">
        <table className="w-full text-left text-sm text-[#424242]">
          <thead className="border-b border-[#eee] bg-[#fbfbfb] text-xs uppercase text-[#9b9b9b]">
            <tr>
              <th className="px-4 py-4 font-normal">Instrument</th>
              <th className="px-4 py-4 text-right font-normal">Qty.</th>
              <th className="px-4 py-4 text-right font-normal">Avg. cost</th>
              <th className="px-4 py-4 text-right font-normal">LTP</th>
              <th className="px-4 py-4 text-right font-normal">Cur. val</th>
              <th className="px-4 py-4 text-right font-normal">P&L</th>
              <th className="px-4 py-4 text-right font-normal">Net chg.</th>
            </tr>
          </thead>
          <tbody>
            {holdings.length === 0 ? (
              <tr><td colSpan={7} className="px-6 py-12 text-center text-[#9b9b9b]">No holdings found.</td></tr>
            ) : holdings.map((holding) => (
              <tr key={holding.id} className="border-b border-[#eee] hover:bg-[#fbfbfb]">
                <td className="px-4 py-3">
                  <div className="font-medium">{holding.symbol}</div>
                  <div className="text-[10px] text-[#999]">{holding.name} · {holding.quoteSource === "SIMULATED" ? "Simulated quote" : "Stored price fallback"}</div>
                </td>
                <td className="px-4 py-3 text-right">{holding.quantity}</td>
                <td className="px-4 py-3 text-right">{money(holding.averageCost)}</td>
                <td className="px-4 py-3 text-right">{money(holding.lastPrice)}</td>
                <td className="px-4 py-3 text-right">{money(holding.marketValue)}</td>
                <td className={`px-4 py-3 text-right ${holding.unrealizedPnL >= 0 ? "text-[#4caf50]" : "text-[#e53935]"}`}>{holding.unrealizedPnL >= 0 ? "+" : ""}{money(holding.unrealizedPnL)}</td>
                <td className={`px-4 py-3 text-right ${holding.pnlPercent >= 0 ? "text-[#4caf50]" : "text-[#e53935]"}`}>{holding.pnlPercentLabel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-8 flex flex-wrap justify-between gap-8 border-t border-[#eee] pt-6">
        <div className="flex flex-wrap gap-12">
          <div><p className="mb-1 text-xs text-[#9b9b9b]">Total investment</p><p className="text-[20px] font-medium">₹{money(totalInvestment)}</p></div>
          <div><p className="mb-1 text-xs text-[#9b9b9b]">Current value</p><p className="text-[20px] font-medium">₹{money(totalCurrentValue)}</p></div>
        </div>
        <div className="text-right"><p className="mb-1 text-xs text-[#9b9b9b]">Unrealized P&L</p><p className={`text-[20px] font-medium ${isPnlPositive ? "text-[#4caf50]" : "text-[#e53935]"}`}>{isPnlPositive ? "+" : ""}₹{money(totalPnl)} <span className="text-sm font-normal">({isPnlPositive ? "+" : ""}{pnlPercentage.toFixed(2)}%)</span></p></div>
      </div>

      {holdings.length > 0 && <VerticalGraph data={chartData} />}
    </div>
  );
}
