import { NextRequest, NextResponse } from "next/server";
import { adminCall, respond } from "@/lib/medusa-admin";

/** Edits one variant's SKU and/or rupee price. Prices are stored in paise, so rupees are multiplied by 100. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; variantId: string }> }
) {
  const { id, variantId } = await params;
  const body = (await request.json().catch(() => ({}))) as { sku?: unknown; price?: unknown };

  const update: Record<string, unknown> = {};
  if (body.sku !== undefined) {
    if (typeof body.sku !== "string" || body.sku.length > 64) {
      return NextResponse.json({ error: "Invalid SKU" }, { status: 400 });
    }
    update.sku = body.sku.trim() || null;
  }
  if (body.price !== undefined) {
    const rupees = Number(body.price);
    if (!Number.isFinite(rupees) || rupees <= 0 || rupees > 10_000_000) {
      return NextResponse.json({ error: "Enter a price greater than zero." }, { status: 400 });
    }
    const cur = await adminCall("GET", `/admin/products/${id}/variants/${variantId}?fields=%2Bprices.id,%2Bprices.amount,%2Bprices.currency_code`);
    if (!cur.ok) return respond(cur);
    const existing = (cur.data.variant?.prices ?? []) as { id: string; amount: number; currency_code: string }[];
    const inr = existing.find((p) => p.currency_code === "inr");
    // Send every price back: Medusa treats the list as the variant's full price set.
    update.prices = [
      ...existing.filter((p) => p !== inr).map(({ id: pid, amount, currency_code }) => ({ id: pid, amount, currency_code })),
      { ...(inr ? { id: inr.id } : {}), amount: Math.round(rupees * 100), currency_code: "inr" },
    ];
  }
  if (Object.keys(update).length === 0) return NextResponse.json({ error: "Nothing to update" }, { status: 400 });

  return respond(await adminCall("POST", `/admin/products/${id}/variants/${variantId}`, update));
}
