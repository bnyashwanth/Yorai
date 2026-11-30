import { requireAuthenticatedAccount } from "@/lib/auth/session";
import { getAccountFundsAndLedger } from "@/lib/portfolio/service";
import FundsControls from "@/components/dashboard/FundsControls";

export const dynamic = "force-dynamic";

function money(value: number) {
  return `₹${value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default async function FundsPage() {
  const { accountId } = await requireAuthenticatedAccount();
  const data = await getAccountFundsAndLedger(accountId, 50);
  const funds = data.fund ?? {
    availableCash: 0,
    availableMargin: 0,
    usedMargin: 0,
    openingBalance: 0,
    payin: 0,
    payout: 0,
    realizedPnL: 0,
    charges: 0,
  };

  return (
    <div className="bg-white">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div><h2 className="text-[22px] font-medium text-[#424242]">Funds</h2><p className="mt-1 text-sm text-[#888]">Simulated cash account and append-only activity ledger.</p></div>
        <FundsControls />
      </div>

      <div className="grid gap-x-16 gap-y-5 sm:grid-cols-2">
        <div className="space-y-4">
          <h3 className="mb-2 flex items-center text-lg font-medium"><span className="mr-3 h-2 w-2 rounded-full bg-[#387ed1]" />Equity</h3>
          {([
            ["Available cash", funds.availableCash],
            ["Available margin", funds.availableMargin],
            ["Used margin", funds.usedMargin],
            ["Opening balance", funds.openingBalance],
            ["Deposits", funds.payin],
            ["Withdrawals", funds.payout],
            ["Realized P&L", funds.realizedPnL],
            ["Charges", funds.charges],
          ] as const).map(([label, amount]) => (
            <div key={label} className="flex justify-between border-b border-[#eee] pb-3 text-sm">
              <span className="text-[#999]">{label}</span><span className="font-medium">{money(amount)}</span>
            </div>
          ))}
        </div>

        <section>
          <h3 className="mb-4 text-lg font-medium">Ledger reconciliation</h3>
          <div className="space-y-3 rounded border border-[#eee] bg-[#fbfbfb] p-4 text-xs">
            <div className="flex justify-between"><span className="text-[#888]">Ledger cash balance</span><span>{money(data.reconciliation.ledgerAvailableCash)}</span></div>
            <div className="flex justify-between"><span className="text-[#888]">Fund cash difference</span><span className={data.reconciliation.cashDifference === 0 ? "text-[#4caf50]" : "text-[#b54708]"}>{money(data.reconciliation.cashDifference)}</span></div>
            <div className="flex justify-between"><span className="text-[#888]">Ledger reserved margin</span><span>{money(data.reconciliation.ledgerUsedMargin)}</span></div>
            <div className="flex justify-between"><span className="text-[#888]">Fund margin difference</span><span className={data.reconciliation.usedMarginDifference === 0 ? "text-[#4caf50]" : "text-[#b54708]"}>{money(data.reconciliation.usedMarginDifference)}</span></div>
          </div>
          {(data.reconciliation.cashDifference !== 0 || data.reconciliation.usedMarginDifference !== 0) && <p className="mt-2 text-[11px] text-[#9a6700]">This account has legacy activity that does not fully reconcile with its ledger.</p>}
          <p className="mt-5 rounded border border-[#eee] p-4 text-xs leading-5 text-[#888]">Fund transfers here change simulated paper cash only. No payment provider is connected.</p>
        </section>
      </div>

      <section className="mt-10 border-t border-[#eee] pt-7">
        <div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-medium">Recent ledger entries</h3><span className="text-xs text-[#999]">Showing {data.ledger.length}</span></div>
        {data.ledger.length === 0 ? <p className="py-8 text-center text-sm text-[#999]">No ledger activity yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#424242]">
              <thead className="border-b border-[#eee] text-[10px] uppercase text-[#999]"><tr><th className="px-3 py-3 font-normal">Date</th><th className="px-3 py-3 font-normal">Type</th><th className="px-3 py-3 font-normal">Description</th><th className="px-3 py-3 text-right font-normal">Amount</th></tr></thead>
              <tbody>{data.ledger.map((entry) => <tr key={entry.id} className="border-b border-[#eee]">
                <td className="whitespace-nowrap px-3 py-3 text-[#888]">{new Date(entry.createdAt).toLocaleString("en-IN")}</td>
                <td className="px-3 py-3">{entry.type.replaceAll("_", " ")}</td>
                <td className="px-3 py-3">{entry.description}</td>
                <td className={`px-3 py-3 text-right ${entry.amount >= 0 ? "text-[#387ed1]" : "text-[#e53935]"}`}>{entry.amount >= 0 ? "+" : "−"}{money(Math.abs(entry.amount))}</td>
              </tr>)}</tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
