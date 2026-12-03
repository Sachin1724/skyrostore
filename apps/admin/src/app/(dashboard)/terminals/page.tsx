import { redirect } from "next/navigation";
import { getAuthToken } from "@/lib/auth";
import { billerConfigured, listTerminals, ownerOnly } from "@/lib/biller";
import { TerminalList } from "./terminal-list";

export const metadata = { title: "Billing terminals" };

export default async function TerminalsPage() {
  if (!(await getAuthToken())) redirect("/login");
  const who = await ownerOnly();
  if (who === "unauthenticated") redirect("/login");

  return (
    <div>
      <h1 className="text-xl font-semibold text-gray-900">Billing terminals</h1>
      <p className="mt-1 text-sm text-gray-500">
        Computers running Skyro Biller. Approve a new one before it can issue invoices; revoke one to lock it out. A computer counts as online when it was seen in the last 2 minutes.
      </p>
      <Body forbidden={who === "forbidden"} />
    </div>
  );
}

async function Body({ forbidden }: { forbidden: boolean }) {
  if (forbidden) return <p className="mt-6 text-sm text-gray-600">Only an owner can manage billing terminals.</p>;
  if (!billerConfigured) {
    return (
      <p className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
        Billing cloud is not connected. Set BILLER_SUPABASE_URL and BILLER_SERVICE_KEY in the admin server environment.
      </p>
    );
  }
  try {
    return <TerminalList initial={await listTerminals()} />;
  } catch (err) {
    return <p role="alert" className="mt-6 text-sm text-rose-700">{err instanceof Error ? err.message : "Could not load terminals."}</p>;
  }
}
