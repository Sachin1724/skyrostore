/**
 * HSN codes and the CGST/SGST vs IGST split, for the admin-printed GST invoice.
 * Mirrors apps/storefront/src/lib/hsn.ts so a customer's copy and the warehouse's copy agree.
 * Only confirmed codes are mapped: an unclassified component prints "Confirm HSN", never a guess.
 */
const HSN_BY_COMPONENT_TYPE: Record<string, string> = {
  MOTOR: "8501",
  ESC: "8504",
  BATTERY: "8507",
  PROPELLER: "8807",
  FRAME: "8807",
  COMPLETE_UAV: "8806",
};

export function hsnForItem(componentType?: string | null): string {
  return (componentType && HSN_BY_COMPONENT_TYPE[componentType]) || "Confirm HSN";
}

// Supplier is registered in Odisha (GST state code 21).
export function isIntraState(province?: string | null): boolean {
  return (province || "").trim().toLowerCase() === "odisha";
}

const GST_RATE = 0.18;

/** Splits a GST-inclusive amount into taxable value and CGST+SGST (same state) or IGST (other state). */
export function splitGst(amountInclGst: number, intraState: boolean) {
  const taxable = amountInclGst / (1 + GST_RATE);
  const tax = amountInclGst - taxable;
  return intraState ? { taxable, cgst: tax / 2, sgst: tax / 2, igst: 0 } : { taxable, cgst: 0, sgst: 0, igst: tax };
}

/** Amounts are held in paise. */
export const inr = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format((paise || 0) / 100);
