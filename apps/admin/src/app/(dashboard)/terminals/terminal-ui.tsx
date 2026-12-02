import { presence } from "@/lib/terminal-status";

// No "use client": the list (client) and the detail page (server) both render these.
export const STATUS_STYLE: Record<string, string> = {
  approved: "bg-green-100 text-green-800",
  pending: "bg-amber-100 text-amber-800",
  revoked: "bg-red-100 text-red-800",
};

export function PresenceDot({ lastSeen }: { lastSeen: string | null }) {
  const p = presence(lastSeen);
  const on = p === "online";
  return (
    <span className="inline-flex items-center gap-1.5 text-xs">
      <span aria-hidden className={`h-2 w-2 rounded-full ${on ? "bg-green-500" : "bg-gray-300"}`} />
      <span className={on ? "font-medium text-green-700" : "text-gray-500"}>{on ? "Online" : p === "never" ? "Never seen" : "Offline"}</span>
    </span>
  );
}
