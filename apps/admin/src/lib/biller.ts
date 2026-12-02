/**
 * Skyro Biller's cloud project, read and written from the admin SERVER only.
 * BILLER_SERVICE_KEY bypasses row-level security: it must stay in the server environment, never in a
 * NEXT_PUBLIC_ variable and never sent to the browser. Every caller checks `ownerOnly()` first.
 */
import { normalizeRole } from "@/lib/permissions";
import { adminCall } from "@/lib/medusa-admin";

const URL_ = (process.env.BILLER_SUPABASE_URL || "").replace(/\/+$/, "");
const KEY = process.env.BILLER_SERVICE_KEY || "";
export const billerConfigured = Boolean(URL_ && KEY);

export type Terminal = {
  user_id: string;
  name: string;
  machine_id: string;
  status: "pending" | "approved" | "revoked";
  created_at: string;
  last_seen_at: string | null;
  app_version: string | null;
  approved_at: string | null;
};
export type TerminalRow = Terminal & { email: string; issued: number; last_number: string | null };
export type TerminalEvent = { id: number; event: string; detail: Record<string, unknown>; created_at: string };
export type TerminalDoc = { number: string; kind: string; customer_name: string; total: number; status: string; created_at: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);

/** Only a signed-in owner may use the service key. Staff and signed-out visitors are refused. */
export async function ownerOnly(): Promise<"ok" | "unauthenticated" | "forbidden"> {
  const res = await adminCall("GET", "/admin/users/me?fields=id,metadata");
  if (!res.ok) return "unauthenticated";
  // Only an owner, and only an account that is switched on: every other role (including ones added later) is refused
  const meta = res.data?.user?.metadata;
  return normalizeRole(meta?.role) === "owner" && meta?.disabled !== true ? "ok" : "forbidden";
}

async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Billing cloud returned ${res.status}`);
  return (await res.json().catch(() => null)) as T;
}

async function emails(): Promise<Map<string, string>> {
  const res = await fetch(`${URL_}/auth/v1/admin/users?per_page=200`, {
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) return new Map();
  const data = (await res.json().catch(() => ({}))) as { users?: { id: string; email?: string }[] };
  return new Map((data.users ?? []).map((u) => [u.id, u.email ?? ""]));
}

export async function listTerminals(): Promise<TerminalRow[]> {
  const [devices, docs, mail] = await Promise.all([
    rest<Terminal[]>("devices?select=*&order=created_at.desc"),
    // ponytail: counts come from the latest 2000 documents; switch to a grouped SQL view if one counter issues more than that between visits.
    rest<{ issued_by: string; number: string }[]>("documents?select=issued_by,number&order=created_at.desc&limit=2000"),
    emails(),
  ]);
  return devices.map((d) => {
    const mine = docs.filter((x) => x.issued_by === d.user_id);
    return { ...d, email: mail.get(d.user_id) ?? "", issued: mine.length, last_number: mine[0]?.number ?? null };
  });
}

export async function pendingTerminalCount(): Promise<number> {
  if (!billerConfigured) return 0;
  const rows = await rest<{ user_id: string }[]>("devices?select=user_id&status=eq.pending").catch(() => []);
  return rows.length;
}

export async function getTerminal(id: string) {
  if (!isUuid(id)) return null;
  const [device] = await rest<Terminal[]>(`devices?select=*&user_id=eq.${id}`);
  if (!device) return null;
  const [events, docs, mail] = await Promise.all([
    rest<TerminalEvent[]>(`device_events?select=id,event,detail,created_at&device_user_id=eq.${id}&order=created_at.desc&limit=100`),
    rest<TerminalDoc[]>(`documents?select=number,kind,customer_name,total,status,created_at&issued_by=eq.${id}&order=created_at.desc&limit=20`),
    emails(),
  ]);
  return { device, email: mail.get(id) ?? "", events, docs };
}

/** Approve, revoke or rename. The database trigger writes the audit event. */
export async function updateTerminal(id: string, patch: { status?: "approved" | "revoked"; name?: string }) {
  if (!isUuid(id)) throw new Error("Invalid terminal id");
  await rest(`devices?user_id=eq.${id}`, { method: "PATCH", body: JSON.stringify(patch), headers: { Prefer: "return=minimal" } });
}
