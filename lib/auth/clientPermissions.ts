
"use client";

export function hasPermissionClient(
  granted: string[] | null | undefined,
  required: string,
): boolean {
  if (!granted || granted.length === 0) return false;
  if (granted.includes("*")) return true;

  const [module, action] = required.split(".");
  if (!module || !action) return false;

  return granted.some((p) => {
    if (p === "*") return true;
    if (p === `${module}.*`) return true;
    // simple prefix match: "orders.read" matches "orders.read" and "orders.read.own"
    return p === required || p === `${module}.${action}.own`;
  });
}