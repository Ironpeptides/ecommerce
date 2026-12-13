// components/auth/Can.tsx
"use client";

import { usePermissions } from "./PermissionsProvider";
import { hasPermissionClient } from "@/lib/auth/clientPermissions";

type Props = {
  /** single permission */
  permission?: string;
  /** OR logic: any of these grants access */
  anyOf?: string[];
  /** AND logic: all required */
  allOf?: string[];
  /** what to render when not allowed */
  fallback?: React.ReactNode;
  children: React.ReactNode;
};

export function Can({ permission, anyOf, allOf, fallback = null, children }: Props) {
  const perms = usePermissions();

  const allowed =
    (permission ? hasPermissionClient(perms, permission) : true) &&
    (anyOf ? anyOf.some((p) => hasPermissionClient(perms, p)) : true) &&
    (allOf ? allOf.every((p) => hasPermissionClient(perms, p)) : true);

  return allowed ? <>{children}</> : <>{fallback}</>;
}