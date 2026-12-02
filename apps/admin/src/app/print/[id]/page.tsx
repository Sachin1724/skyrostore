import { redirect, notFound } from "next/navigation";
import { getAuthToken } from "@/lib/auth";
import { getFulfilmentOrder } from "@/lib/data/fulfilment";
import { getStoreMetadata } from "@/lib/medusa-admin";
import { hsnForItem, inr, isIntraState, splitGst } from "@/lib/gst";
import { PrintButton } from "./print-button";

export const metadata = { title: "Print | Skyrostore admin", robots: { index: false } };

type Doc = "invoice" | "packing";

/** A parcel-ready document for the warehouse: ?doc=invoice (GST tax invoice) or ?doc=packing (no prices). */
export default async function PrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ doc?: string }>;
}) {
  const token = await getAuthToken();
  if (!token) redirect("/login");
  const { id } = await params;
  const doc: Doc = (await searchParams).doc === "packing" ? "packing" : "invoice";

  const data = await getFulfilmentOrder(token, id).catch(() => null);
  if (!data) notFound();
  const order = data.order as any;
  const seller = ((await getStoreMetadata().catch(() => ({ metadata: {} as Record<string, any> }))).metadata.site_settings ?? {}) as {
    legalName?: string;
    address?: string;
    gstin?: string;
    phone?: string;
    supportEmail?: string;
  };
  const ship = order.shipping_address ?? {};
  const items = (order.items ?? []) as any[];
  const date = new Date(order.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

  return (
    <main className="mx-auto max-w-3xl bg-white p-8 text-sm text-gray-900 print:p-0">
      <div className="mb-6 flex justify-end print:hidden">
        <PrintButton />
      </div>

      <header className="flex items-start justify-between border-b border-gray-300 pb-5">
        <div>
          <p className="text-lg font-semibold">{seller.legalName || "Skyrostore"}</p>
          <p className="mt-1 whitespace-pre-line text-xs text-gray-600">
            {seller.address}
            {seller.gstin ? `\nGSTIN: ${seller.gstin}` : ""}
            {seller.phone ? `\n${seller.phone}` : ""}
            {seller.supportEmail ? `\n${seller.supportEmail}` : ""}
          </p>
        </div>
        <div className="text-right text-xs">
          <p className="text-base font-semibold">{doc === "invoice" ? "Tax invoice" : "Packing slip"}</p>
          <p>Order #{order.display_id}</p>
          <p>Date: {date}</p>
        </div>
      </header>

      <section className="mt-5 text-xs">
        <p className="font-semibold uppercase tracking-wide text-gray-500">Ship to</p>
        <p className="mt-1">
          {[ship.first_name, ship.last_name].filter(Boolean).join(" ")}
          <br />
          {[ship.address_1, ship.address_2].filter(Boolean).join(", ")}
          <br />
          {[ship.city, ship.province, ship.postal_code].filter(Boolean).join(", ")}
          {ship.phone ? <><br />Phone: {ship.phone}</> : null}
        </p>
      </section>

      <table className="mt-6 w-full border border-gray-300 text-left text-xs">
        <thead className="bg-gray-50 text-gray-600">
          <tr>
            <th className="p-2">Item</th>
            <th className="p-2">SKU</th>
            {doc === "invoice" ? <th className="p-2 text-center">HSN</th> : null}
            <th className="p-2 text-center">Qty</th>
            {doc === "invoice" ? <th className="p-2 text-right">Amount</th> : <th className="w-16 p-2 text-center">Packed</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {items.map((i) => (
            <tr key={i.id}>
              <td className="p-2 font-medium">
                {i.title}
                {i.variant_title && i.variant_title !== "Standard" ? <span className="text-gray-500"> · {i.variant_title}</span> : null}
              </td>
              <td className="p-2 font-mono">{i.variant_sku || "-"}</td>
              {doc === "invoice" ? <td className="p-2 text-center font-mono">{hsnForItem(i.product?.metadata?.component_type)}</td> : null}
              <td className="p-2 text-center tabular-nums">{i.quantity}</td>
              {doc === "invoice" ? <td className="p-2 text-right tabular-nums">{inr(i.total)}</td> : <td className="p-2 text-center">☐</td>}
            </tr>
          ))}
        </tbody>
      </table>

      {doc === "invoice" ? <Totals total={order.total} province={ship.province} /> : <p className="mt-6 text-xs text-gray-500">Check each line against the box, then tick Packed.</p>}
    </main>
  );
}

function Totals({ total, province }: { total: number; province?: string }) {
  const intra = isIntraState(province);
  const { taxable, cgst, sgst, igst } = splitGst(total, intra);
  return (
    <dl className="ml-auto mt-4 w-72 space-y-1 text-xs">
      <Row label="Taxable value" value={inr(taxable)} />
      {intra ? (
        <>
          <Row label="CGST (9%)" value={inr(cgst)} />
          <Row label="SGST (9%)" value={inr(sgst)} />
        </>
      ) : (
        <Row label="IGST (18%)" value={inr(igst)} />
      )}
      <div className="flex justify-between border-t border-gray-300 pt-2 text-sm font-semibold">
        <dt>Total</dt>
        <dd className="tabular-nums">{inr(total)}</dd>
      </div>
    </dl>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-gray-600">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
