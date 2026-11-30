import { requireAuthenticatedAccount } from "@/lib/auth/session";
import { getAccountPositions } from "@/lib/portfolio/service";
import PositionsTable from "@/components/dashboard/PositionsTable";

export const dynamic = "force-dynamic";

export default async function PositionsPage() {
  const { accountId } = await requireAuthenticatedAccount();
  const positions = await getAccountPositions(accountId);

  return (
    <div className="bg-white">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h3 className="text-[22px] font-medium text-[#424242]">Positions ({positions.length})</h3>
          <p className="mt-1 text-xs text-[#999]">Open intraday positions and closed trade history.</p>
        </div>
      </div>
      <PositionsTable positions={positions} />
    </div>
  );
}
