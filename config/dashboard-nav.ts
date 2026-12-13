// config/dashboard-nav.ts
// Replaces config/sidebar2.ts AND the duplicated buyerSidebarLinks / portalConfig /
// getUserRole code that lived in both Sidebar.tsx and Navbar.tsx.
//
// HOW IT WORKS
//  1. A user's role name is resolved to a PORTAL (resolvePortal).
//     Known roles come from the `portals` registry. Unknown roles are handled
//     dynamically: a portal is generated from the role name, so a brand-new
//     role works with zero code changes.
//  2. Every nav item is declared ONCE in `navItems`, with the permission it
//     needs and (optionally) who it is for. The menu is derived from that.
//  3. Visible menu = portal scope  ∩  optional `portals` allow-list  ∩  permissions.
//
// ADDING A ROLE
//  - Zero-config: create the role in your DB. It gets a "<Role> Portal" with every
//    item its permissions allow (staff scope).
//  - Custom look/tabs: add one entry to `portals` below.
//  - Role-specific page: add `portals: ["role_key"]` to an item.

import type { LucideIcon } from "lucide-react";
import {
  Home, Ticket, Package, Heart, ShoppingCart, ShoppingBag, CircleDollarSign,
  Star, Headphones, User, Users, BaggageClaim, Book, BarChart4, LayoutGrid,
  ExternalLink, ShieldCheck, Store,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

/** One permission, or an array meaning "any of these". Omit = no permission needed. */
export type Permission = string | string[];

/** staff = management-style menu, customer = shopper-style menu. */
export type PortalScope = "staff" | "customer";

export interface NavChild {
  title: string;
  href: string;
  permission?: Permission;
}

export interface NavItem {
  id: string;
  title: string;
  /** Shorter label for the mobile tab bar (optional). */
  mobileLabel?: string;
  icon: LucideIcon;
  href?: string;
  permission?: Permission;
  /** Which portal scopes see this item. Default: all. */
  scope?: PortalScope | "all";
  /** Optional extra allow-list of portal keys. */
  portals?: string[];
  /** "quick" items render under "Quick links". Default "main". */
  group?: "main" | "quick";
  external?: boolean;
  children?: NavChild[];
}

export interface ResolvedItem extends Omit<NavItem, "children"> {
  children?: NavChild[];
}

export interface PortalDefinition {
  key: string;
  label: string;
  icon: LucideIcon;
  sectionLabel: string;
  scope: PortalScope;
  /** Item ids shown as the 4 mobile tabs (a "More" tab is always added). */
  mobileTabs?: string[];
}

/* ------------------------------------------------------------------ */
/*  Portal registry (optional customisation per role)                  */
/* ------------------------------------------------------------------ */

export const portals: PortalDefinition[] = [
  {
    key: "buyer",
    label: "Buyer Portal",
    icon: ShoppingBag,
    sectionLabel: "My Account",
    scope: "customer",
    mobileTabs: ["orders-buyer", "wishlist", "cart", "profile"],
  },
  {
    key: "affiliate", // matches the old "affiliate_" role (see normalizeRole)
    label: "Affiliate Portal",
    icon: Users,
    sectionLabel: "My Account",
    scope: "staff",
    mobileTabs: ["dashboard", "affiliate", "reviews", "profile"],
  },
  {
    key: "admin",
    label: "Admin Portal",
    icon: LayoutGrid,
    sectionLabel: "Management",
    scope: "staff",
    mobileTabs: ["dashboard", "orders", "inventory", "sales"],
  },
  // Example of a custom role:
  // { key: "store_manager", label: "Manager Portal", icon: Store, sectionLabel: "Store",
  //   scope: "staff", mobileTabs: ["dashboard", "orders", "inventory", "reports"] },
];

/** Used when a user has no roles and no buyer signal (matches previous behaviour). */
const DEFAULT_PORTAL_KEY = "admin";

/* ------------------------------------------------------------------ */
/*  Navigation items (declared once)                                   */
/* ------------------------------------------------------------------ */

export const navItems: NavItem[] = [
  // ── Staff ──
  { id: "dashboard", title: "Dashboard", icon: Home, href: "/dashboard", permission: "dashboard.read", scope: "staff" },

  // ── Customer ──
  { id: "orders-buyer", title: "My Orders", mobileLabel: "Orders", icon: Package, href: "/dashboard/orders/buyer", permission: "orders.read.own", scope: "customer" },

  // ── Staff ──
  { id: "orders", title: "Orders", icon: ShoppingCart, href: "/dashboard/orders", permission: "orders.read", scope: "staff" },
  { id: "coupons", title: "Coupons", icon: Ticket, href: "/dashboard/coupons", permission: "orders.read", scope: "staff" },

  // ── Customer ──
  { id: "wishlist", title: "Wishlist", icon: Heart, href: "/wishlist", permission: "wishlist.read.own", scope: "customer" },
  { id: "cart", title: "Cart", icon: ShoppingCart, href: "/cart", permission: "cart.read.own", scope: "customer" },
  { id: "checkout", title: "Checkout", icon: ShoppingBag, href: "/cart", permission: "checkout.read.own", scope: "customer" },

  // ── Staff ──
  {
    id: "users", title: "Users", icon: Users, href: "/dashboard/users", permission: "users.read", scope: "staff",
    children: [
      { title: "All Users", href: "/dashboard/users", permission: "users.read" },
      { title: "Roles", href: "/dashboard/users/roles", permission: "roles.read" },
      { title: "Change Password", href: "/dashboard/change-password", permission: "profile.update" },
    ],
  },
  {
    id: "inventory", title: "Inventory", icon: BaggageClaim, href: "/dashboard/products", permission: "products.read", scope: "staff",
    children: [
      { title: "Categories", href: "/dashboard/products?tab=categories", permission: "categories.read" },
      { title: "Products", href: "/dashboard/products", permission: "products.read" },
      { title: "Stock Levels", href: "/dashboard/inventory", permission: "products.read" },
    ],
  },
  {
    id: "sales", title: "Sales", icon: CircleDollarSign, href: "/dashboard/sales", permission: "sales.read", scope: "staff",
    children: [
      { title: "All Sales", href: "/dashboard/sales", permission: "sales.read" },
      { title: "Customers", href: "/dashboard/sales?tab=customers", permission: "customers.read" },
      { title: "Transactions", href: "/dashboard/sales?tab=transactions", permission: "sales.read" },
    ],
  },

  // ── Shared (staff + customer) ──
  {
    id: "affiliate", title: "Affiliate", icon: CircleDollarSign, href: "/dashboard/affiliate", permission: "affiliate.read",
    children: [
      { title: "All Affiliates", href: "/dashboard/affiliate", permission: "affiliate.read" },
      { title: "Customers", href: "/dashboard/affiliate?tab=customers", permission: "customers.read" },
      { title: "Transactions", href: "/dashboard/affiliate?tab=transactions", permission: "affiliate.read" },
    ],
  },

  // ── Staff ──
  {
    id: "blogs", title: "Journal", icon: Book, href: "/dashboard/blogs", permission: "blogs.read", scope: "staff",
    children: [
      { title: "Blogs", href: "/dashboard/blogs", permission: "blogs.read" },
      // Leftover from the old template: rename or delete when ready.
      { title: "Peptides", href: "/dashboard/peptides", permission: "sales.read" },
    ],
  },
  {
    id: "reports", title: "Reports", icon: BarChart4, href: "/dashboard/reports", permission: "reports.read", scope: "staff",
    children: [
      { title: "Product Report", href: "/dashboard/reports", permission: "reports.read" },
      // These two point at the same page as above. Give them their own routes/tabs.
      { title: "Customers Report", href: "/dashboard/reports", permission: "reports.read" },
      { title: "Sales Report", href: "/dashboard/reports", permission: "reports.read" },
    ],
  },

  // ── Shared ──
  { id: "reviews", title: "Reviews", icon: Star, href: "/dashboard/reviews", permission: "reviews.read.own" },
  { id: "support", title: "Support", icon: Headphones, href: "/contact", permission: "support.read", scope: "customer" },
  { id: "profile", title: "Profile", icon: User, href: "/dashboard/profile", permission: "profile.read" },

  // ── Customer ──
  { id: "browse-store", title: "Browse Store", mobileLabel: "Store", icon: LayoutGrid, href: "/", permission: "categories.read", scope: "customer" },

  // ── Quick links ──
  { id: "live-site", title: "Live Website", icon: ExternalLink, href: "/", scope: "staff", group: "quick", external: true },
];

/* ------------------------------------------------------------------ */
/*  Roles → portal                                                     */
/* ------------------------------------------------------------------ */

/** "Affiliate_ " → "affiliate", "Store Manager" → "store_manager" */
export function normalizeRole(name: string): string {
  return name.toLowerCase().trim().replace(/[\s\-]+/g, "_").replace(/^_+|_+$/g, "");
}

function titleCase(key: string): string {
  return key.split("_").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

/** Dynamic portal for any role that is not in the registry. */
function createFallbackPortal(key: string): PortalDefinition {
  return {
    key,
    label: `${titleCase(key)} Portal`,
    icon: ShieldCheck,
    sectionLabel: "Workspace",
    scope: "staff",
  };
}

export function resolvePortal(user: any): PortalDefinition {
  const names: string[] = (Array.isArray(user?.roles) ? user.roles : [])
    .map((r: any) => r?.roleName)
    .filter((n: unknown): n is string => typeof n === "string" && n.trim().length > 0)
    .map(normalizeRole);

  // First role that has a registered portal wins.
  for (const name of names) {
    const hit = portals.find((p) => p.key === name);
    if (hit) return hit;
  }
  // Roles exist but none is registered: build a portal from the first role.
  if (names.length > 0) return createFallbackPortal(names[0]);

  // No roles: same legacy rule as before.
  if (Array.isArray(user?.permissions) && user.permissions.includes("cart.read")) {
    return portals.find((p) => p.key === "buyer")!;
  }
  return portals.find((p) => p.key === DEFAULT_PORTAL_KEY)!;
}

/* ------------------------------------------------------------------ */
/*  Permissions                                                        */
/* ------------------------------------------------------------------ */

/**
 * true if the user holds the permission. Also honours "*" (everything) and
 * "resource.*" (everything on a resource), so you can grant a role broad access
 * without listing every permission.
 */
export function hasPermission(userPerms: string[], required?: Permission): boolean {
  if (!required) return true;
  const list = Array.isArray(required) ? required : [required];
  if (list.length === 0) return true;
  if (userPerms.includes("*")) return true;
  return list.some((perm) => {
    if (userPerms.includes(perm)) return true;
    const resource = perm.split(".")[0];
    return userPerms.includes(`${resource}.*`);
  });
}

export function resolveNav(user: any, portal: PortalDefinition) {
  const perms: string[] = Array.isArray(user?.permissions) ? user.permissions : [];

  const visible: ResolvedItem[] = navItems
    .filter((item) => {
      const scopeOk = !item.scope || item.scope === "all" || item.scope === portal.scope;
      const portalOk = !item.portals || item.portals.includes(portal.key);
      return scopeOk && portalOk && hasPermission(perms, item.permission);
    })
    .map((item) =>
      item.children
        ? { ...item, children: item.children.filter((c) => hasPermission(perms, c.permission)) }
        : item
    )
    .filter((item) => !item.children || item.children.length > 0);

  return {
    main: visible.filter((i) => i.group !== "quick"),
    quick: visible.filter((i) => i.group === "quick"),
  };
}

/* ------------------------------------------------------------------ */
/*  Active-state matching                                              */
/* ------------------------------------------------------------------ */

/**
 * Handles three cases the old exact-match check missed:
 *  - nested routes (/dashboard/orders/123 keeps "Orders" active)
 *  - links with ?tab= (Categories vs Products on the same page)
 *  - /dashboard itself only matching exactly
 */
export function isHrefActive(href: string, pathname: string, tab: string | null): boolean {
  const [path, query = ""] = href.split("?");
  const wantTab = new URLSearchParams(query).get("tab");

  if (wantTab) return pathname === path && tab === wantTab;
  if (pathname === path) return !tab; // tab-less link is inactive while a tab is selected
  if (path === "/dashboard" || path === "/") return false;
  return pathname.startsWith(path + "/");
}