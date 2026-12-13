// lib/auth/mask.ts

const REDACTED = "[redacted]";

/** S***@gmail.com */
export function maskEmail(email: string | null | undefined): string {
  if (!email || !email.includes("@")) return REDACTED;
  const [local, domain] = email.split("@");
  if (!local) return REDACTED;
  const first = local.charAt(0);
  const stars = "*".repeat(Math.max(2, Math.min(local.length - 1, 4)));
  return `${first}${stars}@${domain}`;
}

/** John Doe → J*** D** */
export function maskName(name: string | null | undefined): string {
  if (!name?.trim()) return REDACTED;
  return name
    .trim()
    .split(/\s+/)
    .map((part) => {
      const first = part.charAt(0).toUpperCase();
      return `${first}${"*".repeat(Math.max(2, part.length - 1))}`;
    })
    .join(" ");
}

/** +1 (555) 123-4567 → *** *** 4567 */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return REDACTED;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return REDACTED;
  const last4 = digits.slice(-4);
  return `${"*".repeat(Math.max(3, digits.length - 4))}${last4}`;
}