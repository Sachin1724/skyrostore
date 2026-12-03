import { NextResponse } from "next/server";
import { billerConfigured, listTerminals, ownerOnly } from "@/lib/biller";

export async function GET() {
  const who = await ownerOnly();
  if (who !== "ok") return NextResponse.json({ error: who === "forbidden" ? "Owners only" : "Unauthorized" }, { status: who === "forbidden" ? 403 : 401 });
  if (!billerConfigured) return NextResponse.json({ error: "Billing cloud is not configured" }, { status: 503 });
  try {
    return NextResponse.json({ terminals: await listTerminals() });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not load terminals" }, { status: 502 });
  }
}
