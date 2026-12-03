/** A billing computer sends a heartbeat every minute; two missed beats and it counts as offline. */
export const ONLINE_WINDOW_MS = 2 * 60 * 1000;

export type Presence = "online" | "offline" | "never";

export function presence(lastSeenAt: string | null | undefined, now = Date.now()): Presence {
  if (!lastSeenAt) return "never";
  const seen = Date.parse(lastSeenAt);
  if (!Number.isFinite(seen)) return "never";
  return now - seen <= ONLINE_WINDOW_MS ? "online" : "offline";
}

/** "just now", "3 min ago", "5 h ago", "2 d ago". */
export function timeAgo(iso: string | null | undefined, now = Date.now()): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return "never";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export const EVENT_LABELS: Record<string, string> = {
  registered: "Computer registered, waiting for approval",
  signed_in: "Signed in",
  approved: "Approved",
  revoked: "Revoked",
  renamed: "Renamed",
  machine_mismatch: "Signed in from a different computer than the one registered",
  sync_error: "Sync problem",
};
