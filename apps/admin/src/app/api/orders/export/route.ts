import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getFulfilmentOrders, type FulfilmentOrder } from "@/lib/data/fulfilment";
import { isIntraState, splitGst } from "@/lib/gst";

const CELL_DANGER = /^[=+\-@\t\r]/;
/** Quotes a cell, and defuses spreadsheet formulas in text a customer controls. */
const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (CELL_DANGER.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
const rupees = (paise: number) => (paise / 100).toFixed(2);

/**
 * GST sales register for one month: GET /api/orders/export?month=2026-11.
 * Paid orders only. Taxable value and tax are split from the GST-inclusive total, same as the invoice.
 * ponytail: reads the most recent 5000 orders (the list endpoint's scan cap); month filtering is here,
 * so move it into SQL if a month ever exceeds that.
 */
export async function GET(request: NextRequest) {
  const token = (await cookies()).get("admin_token")?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const month = request.nextUrl.searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return NextResponse.json({ error: "month must look like 2026-11" }, { status: 400 });
  }

  const rows: FulfilmentOrder[] = [];
  for (let offset = 0; offset < 5000; offset += 200) {
    const page = await getFulfilmentOrders(token, { limit: 200, offset, payment_status: "captured" }).catch(() => null);
    if (!page) return NextResponse.json({ error: "Could not load orders" }, { status: 502 });
    rows.push(...page.orders.filter((o) => o.created_at.startsWith(month)));
    if (page.orders.length < 200) break;
  }

  const header = ["Order", "Date", "Email", "State", "Supply", "Taxable value", "CGST", "SGST", "IGST", "Total"];
  const lines = rows
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((o) => {
      const intra = isIntraState(o.shipping_address?.province);
      const g = splitGst(o.total, intra);
      return [
        o.display_id,
        o.created_at.slice(0, 10),
        o.email,
        o.shipping_address?.province ?? "",
        intra ? "Intra-state" : "Inter-state",
        rupees(g.taxable),
        rupees(g.cgst),
        rupees(g.sgst),
        rupees(g.igst),
        rupees(o.total),
      ]
        .map(cell)
        .join(",");
    });

  return new NextResponse([header.map(cell).join(","), ...lines].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="skyrostore-sales-${month}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
