import { describe, expect, it } from "vitest";
import { ONLINE_WINDOW_MS, presence, timeAgo } from "../apps/admin/src/lib/terminal-status";

const NOW = Date.parse("2026-12-03T10:00:00Z");
const ago = (ms: number) => new Date(NOW - ms).toISOString();

describe("terminal presence", () => {
  it("is online within the window, offline after it, never without a heartbeat", () => {
    expect(presence(ago(30_000), NOW)).toBe("online");
    expect(presence(ago(ONLINE_WINDOW_MS), NOW)).toBe("online");
    expect(presence(ago(ONLINE_WINDOW_MS + 1000), NOW)).toBe("offline");
    expect(presence(null, NOW)).toBe("never");
    expect(presence("not a date", NOW)).toBe("never");
  });

  it("describes how long ago in plain words", () => {
    expect(timeAgo(ago(10_000), NOW)).toBe("just now");
    expect(timeAgo(ago(3 * 60_000), NOW)).toBe("3 min ago");
    expect(timeAgo(ago(5 * 3600_000), NOW)).toBe("5 h ago");
    expect(timeAgo(ago(2 * 86400_000), NOW)).toBe("2 d ago");
    expect(timeAgo(null, NOW)).toBe("never");
  });
});
