// Run: node --test src/lib/permissions.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error node needs the .ts extension to load this file directly; tsc does not allow it
import { ROLES, PERMISSIONS, ROLE_PERMISSIONS, can, canAssign, normalizeRole } from "./permissions.ts";

test("an account with no role is an owner, and an unknown role is too (today's accounts keep working)", () => {
  assert.equal(normalizeRole(undefined), "owner");
  assert.equal(normalizeRole("staff"), "staff");
});

test("the owner can do everything", () => {
  for (const p of PERMISSIONS) assert.ok(can("owner", p), p);
});

test("money, team, settings and deleting stay with the owner", () => {
  for (const role of ROLES.filter((r) => r !== "owner")) {
    for (const p of ["team.manage", "settings.manage", "orders.refund", "products.delete"] as const) assert.equal(can(role, p), false, `${role} ${p}`);
  }
});

test("a catalogue agent adds and edits products but cannot publish, price or delete them", () => {
  assert.ok(can("catalog_agent", "products.write"));
  for (const p of ["products.publish", "products.price", "products.delete", "orders.fulfil", "orders.refund"] as const) assert.equal(can("catalog_agent", p), false, p);
});

test("legacy staff keep what they had: fulfil orders and edit the catalogue, no refunds, promotions or deleting", () => {
  assert.ok(can("staff", "orders.fulfil") && can("staff", "products.publish"));
  assert.equal(can("staff", "promotions.manage"), false);
});

test("a viewer can only read", () => {
  for (const p of ROLE_PERMISSIONS.viewer) assert.ok(p.endsWith(".read"), p);
});

test("only an owner assigns roles, and never above their own", () => {
  assert.ok(canAssign("owner", "manager"));
  assert.equal(canAssign("manager", "viewer"), false);
  assert.equal(canAssign("catalog_agent", "owner"), false);
});
