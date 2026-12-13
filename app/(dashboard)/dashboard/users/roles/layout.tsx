export const dynamic = "force-dynamic";


import { requirePermission } from "@/lib/auth/guards.server";
import React, { ReactNode } from "react";

export default async function Layout({ children }: { children: ReactNode }) {
await requirePermission("roles.read");
 
  return <div>{children}</div>;
}
