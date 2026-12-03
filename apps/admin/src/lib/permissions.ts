// Copy of apps/backend/src/lib/permissions.ts: keep the two identical (apps/admin/scripts/check-permissions-sync.mjs fails the build if they drift).
// Who can do what in the admin. One map, no imports, so the backend middleware, the admin screens and the tests all read the same rules.
// The backend is the source of truth: screens only use this to hide or disable what a role cannot do.

export const ROLES = ["owner", "manager", "staff", "catalog_agent", "fulfilment_agent", "support_agent", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  staff: "Staff (legacy)",
  catalog_agent: "Catalogue agent",
  fulfilment_agent: "Fulfilment agent",
  support_agent: "Support agent",
  viewer: "Viewer",
};

export const PERMISSIONS = [
  "products.read", "products.write", "products.publish", "products.price", "products.delete",
  "catalog.write", // categories, brands, media, inventory
  "orders.read", "orders.fulfil", "orders.refund",
  "returns.manage", "support.manage", "moderation.manage",
  "customers.read", "customers.write",
  "content.write", "promotions.manage",
  "analytics.read", "payments.read",
  "settings.manage", "terminals.manage",
  "team.manage", "audit.read", "review.approve",
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ALL: Permission[] = [...PERMISSIONS];
const without = (list: Permission[], drop: Permission[]) => list.filter((p) => !drop.includes(p));

// Money, configuration, team and deleting are the owner's. A manager runs the shop day to day.
const MANAGER = without(ALL, ["team.manage", "settings.manage", "orders.refund", "terminals.manage", "promotions.manage", "products.delete"]);

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: ALL,
  manager: MANAGER,
  // The one role that existed before: everything the old `requireOwner` did not block, so current staff accounts keep working unchanged.
  staff: without(MANAGER, ["audit.read", "review.approve"]),
  // Adds and edits products as drafts. Publishing, price changes and deleting wait for a manager or owner to approve.
  catalog_agent: ["products.read", "products.write", "catalog.write", "orders.read"],
  fulfilment_agent: ["products.read", "orders.read", "orders.fulfil", "returns.manage", "customers.read"],
  support_agent: ["products.read", "orders.read", "customers.read", "support.manage", "moderation.manage"],
  viewer: ["products.read", "orders.read", "customers.read", "analytics.read", "payments.read"],
};

export const isRole = (value: unknown): value is Role => typeof value === "string" && (ROLES as readonly string[]).includes(value);

// No role on an account means owner: the accounts that exist today were all created that way
export const normalizeRole = (value: unknown): Role => (isRole(value) ? value : "owner");

export const can = (role: Role, permission: Permission): boolean => ROLE_PERMISSIONS[role].includes(permission);

// A role may only hand out roles that are not above it, and only an owner manages the team at all
export const RANK: Record<Role, number> = { owner: 6, manager: 5, staff: 4, catalog_agent: 3, fulfilment_agent: 3, support_agent: 3, viewer: 1 };
export const canAssign = (actor: Role, target: Role): boolean => can(actor, "team.manage") && RANK[actor] >= RANK[target];
