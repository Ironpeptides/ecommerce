"use client";

// components/dashboard/Navbar.tsx — slim top bar.
// The hamburger + side sheet are gone: mobile navigation is the floating tab bar
// (MobileNav). ModeToggle was removed: the dashboard is dark-only now.

import React, { useEffect, useState } from "react";
import { Session } from "next-auth";
import { fetchUser } from "@/actions/profile";
import { NotificationMenu } from "../NotificationMenu";
import { UserDropdownMenu } from "../UserDropdownMenu";
import { useDashboardNav } from "./use-dashboard-nav";
import { Wordmark } from "./wordmark";

type UserData = { name: string; email: string; image: string | null };

const FALLBACK_AVATAR =
  "https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Screenshot%20(54)-NX3G1KANQ2p4Gupgnvn94OQKsGYzyU.png";

export default function Navbar({
  session,
  notifications = [],
}: {
  session: Session;
  // The old code typed this as the browser's global `Notification`, which is the wrong type.
  notifications?: React.ComponentProps<typeof NotificationMenu>["notifications"];
}) {
  const nav = useDashboardNav(session);
  const [userData, setUserData] = useState<UserData | null>(null);
  const userId = session?.user?.id;
  const PortalIcon = nav.portal.icon;

  useEffect(() => {
    async function loadUserData() {
      try {
        const data = await fetchUser(userId);
        setUserData(data.user ?? null);
      } catch (error) {
        console.error("Failed to fetch user data:", error);
      }
    }
    loadUserData();
  }, [userId]);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-[#2B2823] bg-[#09090B]/90 px-4 backdrop-blur-md sm:px-8 lg:h-20 lg:px-10">
      {/* Mobile: brand + portal. Desktop: page title. */}
      <div className="flex min-w-0 flex-1 items-center gap-3 lg:hidden">
        <Wordmark className="text-lg" />
        <span className="flex items-center gap-1.5 border border-[#C8A45D]/30 px-2 py-1 text-[9px] font-medium uppercase tracking-[0.2em] text-[#DFBE7A] sm:rounded-sm">
          <PortalIcon size={11} className="text-[#C8A45D]" />
          {nav.portal.label.replace(" Portal", "")}
        </span>
      </div>

      <div className="hidden min-w-0 flex-1 lg:block">
        <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-[#C8A45D]">
          {nav.current?.parent ?? nav.portal.sectionLabel}
        </p>
        <h1 className="mt-1 truncate font-serif text-2xl font-normal tracking-tight text-[#FAF9F6]">
          {nav.current?.title ?? "Overview"}
        </h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <NotificationMenu notifications={notifications} />
        <UserDropdownMenu
          username={session?.user?.name ?? ""}
          email={session?.user?.email ?? ""}
          avatarUrl={userData?.image ?? session?.user?.image ?? FALLBACK_AVATAR}
        />
      </div>
    </header>
  );
}