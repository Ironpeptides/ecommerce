// components/auth/useHasPermission.ts
"use client";
import { usePermissions } from "./PermissionsProvider";
import { hasPermissionClient } from "@/lib/auth/clientPermissions";

export function useHasPermission(required: string) {
  const perms = usePermissions();
  return hasPermissionClient(perms, required);
}

export function useHasAnyPermission(required: string[]) {
  const perms = usePermissions();
  return required.some((p) => hasPermissionClient(perms, p));
}