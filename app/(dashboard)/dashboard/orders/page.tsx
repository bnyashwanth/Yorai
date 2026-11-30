import { requireAuthenticatedAccount } from "@/lib/auth/session";
import { getAccountOrdersAndExecutions } from "@/lib/portfolio/service";
import OrdersTable from "@/components/dashboard/OrdersTable";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const { accountId } = await requireAuthenticatedAccount();
  const orders = await getAccountOrdersAndExecutions(accountId);

  return (
    <div className="min-h-[70vh] bg-white font-sans">
      <div className="mb-4 border-b border-[#eee] pb-4">
        <h2 className="text-[20px] text-[#424242]">Orders <span className="ml-1 text-[15px] font-normal text-[#999]">({orders.openOrders.length + orders.historyOrders.length})</span></h2>
      </div>
      <OrdersTable openOrders={orders.openOrders} historyOrders={orders.historyOrders} />
    </div>
  );
}
