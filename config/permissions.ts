// lib/auth/permissions.ts

// ─── Core primitives ────────────────────────────────────────────────

export const ACTIONS = ["create", "read", "update", "delete"] as const;
export type Action = (typeof ACTIONS)[number];

// lib/auth/permissions.ts
export const SCOPES = ["all", "own", "pii"] as const;
export type Scope = (typeof SCOPES)[number];

// Template literal type — typos caught at compile time.
// "orders.read", "orders.read.own", "orders.delete" all valid.
// "orders.delet" is a type error.
export type Permission =
  | "*"
  | `${string}.${Action}`
  | `${string}.${Action}.${Scope}`;

// ─── Module catalog ─────────────────────────────────────────────────

export interface PermissionModule {
  display: string;
  name: string;
  description?: string;
  /** Modules that typically only apply to the owning user (buyer-facing). */
  personal?: boolean;
}

export const PERMISSION_MODULES: PermissionModule[] = [
  { display: "Dashboard", name: "dashboard" },
  { display: "Users", name: "users" },
  { display: "Roles", name: "roles" },
  { display: "Sales", name: "sales" },
  { display: "Customers", name: "customers" },
  { display: "Orders", name: "orders", personal: true },
  { display: "Affiliate", name: "affiliate" },
  { display: "Reports", name: "reports" },
  { display: "Settings", name: "settings" },
  { display: "Categories", name: "categories" },
  { display: "Products", name: "products" },
  { display: "Blogs", name: "blogs" },
  { display: "Wishlist", name: "wishlist", personal: true },
  { display: "Reviews", name: "reviews", personal: true },
  { display: "Support", name: "support", personal: true },
  { display: "Cart", name: "cart", personal: true },
  { display: "Checkout", name: "checkout", personal: true },
  { display: "Profile", name: "profile", personal: true },
];

// Generate every permission string for a module.
export function modulePermissions(name: string): Permission[] {
  const perms: Permission[] = [
    `${name}.create`,
    `${name}.read`,
    `${name}.update`,
    `${name}.delete`,
  ];
  // Add `.own` variants for personal modules.
  const mod = PERMISSION_MODULES.find((m) => m.name === name);
  if (mod?.personal) {
    perms.push(
      `${name}.create.own`,
      `${name}.read.own`,
      `${name}.update.own`,
      `${name}.delete.own`,
    );
  }
  return perms;
}

const PII_MODULES = ["orders", "users", "customers"] as const;

// ─── All known permissions (the catalog) ────────────────────────────
export const ALL_PERMISSIONS: Permission[] = [
  ...PERMISSION_MODULES.flatMap((m) => modulePermissions(m.name)),
  // PII grants — only `.read.pii` exists for now
  ...PII_MODULES.map((m) => `${m}.read.pii` as Permission),
];

// permissions.ts
export function getAllPermissions(): string[] {
  return ALL_PERMISSIONS;
}
export function isValidPermission(p: string): p is Permission {
  return ALL_PERMISSIONS.includes(p as Permission) || p === "*";
}

// ─── Parsing ────────────────────────────────────────────────────────

export interface ParsedPermission {
  module: string;
  action: Action;
  scope?: Scope;
}

export function parsePermission(p: string): ParsedPermission | null {
  const parts = p.split(".");
  if (parts.length < 2) return null;
  const [module, action, scope] = parts;
  if (!ACTIONS.includes(action as Action)) return null;
  if (scope && !SCOPES.includes(scope as Scope)) return null;
  return {
    module,
    action: action as Action,
    scope: (scope as Scope) ?? undefined,
  };
}

// ─── The core check (used everywhere) ───────────────────────────────

/**
 * Returns true if `granted` permits `required`.
 *
 * Wildcard rules:
 *   "*"              → matches everything
 *   "orders.*"       → matches any action on orders (all scopes)
 *   "orders.read"    → matches orders.read and orders.read.own
 *   "orders.read.own"→ matches only orders.read.own
 *
 * The `.own` → `.all` implication is the key trick: if you have
 * `orders.read`, you can read any order. If you only have
 * `orders.read.own`, you can only read your own.
 */
export function hasPermission(
  granted: string[] | null | undefined,
  required: string,
): boolean {
  if (!granted || granted.length === 0) return false;

  // Super-admin shortcut.
  if (granted.includes("*")) return true;

  const parsed = parsePermission(required);
  if (!parsed) return false;

  const { module, action, scope } = parsed;
  if (scope === "pii") {
    return granted.includes(`${module}.${action}.pii`);
  }

  return granted.some((p) => {
    if (p === "*") return true;
    if (p === `${module}.*`) return true;

    const g = parsePermission(p);
    if (!g || g.module !== module || g.action !== action) return false;

    // Required is `.own` → any scope works (own or all).
    if (scope === "own") return true;

    // Required is `.all` (no scope) → only `.all` grants it.
    // `.own` does NOT grant `.all`.
    return !g.scope;
  });
}

export function hasAnyPermission(
  granted: string[] | null | undefined,
  required: string[],
): boolean {
  return required.some((r) => hasPermission(granted, r));
}

// ─── Role definitions ───────────────────────────────────────────────

export interface RoleDefinition {
  name: string;
  label: string;
  description: string;
  /** Inherit permissions from another role, then add/override. */
  inherits?: string;
  permissions: Permission[];
  /** Explicitly remove permissions inherited from parent. */
  deny?: Permission[];
}

export const ROLE_DEFINITIONS: RoleDefinition[] = [
  {
    name: "buyer",
    label: "Buyer",
    description: "Customer who browses and purchases products.",
    permissions: [
      "dashboard.read",
      "products.read",
      "categories.read",
      "blogs.read",
      // Own-scoped: buyers only touch their own stuff.
      "orders.create.own",
      "orders.read.own",
      "orders.update.own",
      "profile.read.own",
      "profile.update.own",
      "cart.create.own",
      "cart.read.own",
      "cart.update.own",
      "cart.delete.own",
      "checkout.create.own",
      "checkout.read.own",
      "reviews.create.own",
      "reviews.read.own",
      "reviews.update.own",
      "reviews.delete.own",
      "wishlist.create.own",
      "wishlist.read.own",
      "wishlist.update.own",
      "wishlist.delete.own",
      "support.create.own",
      "support.read.own",
    ],
  },
  {
    name: "staff",
    label: "Staff",
    description: "Employee who manages catalog and fulfils orders.",
    inherits: "buyer",
    permissions: [
      "products.create",
      "products.update",
      "categories.create",
      "categories.update",
      "orders.update", // all orders, not just own
      "sales.read",
      "affiliate.read",
    ],
  },
  {
    name: "manager",
    label: "Manager",
    description: "Manages customers, reports, and team oversight.",
    inherits: "staff",
    permissions: [
      "products.delete",
      "categories.delete",
      "customers.read",
      "customers.update",
      "reports.read",
      "sales.update",
      "users.read",
      "orders.read.pii",
      "users.read.pii",
    ],
  },
  {
    name: "admin",
    label: "Administrator",
    description: "Full system access.",
    inherits: "manager",
    permissions: ["*"], // wildcard — short-circuits everything
  },
];

// ─── Role resolution (handles inheritance + deny) ───────────────────

const roleMap = new Map(ROLE_DEFINITIONS.map((r) => [r.name, r]));

export function getRoleDefinition(name: string): RoleDefinition | undefined {
  return roleMap.get(name);
}

export function getEffectivePermissions(roleName: string): Permission[] {
  const role = roleMap.get(roleName);
  if (!role) return [];

  let perms: Set<Permission> = new Set(role.permissions);

  if (role.inherits) {
    const inherited = getEffectivePermissions(role.inherits);
    inherited.forEach((p) => perms.add(p));
  }

  // Apply deny list last.
  role.deny?.forEach((p) => perms.delete(p));

  return Array.from(perms);
}

export function getAllRoleNames(): string[] {
  return ROLE_DEFINITIONS.map((r) => r.name);
}

// ─── Validation (run at startup) ────────────────────────────────────

export interface ValidationIssue {
  role: string;
  permission: string;
  reason: "unknown" | "duplicate";
}

export function validateRoles(): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  for (const role of ROLE_DEFINITIONS) {
    const seen = new Set<string>();
    for (const p of role.permissions) {
      if (p === "*") continue;
      if (!isValidPermission(p)) {
        issues.push({ role: role.name, permission: p, reason: "unknown" });
      }
      if (seen.has(p)) {
        issues.push({ role: role.name, permission: p, reason: "duplicate" });
      }
      seen.add(p);
    }
  }

  return issues;
}

// Optional: in dev, fail fast.
if (process.env.NODE_ENV === "development") {
  const issues = validateRoles();
  if (issues.length > 0) {
    console.error("[permissions] Role definition issues:", issues);
  }
}


// ─── UI helpers (for the role-creation form) ─────────────────────────

export interface PermissionOption {
  action: Action;
  scope: "all" | "own";
  permission: string;
  label: string; // e.g. "Create", "Create (own only)"
}

export function getModulePermissionOptions(moduleName: string): PermissionOption[] {
  const mod = PERMISSION_MODULES.find((m) => m.name === moduleName);
  if (!mod) return [];

  const options: PermissionOption[] = [];
  for (const action of ACTIONS) {
    const label = action.charAt(0).toUpperCase() + action.slice(1);
    options.push({
      action,
      scope: "all",
      permission: `${moduleName}.${action}`,
      label,
    });
    if (mod.personal) {
      options.push({
        action,
        scope: "own",
        permission: `${moduleName}.${action}.own`,
        label: `${label} (own only)`,
      });
    }
  }
  return options;
}

export interface ModuleWithPermissions {
  display: string;
  name: string;
  description?: string;
  personal?: boolean;
  permissionOptions: PermissionOption[];
}

// This replaces the old `permissions` array — same purpose, richer shape.
export const PERMISSION_MODULES_UI: ModuleWithPermissions[] =
  PERMISSION_MODULES.map((m) => ({
    display: m.display,
    name: m.name,
    description: m.description,
    personal: m.personal,
    permissionOptions: getModulePermissionOptions(m.name),
  }));