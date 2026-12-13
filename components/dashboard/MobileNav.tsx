"use client";

// components/dashboard/MobileNav.tsx
// Replaces the hamburger + side sheet on phones/tablets (< lg).
//
//  - Floating liquid-glass tab bar: the portal's 4 key pages + "More".
//  - "More" opens a bottom sheet "app launcher": searchable, grouped tiles,
//    every page the user is allowed to see (permission-filtered), plus sign out.
//
// Assumes your FloatingNav lives at the path below; adjust the import.

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { LayoutGrid, LogOut, Search, X } from "lucide-react";
import { Session } from "next-auth";
import { signOut } from "next-auth/react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FloatingNav } from "@/components/frontend/floating-nav";
import type { ResolvedItem } from "@/config/dashboard-nav";
import { useDashboardNav } from "./use-dashboard-nav";

type Tile = {
  key: string;
  title: string;
  href: string;
  icon: ResolvedItem["icon"];
  external?: boolean;
  active: boolean;
};

export default function MobileNav({ session }: { session: Session }) {
  const nav = useDashboardNav(session);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");

  const tabHref = (item: ResolvedItem) => item.href ?? item.children?.[0]?.href ?? "/dashboard";

  // 4 tabs: the portal's configured tabs first, padded with whatever else is visible.
  const tabs = useMemo(() => {
    const byId = new Map(nav.all.map((i) => [i.id, i]));
    const chosen = (nav.portal.mobileTabs ?? [])
      .map((id) => byId.get(id))
      .filter((i): i is ResolvedItem => !!i);
    for (const item of nav.all) {
      if (chosen.length >= 4) break;
      if (!chosen.includes(item) && !item.external) chosen.push(item);
    }
    return chosen.slice(0, 4);
  }, [nav.all, nav.portal.mobileTabs]);

  const tabActive = tabs.map((t) => nav.isItemActive(t));
  const moreActive = !tabActive.some(Boolean);

  const bottomItems = [
    ...tabs.map((t, i) => ({
      key: t.id,
      label: t.mobileLabel ?? t.title,
      href: tabHref(t),
      icon: t.icon,
      isActive: tabActive[i],
    })),
    {
      key: "more",
      label: "More",
      icon: LayoutGrid,
      onClick: () => setOpen(true),
      isActive: moreActive,
    },
  ];

  // ── Sheet content ──
  const groups = useMemo(() => {
    const quickAccess: Tile[] = [];
    const sections: { title: string; tiles: Tile[] }[] = [];
    for (const item of nav.all) {
      if (item.children?.length) {
        sections.push({
          title: item.title,
          tiles: item.children.map((c, j) => ({
            key: `${item.id}-${j}`,
            title: c.title,
            href: c.href,
            icon: item.icon,
            active: nav.isChildActive(c),
          })),
        });
      } else {
        quickAccess.push({
          key: item.id,
          title: item.title,
          href: item.href ?? "#",
          icon: item.icon,
          external: item.external,
          active: nav.isItemActive(item),
        });
      }
    }
    return { quickAccess, sections };
  }, [nav]);

  const needle = q.trim().toLowerCase();
  const results = useMemo(() => {
    if (!needle) return null;
    return [...groups.quickAccess, ...groups.sections.flatMap((s) => s.tiles)].filter((t) =>
      t.title.toLowerCase().includes(needle)
    );
  }, [needle, groups]);

  const close = () => {
    setOpen(false);
    setQ("");
  };

  const TileLink = ({ tile }: { tile: Tile }) => {
    const Icon = tile.icon;
    return (
      <Link
        href={tile.href}
        onClick={close}
        target={tile.external ? "_blank" : undefined}
        rel={tile.external ? "noopener noreferrer" : undefined}
        aria-current={tile.active ? "page" : undefined}
        className={`flex min-h-[92px] flex-col items-center justify-center gap-2.5 border p-3 text-center transition-colors duration-200 active:bg-[#C8A45D]/10 focus-visible:outline-none focus-visible:border-[#C8A45D] sm:rounded-sm ${
          tile.active
            ? "border-[#C8A45D]/60 bg-[#C8A45D]/10 text-[#DFBE7A]"
            : "border-[#2B2823] text-[#FAF9F6]/80 hover:border-[#C8A45D]/40"
        }`}
      >
        <Icon size={22} strokeWidth={1.4} className="text-[#C8A45D]" />
        <span className="text-[10px] font-medium uppercase leading-tight tracking-[0.14em]">
          {tile.title}
        </span>
      </Link>
    );
  };

  const Heading = ({ children }: { children: React.ReactNode }) => (
    <p className="pb-3 pt-6 text-[10px] font-medium uppercase tracking-[0.28em] text-[#C8A45D] first:pt-0">
      {children}
    </p>
  );

  return (
    <>
      <FloatingNav bottomItems={bottomItems} searchActive={false} />

      <Sheet open={open} onOpenChange={(v) => (v ? setOpen(true) : close())}>
        <SheetContent
          side="bottom"
          data-lenis-prevent
          className="flex max-h-[88dvh] flex-col border-t border-[#2B2823] bg-[#09090B] p-0 text-[#FAF9F6] [&>button]:hidden"
        >
          <SheetHeader className="shrink-0 space-y-4 border-b border-[#2B2823] p-5 text-left">
            <div className="flex items-center justify-between">
              <SheetTitle className="font-serif text-lg font-normal uppercase tracking-[0.18em] text-[#FAF9F6]">
                {nav.portal.label.replace(" Portal", "")} <span className="text-[#C8A45D]">menu</span>
              </SheetTitle>
              <button
                type="button"
                onClick={close}
                aria-label="Close menu"
                className="p-2 text-[#FAF9F6]/60 hover:text-[#DFBE7A]"
              >
                <X size={20} />
              </button>
            </div>

            <label className="relative block">
              <span className="sr-only">Search the menu</span>
              <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[#FAF9F6]/40" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Find a page..."
                className="h-12 w-full border border-[#2B2823] bg-[#141417] pl-11 pr-4 text-base text-[#FAF9F6] placeholder:text-[#FAF9F6]/40 focus:border-[#C8A45D] focus:outline-none sm:text-sm [&::-webkit-search-cancel-button]:hidden"
              />
            </label>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            {results ? (
              results.length > 0 ? (
                <div className="grid grid-cols-3 gap-2">
                  {results.map((t) => (
                    <TileLink key={t.key} tile={t} />
                  ))}
                </div>
              ) : (
                <p className="py-10 text-center text-sm text-[#FAF9F6]/50">
                  No pages match &ldquo;{q}&rdquo;
                </p>
              )
            ) : (
              <>
                {groups.quickAccess.length > 0 && (
                  <>
                    <Heading>Quick access</Heading>
                    <div className="grid grid-cols-3 gap-2">
                      {groups.quickAccess.map((t) => (
                        <TileLink key={t.key} tile={t} />
                      ))}
                    </div>
                  </>
                )}
                {groups.sections.map((s) => (
                  <React.Fragment key={s.title}>
                    <Heading>{s.title}</Heading>
                    <div className="grid grid-cols-3 gap-2">
                      {s.tiles.map((t) => (
                        <TileLink key={t.key} tile={t} />
                      ))}
                    </div>
                  </React.Fragment>
                ))}
              </>
            )}

            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="mt-8 flex h-12 w-full items-center justify-center gap-3 border border-[#2B2823] text-xs font-medium uppercase tracking-[0.2em] text-[#FAF9F6]/80 transition-colors hover:border-[#C8A45D] hover:text-[#DFBE7A] sm:rounded-sm"
            >
              <LogOut size={16} />
              Sign out
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}