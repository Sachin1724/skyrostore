"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/ui/confirm-dialog";

type Props = { id: string; name: string; status: "pending" | "approved" | "revoked"; onDone?: () => void };

/** Approve, revoke and rename one billing computer. The server refuses anyone who is not an owner. */
export function TerminalActions({ id, name, status, onDone }: Props) {
  const router = useRouter();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/terminals/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error || "Could not update");
      return;
    }
    router.refresh();
    onDone?.();
  }

  async function approve() {
    const ok = await confirm({
      title: `Approve "${name}"?`,
      description: "This computer will be able to issue invoices with the shared numbers and see every invoice.",
      confirmLabel: "Approve",
    });
    if (ok) send({ action: "approve" });
  }

  async function revoke() {
    const ok = await confirm({
      title: `Revoke "${name}"?`,
      description: "It is locked out on its next action. Invoices it already issued stay. You can approve it again later.",
      confirmLabel: "Revoke",
    });
    if (ok) send({ action: "revoke" });
  }

  function rename() {
    const next = window.prompt("Computer name", name)?.trim();
    if (next && next !== name) send({ action: "rename", name: next });
  }

  const btn = "rounded border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "approved" ? (
        <button type="button" onClick={approve} disabled={busy} className="rounded bg-gray-900 px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-50">
          {status === "revoked" ? "Approve again" : "Approve"}
        </button>
      ) : null}
      {status !== "revoked" ? (
        <button type="button" onClick={revoke} disabled={busy} className={`${btn} text-red-700`}>
          Revoke
        </button>
      ) : null}
      <button type="button" onClick={rename} disabled={busy} className={btn}>
        Rename
      </button>
      {error ? <span role="alert" className="text-xs text-red-700">{error}</span> : null}
    </div>
  );
}
