// lib/auth/guards.server.ts
import "server-only";
import { getAuthenticatedUser } from "@/config/useAuth";
import { redirect } from "next/navigation";
import { hasPermission } from "@/config/permissions";
import { ForbiddenError } from "./errors";

// Re-export so callers only need to know about this module.
// (Allowed here because this is a "server-only" module, not a "use server" module.)
export { ForbiddenError };

export async function assertPermission(required: string) {
  const user = await getAuthenticatedUser();
  if (!hasPermission(user.permissions, required)) {
    throw new ForbiddenError(required);
  }
  return user;
}

export async function requirePermission(required: string) {
  const user = await getAuthenticatedUser();
  if (!hasPermission(user.permissions, required)) {
    redirect("/dashboard?error=forbidden");
  }
  return user;
}