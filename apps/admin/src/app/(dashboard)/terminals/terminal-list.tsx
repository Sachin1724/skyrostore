"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { TerminalRow } from "@/lib/biller";
import { timeAgo } from "@/lib/terminal-status";
import { TerminalActions } from "./terminal-actions";
import { PresenceDot, STATUS_STYLE } from "./terminal-ui";

/** The terminal list. Re-reads every 30 seconds so "online" and "last seen" stay true while the page is open. */
export function TerminalList({ initial }: { initial: TerminalRow[] }) {
  const [rows, setRows] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [, tick] = useState(0);

  const reload = useCallback(async () => {
    const res = await fetch("/api/terminals", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) {
      setError("Could not refresh. Showing the last data.");
      return;
    }
    setError(null);
    setRows((await res.json()).terminals);
  }, []);

  useEffect(() => {
    const t = setInterval(reload, 30_000);
    const clock = setInterval(() => tick((n) => n + 1), 15_000);
    return () => {
      clearInterval(t);
      clearInterval(clock);
    };
  }, [reload]);

  if (rows.length === 0) {
    return <p className="mt-6 text-sm text-gray-500">No billing computer has registered yet. Install Skyro Biller on one and sign in under Settings, Cloud.</p>;
  }

  return (
    <div className="mt-4">
      {error ? <p role="status" className="mb-2 text-xs text-amber-700">{error}</p> : null}
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
            <tr>
              <th className="p-3">Computer</th>
              <th className="p-3">Status</th>
              <th className="p-3">Connection</th>
              <th className="p-3">Version</th>
              <th className="p-3">Invoices</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((t) => (
              <tr key={t.user_id}>
                <td className="p-3">
                  <Link href={`/terminals/${t.user_id}`} className="font-medium text-gray-900 hover:underline">
                    {t.name}
                  </Link>
                  <p className="text-xs text-gray-500">{t.email || "login unknown"}</p>
                  <p className="font-mono text-[11px] text-gray-400">{t.machine_id.slice(0, 10)}</p>
                </td>
                <td className="p-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[t.status]}`}>{t.status}</span>
                </td>
                <td className="p-3">
                  <PresenceDot lastSeen={t.last_seen_at} />
                  <p className="text-xs text-gray-500">seen {timeAgo(t.last_seen_at)}</p>
                </td>
                <td className="p-3 text-xs text-gray-600">{t.app_version ?? "-"}</td>
                <td className="p-3 text-xs text-gray-600">
                  {t.issued}
                  {t.last_number ? <span className="block font-mono text-gray-400">last {t.last_number}</span> : null}
                </td>
                <td className="p-3">
                  <TerminalActions id={t.user_id} name={t.name} status={t.status} onDone={reload} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
