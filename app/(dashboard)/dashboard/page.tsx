import Link from "next/link";
import { requireAuthenticatedAccount } from "@/lib/auth/session";
import { getDashboardSummary } from "@/lib/portfolio/service";

export const dynamic = "force-dynamic";

function money(value: number) {
  return `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default async function SummaryPage() {
  const { user, accountId } = await requireAuthenticatedAccount();
  const summary = await getDashboardSummary(accountId);
  const isPnlPositive = summary.unrealizedPnL >= 0;

  return (
    <div className="bg-white">
      <div className="mb-8 flex items-end justify-between border-b border-[#eee] pb-4">
        <div>
          <h2 className="text-2xl font-medium text-[#424242]">Hi, {user.name}!</h2>
          <p className="mt-1 text-xs text-[#999]">Your simulated account at a glance.</p>
        </div>
        <Link href="/dashboard/funds" className="text-xs text-[#387ed1] hover:underline">Manage funds</Link>
      </div>

      <section className="mb-10">
        <h3 className="mb-6 flex items-center text-lg font-medium text-[#424242]"><span className="mr-3 h-2 w-2 rounded-full bg-[#387ed1]" />Equity</h3>
        <div className="grid gap-8 sm:grid-cols-2">
          <div className="flex flex-col items-center justify-center border-r border-[#eee] text-center">
            <h1 className="mb-2 text-4xl font-medium text-[#424242]">{money(summary.availableMargin)}</h1>
            <p className="text-sm text-[#9b9b9b]">Margin available</p>
          </div>
          <div className="space-y-4">
            <div className="flex justify-between text-sm"><span className="text-[#9b9b9b]">Available cash</span><span className="font-medium">{money(summary.availableCash)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-[#9b9b9b]">Margins used</span><span className="font-medium">{money(summary.usedMargin)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-[#9b9b9b]">Open orders</span><span className="font-medium">{summary.openOrderCount}</span></div>
          </div>
        </div>
      </section>

      <section className="mb-10 border-t border-[#eee] pt-8">
        <div className="mb-6 flex items-center justify-between">
          <h3 className="flex items-center text-lg font-medium text-[#424242]"><span className="mr-3 h-2 w-2 rounded-full bg-[#387ed1]" />Portfolio</h3>
          <Link href="/dashboard/holdings" className="text-xs text-[#387ed1] hover:underline">View holdings</Link>
        </div>
        <div className="grid gap-8 sm:grid-cols-2">
          <div className="flex flex-col items-center justify-center border-r border-[#eee] text-center">
            <h1 className={`mb-2 text-3xl font-medium ${isPnlPositive ? "text-[#4caf50]" : "text-[#e53935]"}`}>{isPnlPositive ? "+" : ""}{money(summary.unrealizedPnL)}</h1>
            <p className="text-sm text-[#9b9b9b]">Unrealized P&L · simulated quotes</p>
          </div>
          <div className="space-y-4">
            <div className="flex justify-between text-sm"><span className="text-[#9b9b9b]">Invested in holdings</span><span className="font-medium">{money(summary.totalInvested)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-[#9b9b9b]">Current holdings value</span><span className="font-medium">{money(summary.currentHoldingsValue)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-[#9b9b9b]">Realized P&L</span><span className="font-medium">{money(summary.realizedPnL)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-[#9b9b9b]">Charges paid</span><span className="font-medium">{money(summary.totalCharges)}</span></div>
          </div>
        </div>
      </section>

      <section className="border-t border-[#eee] pt-8">
        <h3 className="mb-4 text-lg font-medium text-[#424242]">Recent executions</h3>
        {summary.recentExecutions.length === 0 ? (
          <p className="text-sm text-[#999]">Your simulated fills will appear here.</p>
        ) : (
          <div className="space-y-2">
            {summary.recentExecutions.slice(0, 5).map((execution) => (
              <div key={execution.id} className="flex items-center justify-between border-b border-[#f2f2f2] py-2 text-xs">
                <span><b className={execution.side === "BUY" ? "text-[#387ed1]" : "text-[#f36616]"}>{execution.side}</b> {execution.quantity} {execution.symbol}</span>
                <span className="text-[#888]">{money(execution.price)} · {new Date(execution.executedAt).toLocaleString("en-IN")}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
