// lib/auth/redact.ts
import { maskEmail, maskName, maskPhone } from "./mask";

const REDACTED = "[redacted]";

/** Text PII → masked for display (still redacted, just prettier). */
const ORDER_BUYER_PII_MASK: Record<string, (v: string) => string> = {
  name: maskName,
  email: maskEmail,
  phone: maskPhone,
};

/** URL PII → nulled, because renderers can't parse a fake URL. */
const ORDER_PII_URL = ["buyerPaymentProof"] as const;

export function redactOrder<
  T extends {
    user?: Record<string, unknown> | null;
    buyerPaymentProof?: string | null;
  },
>(order: T, opts: { showPii: boolean }): T {
  if (opts.showPii) return order;

  const safe: Record<string, unknown> = { ...order };

  if (safe.user && typeof safe.user === "object") {
    const safeUser: Record<string, unknown> = { ...safe.user };
    for (const [key, mask] of Object.entries(ORDER_BUYER_PII_MASK)) {
      const value = safeUser[key];
      if (typeof value === "string") safeUser[key] = mask(value);
    }
    safe.user = safeUser;
  }

  for (const key of ORDER_PII_URL) {
    if (key in safe) safe[key] = null;
  }

  return safe as T;
}

const USER_PII_MASK: Record<string, (v: string) => string> = {
  email: maskEmail,
  phone: maskPhone,
  // name is generally not PII on the user's own record, so leave it visible
};

const USER_PII_URL = ["image"] as const;

export function redactUser<T extends Record<string, unknown>>(
  user: T,
  opts: { showPii: boolean },
): T {
  if (opts.showPii) return user;

  const safe: Record<string, unknown> = { ...user };

  for (const [key, mask] of Object.entries(USER_PII_MASK)) {
    const value = safe[key];
    if (typeof value === "string") safe[key] = mask(value);
  }
  for (const key of USER_PII_URL) {
    if (key in safe) safe[key] = null;
  }

  return safe as T;
}