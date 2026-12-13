
import Link from "next/link";

export function Wordmark({ href = "/dashboard", className = "" }: { href?: string; className?: string }) {
  return (
    <Link
      href={href}
      aria-label="Biomatrixlabs dashboard home"
      className={`font-serif uppercase leading-none tracking-[0.18em] text-[#FAF9F6] ${className}`}
    >
      Biomatrix<span className="text-[#C8A45D]">labs</span>
    </Link>
  );
}