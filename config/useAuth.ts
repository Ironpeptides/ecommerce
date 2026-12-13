// lib/auth.ts (or config/useAuth.ts — whichever is your canonical location)
import { getServerSession } from "next-auth/next";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { authOptions } from "./auth";

export interface AuthenticatedUser {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  roles: Role[];
  permissions: string[];
  role: string;
  orgId: string;
  orgName: string | null;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

/**
 * Server-only. Redirects to /login if not authenticated.
 * Call ONLY from authenticated contexts (guards.server.ts, dashboard
 * server actions). Do NOT call from public pages/components — that
 * causes the redirect-to-login bug on public routes.
 */
export async function getAuthenticatedUser(): Promise<AuthenticatedUser> {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  return session.user as AuthenticatedUser;
}