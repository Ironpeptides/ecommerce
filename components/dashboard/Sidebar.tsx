"use client";

// components/dashboard/Sidebar.tsx — desktop (lg+) sidebar. Mobile uses MobileNav.

import React, { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ChevronRight, LogOut } from "lucide-react";
import { Session } from "next-auth";
import { signOut } from "next-auth/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getInitials } from "@/lib/generateInitials";
import type { ResolvedItem } from "@/config/dashboard-nav";
import { useDashboardNav, type DashboardNav } from "./use-dashboard-nav";
import { Wordmark } from "./wordmark";

const rowBase =
  "group relative flex min-h-11 w-full items-center gap-3 px-3 text-[12px] font-medium uppercase tracking-[0.16em] " +
  "transition-colors duration-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#C8A45D]/60 sm:rounded-sm";
const rowActive = "bg-[#C8A45D]/10 text-[#DFBE7A]";
const rowIdle = "text-[#FAF9F6]/60 hover:bg-[#FAF9F6]/[0.04] hover:text-[#FAF9F6]";

function ActiveBar({ active }: { active: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`absolute inset-y-2 left-0 w-0.5 bg-[#C8A45D] transition-opacity duration-200 ${
        active ? "opacity-100" : "opacity-0"
      }`}
    />
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="px-3 pb-3 pt-6 text-[10px] font-medium uppercase tracking-[0.28em] text-[#C8A45D]/80 first:pt-0">
      {children}
    </p>
  );
}

function NavRow({ item, nav }: { item: ResolvedItem; nav: DashboardNav }) {
  const Icon = item.icon;
  const active = nav.isItemActive(item);
  const hasChildren = !!item.children?.length;
  const [open, setOpen] = useState(active);
  const panelId = useId();

  // Auto-open the group that contains the current page.
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  if (!hasChildren) {
    return (
      <li>
        <Link
          href={item.href ?? "#"}
          target={item.external ? "_blank" : undefined}
          rel={item.external ? "noopener noreferrer" : undefined}
          aria-current={active ? "page" : undefined}
          className={`${rowBase} ${active ? rowActive : rowIdle}`}
        >
          <ActiveBar active={active} />
          <Icon size={17} strokeWidth={1.5} className={active ? "text-[#C8A45D]" : "text-[#FAF9F6]/45 group-hover:text-[#C8A45D]"} />
          <span className="flex-1">{item.title}</span>
        </Link>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={panelId}
        className={`${rowBase} ${active ? rowActive : rowIdle}`}
      >
        <ActiveBar active={active} />
        <Icon size={17} strokeWidth={1.5} className={active ? "text-[#C8A45D]" : "text-[#FAF9F6]/45 group-hover:text-[#C8A45D]"} />
        <span className="flex-1 text-left">{item.title}</span>
        <ChevronRight
          size={15}
          className={`text-[#FAF9F6]/40 transition-transform duration-300 ${open ? "rotate-90 text-[#C8A45D]" : ""}`}
        />
      </button>

      <div
        id={panelId}
        className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
        // `inert` keeps collapsed links out of the tab order
        {...(!open ? ({ inert: "" } as any) : {})}
      >
        <ul className="ml-[26px] overflow-hidden border-l border-[#2B2823]">
          {item.children!.map((child, j) => {
            const childActive = nav.isChildActive(child);
            return (
              <li key={`${child.href}-${j}`}>
                <Link
                  href={child.href}
                  aria-current={childActive ? "page" : undefined}
                  className={`relative flex min-h-9 items-center pl-5 pr-3 text-[12px] tracking-[0.06em] transition-colors duration-200 focus-visible:outline-none focus-visible:text-[#DFBE7A] ${
                    childActive ? "text-[#DFBE7A]" : "text-[#FAF9F6]/55 hover:text-[#FAF9F6]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute -left-px top-1/2 h-4 w-px -translate-y-1/2 bg-[#C8A45D] transition-opacity ${
                      childActive ? "opacity-100" : "opacity-0"
                    }`}
                  />
                  {child.title}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </li>
  );
}

export default function Sidebar({ session }: { session: Session }) {
  const nav = useDashboardNav(session);
  const { portal } = nav;
  const PortalIcon = portal.icon;
  const user = session.user;

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[280px] flex-col border-r border-[#2B2823] bg-[#09090B] text-[#FAF9F6] lg:flex">
      <div className="flex h-20 shrink-0 items-center border-b border-[#2B2823] px-7">
        <Wordmark className="text-xl" />
      </div>

      {/* Portal badge */}
      <div className="px-6 pt-6">
        <div className="flex items-center gap-2.5 border border-[#C8A45D]/30 px-3 py-2 text-[10px] font-medium uppercase tracking-[0.22em] text-[#DFBE7A] sm:rounded-sm">
          <PortalIcon size={13} className="text-[#C8A45D]" />
          {portal.label}
        </div>
      </div>

      {/* data-lenis-prevent: keeps this panel scrolling natively when Lenis is on */}
      <nav aria-label="Dashboard" data-lenis-prevent className="flex-1 overflow-y-auto px-4 py-6">
        {nav.main.length > 0 && (
          <>
            <SectionLabel>{portal.sectionLabel}</SectionLabel>
            <ul className="space-y-0.5">
              {nav.main.map((item) => (
                <NavRow key={item.id} item={item} nav={nav} />
              ))}
            </ul>
          </>
        )}

        {nav.quick.length > 0 && (
          <>
            <SectionLabel>Quick Links</SectionLabel>
            <ul className="space-y-0.5">
              {nav.quick.map((item) => (
                <NavRow key={item.id} item={item} nav={nav} />
              ))}
            </ul>
          </>
        )}
      </nav>

      {/* Signed-in user */}
      <div className="shrink-0 border-t border-[#2B2823] p-4">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 border border-[#2B2823]">
            <AvatarImage src={user?.image ?? ""} alt="" />
            <AvatarFallback className="bg-[#141417] text-xs text-[#C8A45D]">
              {getInitials(user?.name)}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-[#FAF9F6]">{user?.name}</p>
            <p className="truncate text-[11px] text-[#FAF9F6]/50">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            aria-label="Sign out"
            className="p-2 text-[#FAF9F6]/50 transition-colors hover:text-[#DFBE7A] focus-visible:text-[#DFBE7A] focus-visible:outline-none"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}