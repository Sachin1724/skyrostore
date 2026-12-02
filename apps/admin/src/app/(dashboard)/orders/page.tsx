import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthToken } from "@/lib/auth";
import { formatPrice } from "@/lib/utils";
import { PAGE_SIZE, Pagination, pageOf } from "@/components/ui/pagination";
import {
  FULFILMENT_STATES,
  STATE_LABELS,
  getFulfilmentOrders,
  type FulfilmentOrder,
} from "@/lib/data/fulfilment";

export const metadata = { title: "Orders" };

const STATE_BADGE: Record<string, string> = {
  awaiting_payment: "bg-amber-50 text-amber-800 border border-amber-200",
  payment_failed: "bg-rose-50 text-rose-800 border border-rose-200",
  paid_processing: "bg-lime-100 text-gray-900 border border-lime-300",
  packed: "bg-blue-50 text-blue-800 border border-blue-200",
  shipped: "bg-emerald-50 text-emerald-800 border border-emerald-200",
  delivered: "bg-emerald-50 text-emerald-800 border border-emerald-200",
  cancelled: "bg-gray-100 text-gray-600",
};

function StateBadge({ state }: { state: string }) {
  return (
    <span
      className={`rounded px-2 py-0.5 font-mono text-xs font-medium ${STATE_BADGE[state] || "bg-gray-100 text-gray-700"}`}
    >
      {STATE_LABELS[state] || state}
    </span>
  );
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; payment_status?: string; q?: string; page?: string }>;
}) {
  const token = await getAuthToken();
  if (!token) redirect("/login");

  const { state, payment_status, q, page: rawPage } = await searchParams;
  const page = pageOf(rawPage);

  let data;
  try {
    data = await getFulfilmentOrders(token, { state, payment_status, q, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  } catch {
    return (
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Orders</h1>
        <p className="mt-1 text-sm text-rose-700">
          Unable to load orders. Check that the Medusa backend is running.
        </p>
      </div>
    );
  }

  const { orders, count, counts_by_state: counts } = data;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Orders</h1>
        <p className="text-sm text-gray-500">{count} {state || q ? "matching" : "total"}</p>
      </div>

      <form action="/api/orders/export" method="get" className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <label htmlFor="export-month" className="text-gray-600">GST sales register (paid orders)</label>
        <input id="export-month" type="month" name="month" required className="rounded border border-gray-300 px-2 py-1" />
        <button type="submit" className="rounded border border-gray-300 px-2.5 py-1 font-medium text-gray-700 hover:bg-gray-50">
          Download CSV
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="/orders"
          className={`rounded border px-2.5 py-1 text-xs font-medium ${!state ? "border-gray-900 bg-gray-900 text-white" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
        >
          All
        </Link>
        {FULFILMENT_STATES.map((s) => (
          <Link
            key={s}
            href={`/orders?state=${s}`}
            className={`rounded border px-2.5 py-1 text-xs font-medium ${state === s ? "border-gray-900 bg-gray-900 text-white" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
          >
            {STATE_LABELS[s]} ({counts[s] ?? 0})
          </Link>
        ))}
      </div>

      <form action="/orders" className="mt-4 flex gap-2">
        {state ? <input type="hidden" name="state" value={state} /> : null}
        <input
          type="search"
          name="q"
          defaultValue={q || ""}
          placeholder="Order no., email, phone, AWB or payment id"
          className="w-80 rounded border border-gray-300 px-2.5 py-1.5 text-sm"
        />
        <button type="submit" className="rounded bg-gray-900 px-3 py-1.5 text-xs font-semibold text-white">
          Search
        </button>
      </form>

      {orders.length === 0 ? (
        <p className="mt-6 text-sm text-gray-500">No orders match this filter.</p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-xs font-medium uppercase tracking-wider text-gray-500">
                <th className="pb-2 pr-4">Order</th>
                <th className="pb-2 pr-4">Date</th>
                <th className="pb-2 pr-4">Customer</th>
                <th className="pb-2 pr-4">Items</th>
                <th className="pb-2 pr-4">Status</th>
                <th className="pb-2 pr-4">Payment</th>
                <th className="pb-2 text-right">Total</th>
                <th className="pb-2 pl-4" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {orders.map((order: FulfilmentOrder) => (
                <tr key={order.id} className="hover:bg-gray-50">
                  <td className="py-2.5 pr-4 font-mono text-xs">
                    <Link href={`/orders/${order.id}`} className="font-semibold text-gray-900 hover:underline">
                      #{order.display_id ?? order.id}
                    </Link>
                    {order.is_bulk_order ? (
                      <span className="ml-2 rounded bg-lime-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-900">
                        BULK
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2.5 pr-4 text-gray-500">
                    {new Date(order.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-2.5 pr-4 text-gray-700">
                    <p>{order.email || "-"}</p>
                    {order.shipping_address?.phone ? (
                      <p className="font-mono text-xs text-gray-500">{order.shipping_address.phone}</p>
                    ) : null}
                  </td>
                  <td className="py-2.5 pr-4 text-gray-600">
                    {order.items?.length
                      ? `${order.items[0].title}${order.items.length > 1 ? ` +${order.items.length - 1} more` : ""} (${order.item_count})`
                      : order.item_count}
                  </td>
                  <td className="py-2.5 pr-4">
                    <StateBadge state={order.fulfilment_state} />
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-xs text-gray-600">{order.payment_status}</td>
                  <td className="py-2.5 text-right font-medium">
                    {formatPrice(Number(order.total || 0), order.currency_code?.toUpperCase() || "INR")}
                  </td>
                  <td className="py-2.5 pl-4 text-right">
                    <Link
                      href={`/orders/${order.id}`}
                      className="rounded border border-gray-200 px-2 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      {order.fulfilment_state === "paid_processing" ? "Pack" : "Open"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination basePath="/orders" query={{ state, payment_status, q }} page={page} pageSize={PAGE_SIZE} total={count} />
    </div>
  );
}
