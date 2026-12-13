// orders/layout.tsx
import { requirePermission } from "@/lib/auth/guards.server";
import React, { ReactNode } from "react";

export default async function Layout({ children }: { children: ReactNode }) {
  // Lowest common denominator — everyone with *any* order access passes.
  // The individual pages decide what to do (redirect buyers, gate admin, etc.).
  await requirePermission("orders.read.own");
  return <div>{children}</div>;
}