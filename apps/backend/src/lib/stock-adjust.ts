export type Adjustment = { sku: string; quantity: number };

const MAX_LINES = 100;
const MAX_QTY = 10_000;

/** Validates the body Skyro Biller sends: `{ reference, adjustments: [{ sku, quantity }] }`. Quantity is a signed delta. */
export function parseAdjustments(body: unknown): { reference: string; adjustments: Adjustment[] } | { error: string } {
  const b = (body ?? {}) as { reference?: unknown; adjustments?: unknown };
  if (typeof b.reference !== "string" || !b.reference.trim() || b.reference.length > 64) {
    return { error: "reference must be 1 to 64 characters" };
  }
  if (!Array.isArray(b.adjustments) || b.adjustments.length === 0 || b.adjustments.length > MAX_LINES) {
    return { error: `adjustments must hold 1 to ${MAX_LINES} lines` };
  }
  const adjustments: Adjustment[] = [];
  for (const a of b.adjustments as { sku?: unknown; quantity?: unknown }[]) {
    if (typeof a?.sku !== "string" || !a.sku.trim() || a.sku.length > 64) return { error: "each line needs a sku" };
    if (!Number.isInteger(a.quantity) || a.quantity === 0 || Math.abs(a.quantity as number) > MAX_QTY) {
      return { error: "quantity must be a whole number other than 0" };
    }
    adjustments.push({ sku: a.sku.trim(), quantity: a.quantity as number });
  }
  return { reference: b.reference.trim(), adjustments };
}

/**
 * A counter sale already happened at the desk, so stock may not refuse it; it can only stop at zero.
 * Returns what to apply and how many units the website did not have (`short`).
 */
export function clampAdjustment(stocked: number, delta: number): { apply: number; short: number } {
  const apply = Math.max(delta, -Math.max(stocked, 0)) || 0; // `|| 0` turns -0 into 0
  return { apply, short: apply - delta };
}
