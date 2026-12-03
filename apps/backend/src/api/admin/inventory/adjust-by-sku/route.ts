import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { clampAdjustment, parseAdjustments } from "../../../../lib/stock-adjust";

type Result = { sku: string; status: "applied" | "short" | "not_found" | "not_tracked" | "not_stocked"; applied?: number; short?: number };

/**
 * Skyro Biller's counter sales move the website stock: POST { reference, adjustments: [{ sku, quantity }] },
 * quantity negative for a sale, positive for a cancelled sale. `reference` is unique per action (the biller
 * sends "<invoice>:sale" and "<invoice>:restock"), so a retry of the same one changes nothing.
 *
 * ponytail: the reference check and the adjustment are not one transaction; two simultaneous retries of the
 * same reference could both apply. The biller sends one at a time per invoice, so a lock is not worth it yet.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const parsed = parseAdjustments(req.body);
  if ("error" in parsed) return res.status(400).json({ message: parsed.error });

  const audit = req.scope.resolve("audit") as any;
  const inventory = req.scope.resolve(Modules.INVENTORY) as any;
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as any;

  const [seen] = await audit.listAuditLogs({ action: "stock_adjust", entity_type: "stock_reference", entity_id: parsed.reference });
  if (seen) return res.json({ ok: true, already_applied: true });

  const { data: locations } = await query.graph({ entity: "stock_location", fields: ["id"], pagination: { take: 1, skip: 0 } });
  const locationId = locations?.[0]?.id as string | undefined;
  if (!locationId) return res.status(409).json({ message: "The store has no stock location" });

  // SKUs are matched ignoring case: the biller upper-cases them.
  const wanted = [...new Set(parsed.adjustments.flatMap((a) => [a.sku, a.sku.toUpperCase(), a.sku.toLowerCase()]))];
  const { data: variants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "sku", "manage_inventory", "inventory_items.inventory_item_id", "inventory_items.required_quantity"],
    filters: { sku: wanted },
  });
  const bySku = new Map<string, any>((variants as any[]).map((v) => [String(v.sku).toUpperCase(), v]));

  const results: Result[] = [];
  for (const a of parsed.adjustments) {
    const variant = bySku.get(a.sku.toUpperCase());
    if (!variant) {
      results.push({ sku: a.sku, status: "not_found" });
      continue;
    }
    if (!variant.manage_inventory || !(variant.inventory_items ?? []).length) {
      results.push({ sku: a.sku, status: "not_tracked" });
      continue;
    }
    let applied = 0;
    let short = 0;
    let stocked = false;
    for (const link of variant.inventory_items) {
      const { data: levels } = await query.graph({
        entity: "inventory_level",
        fields: ["stocked_quantity"],
        filters: { inventory_item_id: link.inventory_item_id, location_id: locationId },
      });
      const level = levels?.[0];
      if (!level) continue;
      stocked = true;
      const { apply, short: gap } = clampAdjustment(Number(level.stocked_quantity), a.quantity * Number(link.required_quantity ?? 1));
      if (apply !== 0) await inventory.adjustInventory(link.inventory_item_id, locationId, apply);
      applied += apply;
      short += gap;
    }
    results.push(!stocked ? { sku: a.sku, status: "not_stocked" } : short > 0 ? { sku: a.sku, status: "short", applied, short } : { sku: a.sku, status: "applied", applied });
  }

  await audit.createAuditLogs({
    actor_id: "skyro-biller",
    action: "stock_adjust",
    entity_type: "stock_reference",
    entity_id: parsed.reference,
    after_json: JSON.stringify(results),
  });
  return res.json({ ok: true, results });
}
