import { describe, expect, it } from "vitest";
import { clampAdjustment, parseAdjustments } from "../apps/backend/src/lib/stock-adjust";

describe("stock adjustment request", () => {
  it("accepts a valid body and trims the reference and skus", () => {
    expect(parseAdjustments({ reference: " SKY/26-27/0001:sale ", adjustments: [{ sku: " m-2207 ", quantity: -2 }] })).toEqual({
      reference: "SKY/26-27/0001:sale",
      adjustments: [{ sku: "m-2207", quantity: -2 }],
    });
  });

  it("rejects missing references, empty lists, zero and fractional quantities", () => {
    expect("error" in parseAdjustments({ adjustments: [{ sku: "A", quantity: 1 }] })).toBe(true);
    expect("error" in parseAdjustments({ reference: "r", adjustments: [] })).toBe(true);
    expect("error" in parseAdjustments({ reference: "r", adjustments: [{ sku: "A", quantity: 0 }] })).toBe(true);
    expect("error" in parseAdjustments({ reference: "r", adjustments: [{ sku: "A", quantity: 1.5 }] })).toBe(true);
    expect("error" in parseAdjustments({ reference: "r", adjustments: [{ sku: "A", quantity: 10_001 }] })).toBe(true);
    expect("error" in parseAdjustments(null)).toBe(true);
  });
});

describe("stock clamp", () => {
  it("applies a sale in full when stock covers it", () => {
    expect(clampAdjustment(5, -2)).toEqual({ apply: -2, short: 0 });
  });
  it("stops at zero and reports the units the website did not have", () => {
    expect(clampAdjustment(1, -3)).toEqual({ apply: -1, short: 2 });
    expect(clampAdjustment(0, -1)).toEqual({ apply: 0, short: 1 });
  });
  it("restocks without limit", () => {
    expect(clampAdjustment(0, 4)).toEqual({ apply: 4, short: 0 });
  });
});
