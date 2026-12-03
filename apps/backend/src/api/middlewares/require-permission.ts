import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { can, normalizeRole, type Permission, type Role } from "../../lib/permissions";

/**
 * The signed-in admin's role and whether the account is switched off.
 * The role lives in the Medusa user's metadata (`role`); no role means owner, so existing accounts keep working.
 * A suspended account (`disabled: true`) is refused everywhere, even with a valid token.
 */
export async function operatorOf(req: MedusaRequest): Promise<{ id: string; email: string; role: Role; disabled: boolean } | null> {
  const userId = (req as any).auth_context?.actor_id;
  if (!userId) return null;
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as any;
  const { data } = await query.graph({ entity: "user", fields: ["id", "email", "metadata"], filters: { id: userId } });
  const user = (data as any[])?.[0];
  if (!user) return null;
  return { id: user.id, email: user.email, role: normalizeRole(user.metadata?.role), disabled: user.metadata?.disabled === true };
}

/** Route guard: the caller's role must hold the permission. The backend is the source of truth, the screens only hide things. */
export const requirePermission = (permission: Permission) =>
  async (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    const operator = await operatorOf(req).catch(() => null);
    if (!operator) return res.status(401).json({ message: "Authentication required" });
    if (operator.disabled) return res.status(403).json({ message: "This account has been switched off." });
    if (!can(operator.role, permission)) return res.status(403).json({ message: "Your role cannot do this." });
    (req as any).operator = operator;
    return next();
  };
