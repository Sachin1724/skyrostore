"use client";

import { useState } from "react";

type Price = { amount: number; currency_code: string };
type Variant = { id: string; title?: string; sku?: string | null; manage_inventory?: boolean; prices?: Price[] };

/** One row per variant: edit SKU and rupee price. Prices are held in paise, shown in rupees. */
export function VariantPricing({ productId, variants }: { productId: string; variants: Variant[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-gray-200 text-gray-500 uppercase tracking-wider font-medium">
          <tr>
            <th className="pb-2">Variant</th>
            <th className="pb-2">SKU</th>
            <th className="pb-2">Price (₹)</th>
            <th className="pb-2">Inventory</th>
            <th className="pb-2" />
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {variants.map((v) => (
            <VariantRow key={v.id} productId={productId} variant={v} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function VariantRow({ productId, variant }: { productId: string; variant: Variant }) {
  const inr = variant.prices?.find((p) => p.currency_code === "inr");
  const [sku, setSku] = useState(variant.sku ?? "");
  const [price, setPrice] = useState(inr ? String(inr.amount / 100) : "");
  const [state, setState] = useState<{ kind: "idle" | "saving" | "saved" | "error"; msg?: string }>({ kind: "idle" });
  const dirty = sku !== (variant.sku ?? "") || price !== (inr ? String(inr.amount / 100) : "");

  async function save() {
    setState({ kind: "saving" });
    const res = await fetch(`/api/products/${productId}/variants/${variant.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sku, ...(price ? { price: Number(price) } : {}) }),
    });
    const data = await res.json().catch(() => ({}));
    setState(res.ok ? { kind: "saved" } : { kind: "error", msg: data.error || "Could not save" });
  }

  return (
    <tr>
      <td className="py-2.5 font-medium text-gray-900">{variant.title}</td>
      <td className="py-2.5 pr-3">
        <input aria-label={`SKU for ${variant.title}`} value={sku} onChange={(e) => setSku(e.target.value)} className="w-36 rounded-md border border-gray-300 px-2 py-1 font-mono text-xs" />
      </td>
      <td className="py-2.5 pr-3">
        <input aria-label={`Price in rupees for ${variant.title}`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} className="w-28 rounded-md border border-gray-300 px-2 py-1 text-xs tabular-nums" />
      </td>
      <td className="py-2.5 text-gray-600">{variant.manage_inventory ? "Tracked" : "Unmanaged"}</td>
      <td className="py-2.5 text-right">
        <button type="button" onClick={save} disabled={!dirty || state.kind === "saving"} className="rounded-md border border-gray-300 px-3 py-1 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          {state.kind === "saving" ? "Saving…" : "Save"}
        </button>
        {state.kind === "saved" && !dirty ? <span className="ml-2 text-green-700">Saved</span> : null}
        {state.kind === "error" ? <span role="alert" className="ml-2 text-red-700">{state.msg}</span> : null}
      </td>
    </tr>
  );
}
