import { NextRequest, NextResponse } from "next/server";
import { billerConfigured, isUuid, ownerOnly, updateTerminal } from "@/lib/biller";

/** POST { action: "approve" | "revoke" } or { action: "rename", name }. Owners only. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const who = await ownerOnly();
  if (who !== "ok") return NextResponse.json({ error: who === "forbidden" ? "Owners only" : "Unauthorized" }, { status: who === "forbidden" ? 403 : 401 });
  if (!billerConfigured) return NextResponse.json({ error: "Billing cloud is not configured" }, { status: 503 });

  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Invalid terminal" }, { status: 400 });
  const body = (await request.json().catch(() => ({}))) as { action?: string; name?: unknown };

  try {
    if (body.action === "approve") await updateTerminal(id, { status: "approved" });
    else if (body.action === "revoke") await updateTerminal(id, { status: "revoked" });
    else if (body.action === "rename") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      if (!name || name.length > 60) return NextResponse.json({ error: "Name must be 1 to 60 characters" }, { status: 400 });
      await updateTerminal(id, { name });
    } else return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Could not update" }, { status: 502 });
  }
}
