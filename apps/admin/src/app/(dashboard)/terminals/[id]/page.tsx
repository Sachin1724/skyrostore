import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getAuthToken } from "@/lib/auth";
import { billerConfigured, getTerminal, ownerOnly } from "@/lib/biller";
import { EVENT_LABELS, timeAgo } from "@/lib/terminal-status";
import { PresenceDot, STATUS_STYLE } from "../terminal-ui";
import { TerminalActions } from "../terminal-actions";

export const metadata = { title: "Billing terminal" };

const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const rupees = (paise: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format((paise || 0) / 100);

export default async function TerminalDetailPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getAuthToken())) redirect("/login");
  const who = await ownerOnly();
  if (who === "unauthenticated") redirect("/login");
  const back = (
    <Link href="/terminals" className="text-xs text-gray-500 hover:underline">
      &larr; Billing terminals
    </Link>
  );
  if (who === "forbidden") return <div>{back}<p className="mt-3 text-sm text-gray-600">Only an owner can manage billing terminals.</p></div>;
  if (!billerConfigured) return <div>{back}<p className="mt-3 text-sm text-amber-800">Billing cloud is not connected.</p></div>;

  const { id } = await params;
  const data = await getTerminal(id).catch(() => null);
  if (!data) notFound();
  const { device: d, email, events, docs } = data;

  return (
    <div>
      {back}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">{d.name}</h1>
          <p className="mt-1 text-sm text-gray-500">{email || "login unknown"}</p>
        </div>
        <TerminalActions id={d.user_id} name={d.name} status={d.status} />
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4 rounded-lg border border-gray-200 bg-white p-4 text-sm sm:grid-cols-4">
        <Fact label="Status"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[d.status]}`}>{d.status}</span></Fact>
        <Fact label="Connection"><PresenceDot lastSeen={d.last_seen_at} /><span className="block text-xs text-gray-500">seen {timeAgo(d.last_seen_at)}</span></Fact>
        <Fact label="App version">{d.app_version ?? "-"}</Fact>
        <Fact label="Registered">{when(d.created_at)}</Fact>
        <Fact label="Approved">{d.approved_at ? when(d.approved_at) : "-"}</Fact>
        <Fact label="Machine id"><span className="font-mono text-xs break-all">{d.machine_id.slice(0, 24)}</span></Fact>
      </dl>

      <h2 className="mt-8 text-sm font-semibold text-gray-900">Activity log</h2>
      <ul className="mt-2 divide-y divide-gray-100 rounded-lg border border-gray-200 bg-white text-sm">
        {events.length === 0 ? <li className="p-3 text-gray-500">No activity recorded yet.</li> : null}
        {events.map((e) => (
          <li key={e.id} className={`flex flex-wrap items-baseline justify-between gap-2 p-3 ${e.event === "machine_mismatch" || e.event === "revoked" ? "bg-red-50" : ""}`}>
            <span className="text-gray-900">{EVENT_LABELS[e.event] ?? e.event}</span>
            <span className="text-xs text-gray-500">{when(e.created_at)}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-8 text-sm font-semibold text-gray-900">Recent invoices issued here</h2>
      <div className="mt-2 overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
            <tr><th className="p-3">Number</th><th className="p-3">Customer</th><th className="p-3">Total</th><th className="p-3">Status</th><th className="p-3">Date</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {docs.length === 0 ? <tr><td colSpan={5} className="p-3 text-gray-500">Nothing issued yet.</td></tr> : null}
            {docs.map((x) => (
              <tr key={x.number}>
                <td className="p-3 font-mono text-xs">{x.number}</td>
                <td className="p-3">{x.customer_name}</td>
                <td className="p-3 tabular-nums">{rupees(x.total)}</td>
                <td className="p-3 text-xs">{x.status}</td>
                <td className="p-3 text-xs text-gray-500">{when(x.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-gray-400">{label}</dt>
      <dd className="mt-1 text-gray-900">{children}</dd>
    </div>
  );
}
