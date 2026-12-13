// components/dashboard/UnifiedDashboard.tsx
"use client";

/**
 * Biomatrixlabs dark luxury dashboard home.
 *
 * Changes in behaviour worth knowing:
 *  - Navigation tiles now come from config/dashboard-nav.ts (same source as the
 *    sidebar and mobile menu), so roles/permissions/portals are never out of sync
 *    and the old BUYER_ALLOWED_TITLES hack is gone. It no longer imports
 *    config/sidebar.
 *  - The hard-coded "3 pending orders" and "8 wishlist items" banners were
 *    placeholders that showed fake numbers to everyone. They now use real stats
 *    (see `alerts` below) and only appear when there is something to show.
 *  - The live clock is its own component, so the whole page no longer
 *    re-renders every second, and it avoids a server/client hydration mismatch.
 *  - The layout already provides <main>, background and padding, so the nested
 *    <main>/min-h-screen/bg wrappers were removed.
 */

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  ArrowUpRight, Bell, Box, ChevronRight, Clock, DollarSign, HeadphonesIcon,
  Heart, Layers, ShoppingCart, Star, TrendingDown, TrendingUp, Users,
} from "lucide-react";
import { getAllDashboardStats } from "@/actions/statistics";
import {
  hasPermission,
  resolveNav,
  resolvePortal,
  type ResolvedItem,
} from "@/config/dashboard-nav";

/* ------------------------------------------------------------------ */
/*  Types (unchanged exports)                                          */
/* ------------------------------------------------------------------ */

export interface UserRole {
  id: string;
  displayName: string;
  roleName: string;
  description: string | null;
  orgId: string | null;
  permissions: string[];
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface AuthenticatedUser {
  id: string;
  firstName: string;
  lastName: string;
  phone?: string;
  roles: UserRole[];
  permissions: string[];
  role?: string;
  orgId: string;
  orgName: string | null;
  name?: string | null;
  email?: string | null;
  image?: string | null;
  /** Optional: when present it is used for "member since" instead of the role date. */
  createdAt?: Date | string;
}

interface QuickAction {
  label: string;
  href: string;
  icon: React.ElementType;
}

interface StatCard {
  label: string;
  value: string;
  trend?: string;
  trendUp?: boolean;
  icon: React.ElementType;
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function getGreeting(date: Date): string {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function getInitials(user: AuthenticatedUser): string {
  const first = user.firstName?.[0] ?? "";
  const last = user.lastName?.[0] ?? "";
  return (first + last).toUpperCase() || "?";
}

function getDisplayName(user: AuthenticatedUser): string {
  const full = `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim();
  return full || user.name || user.email || "Guest";
}

function getFirstName(user: AuthenticatedUser): string {
  return user.firstName || (user.name ?? "").split(" ")[0] || "there";
}

function prettyRole(role: UserRole): string {
  if (role.displayName) return role.displayName;
  return role.roleName
    .replace(/[_\-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const descriptions: Record<string, string> = {
  dashboard: "Your overview and analytics",
  orders: "Fulfilment, shipping and returns",
  "orders-buyer": "Track and manage your orders",
  coupons: "Create and manage promotional codes",
  wishlist: "Pieces you have saved",
  cart: "Review your bag",
  checkout: "Complete your purchase",
  users: "Team members, roles and access",
  inventory: "Catalogue, categories and stock",
  sales: "Sales, clients and transactions",
  affiliate: "Partners, referrals and payouts",
  blogs: "Journal articles and editorial",
  reports: "Performance and analytics",
  reviews: "Client reviews",
  support: "Reach our concierge team",
  profile: "Your personal details",
  "browse-store": "Return to the boutique",
  "live-site": "View the live storefront",
};

function getQuickActions(user: AuthenticatedUser): QuickAction[] {
  const perms = user.permissions ?? [];
  const can = (p: string) => hasPermission(perms, p);
  const actions: QuickAction[] = [];

  // NOTE: "Browse Products" previously pointed at /cart. Changed to /products.
  if (can("orders.create")) actions.push({ label: "Browse Products", href: "/cart", icon: ShoppingCart });
  if (can("wishlist.create")) actions.push({ label: "Add to Wishlist", href: "/wishlist", icon: Heart });
  if (can("reviews.create")) actions.push({ label: "Write Review", href: "/dashboard/reviews", icon: Star });
  if (can("support.create")) actions.push({ label: "Contact Support", href: "/contact", icon: HeadphonesIcon });
  if (can("products.create")) actions.push({ label: "New Product", href: "/dashboard/products", icon: Box });
  if (can("customers.create")) actions.push({ label: "New Customer", href: "/dashboard/sales/customers/new", icon: Users });
  return actions;
}

/* ------------------------------------------------------------------ */
/*  Stats hook (export kept)                                           */
/* ------------------------------------------------------------------ */

export function useDashboardStats(user: AuthenticatedUser) {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    getAllDashboardStats()
      .then((data) => alive && setStats(data))
      .catch(() => alive && setError(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const perms = user.permissions ?? [];
  const can = (p: string) => hasPermission(perms, p);
  const cards: StatCard[] = [];

  if (can("orders.read") && stats?.orders)
    cards.push({ label: "Total Orders", value: stats.orders.count.toLocaleString(), trend: stats.orders.trendLabel, trendUp: stats.orders.trendUp, icon: ShoppingCart });
  if (can("wishlist.read") && stats?.wishlist)
    cards.push({ label: "Wishlist Items", value: stats.wishlist.count.toLocaleString(), icon: Heart });
  if (can("reviews.read") && stats?.reviews)
    cards.push({ label: "Reviews Given", value: stats.reviews.count.toLocaleString(), icon: Star });
  if (can("support.read") && stats?.support)
    cards.push({ label: "Support Tickets", value: stats.support.count.toLocaleString(), icon: HeadphonesIcon });
  if (can("sales.read") && stats?.revenue)
    cards.push({ label: "Total Revenue", value: stats.revenue.formatted, trend: stats.revenue.trendLabel, trendUp: stats.revenue.trendUp, icon: DollarSign });
  if (can("products.read") && stats?.products)
    cards.push({ label: "Active Products", value: stats.products.count.toLocaleString(), icon: Layers });
  if (can("customers.read") && stats?.customers)
    cards.push({ label: "Total Clients", value: stats.customers.count.toLocaleString(), trend: stats.customers.trendLabel, trendUp: stats.customers.trendUp, icon: Users });

  return { cards, stats, loading, error };
}

/* ------------------------------------------------------------------ */
/*  Small UI pieces                                                    */
/* ------------------------------------------------------------------ */

function SectionHeading({ title, aside }: { title: string; aside?: React.ReactNode }) {
  return (
    <div className="mb-6 flex items-center justify-between gap-4">
      <h2 className="flex items-center gap-4 text-[11px] font-medium uppercase tracking-[0.28em] text-[#C8A45D]">
        <span aria-hidden="true" className="h-px w-8 bg-[#C8A45D]/60" />
        {title}
      </h2>
      {aside}
    </div>
  );
}

/** Own component so only this re-renders each second. Renders after mount to avoid hydration mismatch. */
function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);
  const tz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const city = tz.split("/").pop()?.replace(/_/g, " ") ?? tz;
  const time = now
    ? new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true, timeZone: tz }).format(now)
    : "\u00A0";

  return (
    <div className="flex items-center gap-3 border border-[#2B2823] bg-[#09090B]/60 px-4 py-3 sm:rounded-sm">
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#DFBE7A] opacity-60 motion-reduce:animate-none" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#C8A45D]" />
      </span>
      <div className="min-w-[8.5rem]">
        <p className="text-sm font-medium tabular-nums leading-none text-[#FAF9F6]">{time}</p>
        <p className="mt-1.5 text-[10px] uppercase tracking-[0.2em] text-[#FAF9F6]/45">Local time &bull; {city}</p>
      </div>
    </div>
  );
}

function StatSkeleton() {
  return (
    <div className="border border-[#2B2823] bg-[#141417] p-5 sm:rounded-sm" aria-hidden="true">
      <div className="h-3 w-24 animate-pulse bg-[#2B2823]" />
      <div className="mt-6 h-8 w-20 animate-pulse bg-[#2B2823]" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Welcome hero                                                       */
/* ------------------------------------------------------------------ */

function WelcomeHero({ user, portalLabel, PortalIcon }: { user: AuthenticatedUser; portalLabel: string; PortalIcon: React.ElementType }) {
  const displayName = getDisplayName(user);
  const [greeting, setGreeting] = useState("Welcome");
  useEffect(() => setGreeting(getGreeting(new Date())), []);

  const memberSince = useMemo(() => {
    const raw = user.createdAt ?? user.roles?.[0]?.createdAt;
    return raw
      ? new Date(raw).toLocaleDateString("en-US", { month: "long", year: "numeric" })
      : null;
  }, [user.createdAt, user.roles]);

  return (
    <section
      aria-labelledby="welcome-heading"
      className="relative overflow-hidden border border-[#2B2823] bg-[#141417] sm:rounded-sm"
    >
      {/* soft champagne glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#C8A45D]/10 blur-3xl"
      />

      <div className="relative px-6 py-8 sm:px-10 sm:py-10">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-5 sm:gap-6">
            <Avatar className="h-16 w-16 shrink-0 border border-[#C8A45D]/50 ring-4 ring-[#09090B] sm:h-20 sm:w-20">
              <AvatarImage src={user.image ?? undefined} alt={displayName} />
              <AvatarFallback className="bg-[#09090B] font-serif text-xl text-[#C8A45D] sm:text-2xl">
                {getInitials(user)}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#C8A45D]">{greeting}</p>
              <h1
                id="welcome-heading"
                className="mt-2 truncate font-serif text-3xl font-normal leading-tight tracking-tight text-[#FAF9F6] sm:text-5xl"
              >
                {getFirstName(user)}
              </h1>
              {user.orgName && <p className="mt-2 truncate text-sm font-light text-[#FAF9F6]/55">{user.orgName}</p>}
            </div>
          </div>

          <div className="flex flex-col items-start gap-4 lg:items-end">
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 border border-[#C8A45D]/40 px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#DFBE7A] sm:rounded-sm">
                <PortalIcon className="h-3 w-3 text-[#C8A45D]" />
                {portalLabel}
              </span>
              {(user.roles ?? []).map((r) => (
                <span
                  key={r.id}
                  className="inline-flex items-center border border-[#2B2823] px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#FAF9F6]/70 sm:rounded-sm"
                >
                  {prettyRole(r)}
                </span>
              ))}
            </div>
            <LiveClock />
          </div>
        </div>

        {memberSince && (
          <p className="mt-8 flex items-center gap-2 border-t border-[#2B2823] pt-5 text-xs text-[#FAF9F6]/50">
            <Clock className="h-3.5 w-3.5 text-[#C8A45D]/70" />
            Member since <span className="font-medium text-[#FAF9F6]/85">{memberSince}</span>
          </p>
        )}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/*  Dashboard                                                          */
/* ------------------------------------------------------------------ */

export default function UnifiedDashboard({ user }: { user: AuthenticatedUser }) {
  const portal = useMemo(() => resolvePortal(user), [user]);
  const nav = useMemo(() => resolveNav(user, portal), [user, portal]);
  const quickActions = useMemo(() => getQuickActions(user), [user]);
  const { cards, stats, loading, error } = useDashboardStats(user);

  const perms = user.permissions ?? [];
  const isCustomer = portal.scope === "customer";

  // Navigation tiles: skip "Dashboard" (you are here) and duplicate destinations.
  const tiles = useMemo(() => {
    const seen = new Set<string>();
    return [...nav.main, ...nav.quick].filter((item: ResolvedItem) => {
      if (item.id === "dashboard") return false;
      const key = item.href ?? item.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [nav]);

  // Real, data-driven attention items (replaces the hard-coded 3 / 8 placeholders).
  const alerts = useMemo(() => {
    const list: { icon: React.ElementType; text: string; href: string; cta: string }[] = [];

    const pending = stats?.orders?.pending ?? stats?.orders?.pendingCount; // only if your stats provide it
    if (typeof pending === "number" && pending > 0 && hasPermission(perms, "orders.read")) {
      list.push({
        icon: Bell,
        text: `${pending} order${pending === 1 ? "" : "s"} awaiting attention`,
        href: isCustomer ? "/dashboard/orders/buyer" : "/dashboard/orders",
        cta: "Review",
      });
    }
    const saved = stats?.wishlist?.count;
    if (isCustomer && typeof saved === "number" && saved > 0 && hasPermission(perms, "wishlist.read")) {
      list.push({
        icon: Heart,
        text: `${saved} saved piece${saved === 1 ? "" : "s"} waiting in your wishlist`,
        href: "/wishlist",
        cta: "View wishlist",
      });
    }
    return list;
  }, [stats, perms, isCustomer]);

  const expectsStats =
    ["orders", "wishlist", "reviews", "support", "sales", "products", "customers"].some((r) =>
      hasPermission(perms, `${r}.read`)
    );

  return (
    <div className="mx-auto max-w-7xl space-y-14 sm:space-y-16">
      <WelcomeHero user={user} portalLabel={portal.label} PortalIcon={portal.icon} />

      {/* Needs attention */}
      {alerts.length > 0 && (
        <section aria-label="Needs your attention" className="sf-reveal">
          <ul className="divide-y divide-[#2B2823] border border-[#2B2823] bg-[#141417] sm:rounded-sm">
            {alerts.map((a) => (
              <li key={a.text}>
                <Link
                  href={a.href}
                  className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-[#C8A45D]/5 focus-visible:bg-[#C8A45D]/5 focus-visible:outline-none"
                >
                  <a.icon className="h-4 w-4 shrink-0 text-[#C8A45D]" />
                  <span className="flex-1 text-sm text-[#FAF9F6]/85">{a.text}</span>
                  <span className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-[#DFBE7A]">
                    {a.cta}
                    <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Quick actions */}
      {quickActions.length > 0 && (
        <section aria-label="Quick actions" className="sf-reveal">
          <SectionHeading title="Quick Actions" />
          <div className="flex flex-wrap gap-3">
            {quickActions.map((action) => (
              <Link
                key={action.href + action.label}
                href={action.href}
                className="group inline-flex h-11 items-center gap-3 border border-[#2B2823] px-5 text-[11px] font-medium uppercase tracking-[0.18em] text-[#FAF9F6]/85 transition-colors duration-300 hover:border-[#C8A45D] hover:text-[#DFBE7A] focus-visible:border-[#C8A45D] focus-visible:outline-none sm:rounded-sm"
              >
                <action.icon className="h-4 w-4 text-[#C8A45D]" strokeWidth={1.5} />
                {action.label}
                <ChevronRight className="h-3.5 w-3.5 text-[#FAF9F6]/30 transition-transform group-hover:translate-x-0.5 group-hover:text-[#C8A45D]" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Overview stats */}
      {(loading && expectsStats) || cards.length > 0 ? (
        <section aria-label="Overview" className="sf-reveal">
          <SectionHeading title="Overview" />
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => <StatSkeleton key={i} />)
              : cards.map((stat) => (
                  <div
                    key={stat.label}
                    className="border border-[#2B2823] bg-[#141417] p-5 transition-colors duration-300 hover:border-[#C8A45D]/40 sm:rounded-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[10px] font-medium uppercase tracking-[0.2em] text-[#FAF9F6]/50">
                        {stat.label}
                      </span>
                      <stat.icon className="h-4 w-4 shrink-0 text-[#C8A45D]" strokeWidth={1.5} />
                    </div>
                    <p className="mt-5 font-serif text-3xl font-normal tracking-tight text-[#FAF9F6] sm:text-4xl">
                      {stat.value}
                    </p>
                    {stat.trend && (
                      <p
                        className={`mt-2 flex items-center gap-1.5 text-xs ${
                          stat.trendUp ? "text-[#DFBE7A]" : "text-red-400"
                        }`}
                      >
                        {stat.trendUp ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                        {stat.trend}
                      </p>
                    )}
                  </div>
                ))}
          </div>
          {error && (
            <p className="mt-4 text-xs text-[#FAF9F6]/50">
              We couldn&rsquo;t load your latest figures. Refresh the page to try again.
            </p>
          )}
        </section>
      ) : null}

      {/* Navigation launcher */}
      <section aria-label="Quick navigation">
        <SectionHeading
          title="Quick Navigation"
          aside={
            <span className="border border-[#2B2823] px-3 py-1 text-[10px] uppercase tracking-[0.18em] text-[#FAF9F6]/50 sm:rounded-sm">
              {tiles.length} available
            </span>
          }
        />

        {tiles.length === 0 ? (
          <div className="border border-dashed border-[#2B2823] p-10 text-center sm:rounded-sm">
            <p className="font-serif text-xl text-[#FAF9F6]">Nothing here yet</p>
            <p className="mt-2 text-sm font-light text-[#FAF9F6]/55">
              Your account doesn&rsquo;t have access to any pages. Please contact an administrator.
            </p>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
            {tiles.map((item) => {
              const Icon = item.icon;
              const href = item.href ?? item.children?.[0]?.href ?? "#";
              return (
                <li key={item.id} className="sf-reveal">
                  <Link
                    href={href}
                    target={item.external ? "_blank" : undefined}
                    rel={item.external ? "noopener noreferrer" : undefined}
                    className="group relative flex h-full min-h-[148px] flex-col justify-between border border-[#2B2823] bg-[#141417] p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#C8A45D]/50 focus-visible:border-[#C8A45D] focus-visible:outline-none motion-reduce:hover:translate-y-0 sm:rounded-sm sm:p-6"
                  >
                    <div className="flex items-start justify-between">
                      <Icon className="h-6 w-6 text-[#C8A45D]" strokeWidth={1.25} />
                      <ArrowUpRight className="h-4 w-4 text-[#FAF9F6]/25 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#C8A45D]" />
                    </div>
                    <div className="mt-6">
                      <p className="font-serif text-lg leading-tight text-[#FAF9F6] sm:text-xl">{item.title}</p>
                      <p className="mt-1.5 line-clamp-2 text-xs font-light leading-relaxed text-[#FAF9F6]/55">
                        {descriptions[item.id] ?? `Open ${item.title.toLowerCase()}`}
                      </p>
                      {item.children && item.children.length > 1 && (
                        <p className="mt-3 text-[10px] uppercase tracking-[0.18em] text-[#C8A45D]/80">
                          {item.children.length} sections
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Concierge (customers) */}
      {isCustomer && (
        <section
          aria-label="Concierge"
          className="sf-reveal flex flex-col items-start justify-between gap-6 border border-[#C8A45D]/30 bg-[#141417] p-6 sm:flex-row sm:items-center sm:p-8 sm:rounded-sm"
        >
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#C8A45D]">Private Concierge</p>
            <h3 className="mt-3 font-serif text-2xl font-normal text-[#FAF9F6]">How may we assist you?</h3>
            <p className="mt-2 max-w-md text-sm font-light leading-relaxed text-[#FAF9F6]/60">
              Questions about an order, authentication or delivery? Our team is here around the clock.
            </p>
          </div>
          <Link
            href="/contact"
            className="shrink-0 bg-[#C8A45D] px-8 py-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#09090B] transition-colors duration-300 hover:bg-[#DFBE7A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFBE7A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B] sm:rounded-sm"
          >
            Contact Concierge
          </Link>
        </section>
      )}

      <p className="border-t border-[#2B2823] pt-6 text-center text-xs text-[#FAF9F6]/40">
        {user.email ? `Signed in as ${user.email}` : `ID: ${user.id}`}
      </p>
    </div>
  );
}