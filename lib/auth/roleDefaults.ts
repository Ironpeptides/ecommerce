// lib/auth/roleDefaults.ts
import {
  getRoleDefinition,
  getEffectivePermissions,
} from "@/config/permissions";


export function getUserRoleTemplate(roleName: string) {
  const def = getRoleDefinition(roleName);
  if (!def) {
    throw new Error(
      `Role "${roleName}" is not defined in ROLE_DEFINITIONS`,
    );
  }
  return {
    displayName: def.label,
    roleName: def.name,
    description: def.description,
    permissions: getEffectivePermissions(def.name), // Permission[] → string[]
  };
}

// Named exports so existing imports keep working.
export const BUYER_USER_ROLE = getUserRoleTemplate("buyer");
export const STAFF_USER_ROLE = getUserRoleTemplate("staff");
export const MANAGER_USER_ROLE = getUserRoleTemplate("manager");
export const ADMIN_USER_ROLE = getUserRoleTemplate("admin");