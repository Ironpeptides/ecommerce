"use client";

// components/dashboard/use-dashboard-nav.ts
// One hook used by Sidebar, Navbar and MobileNav, so role, permissions and
// active-state logic exist in exactly one place.
//
// NOTE: useSearchParams() needs a <Suspense> boundary above the components that
// call this hook. The layout below already provides them.

import { useMemo } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Session } from "next-auth";
import {
  resolvePortal,
  resolveNav,
  isHrefActive,
  type ResolvedItem,
  type NavChild,
} from "@/config/dashboard-nav";

export function useDashboardNav(session: Session) {
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  const user = session.user;

  const base = useMemo(() => {
    const portal = resolvePortal(user);
    const { main, quick } = resolveNav(user, portal);
    return { portal, main, quick, all: [...main, ...quick] };
  }, [user]);

  const isChildActive = (child: NavChild) => isHrefActive(child.href, pathname, tab);

  const isItemActive = (item: ResolvedItem): boolean => {
    if (item.external) return false;
    if (item.children?.length) return item.children.some(isChildActive);
    return item.href ? isHrefActive(item.href, pathname, tab) : false;
  };

  // Current page, for the top bar title / breadcrumb.
  let current: { title: string; parent?: string } | null = null;
  for (const item of base.all) {
    if (item.external) continue;
    const child = item.children?.find(isChildActive);
    if (child) {
      current = { title: child.title, parent: item.title };
      break;
    }
    if (!item.children?.length && isItemActive(item)) {
      current = { title: item.title };
      break;
    }
  }

  return { ...base, pathname, tab, isItemActive, isChildActive, current };
}

export type DashboardNav = ReturnType<typeof useDashboardNav>;