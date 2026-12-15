import Link from "next/link";
import React from "react";
import Image from "next/image";

interface LogoProps {
  variant?: "dark" | "light"; // "dark" = for dark bg (white text), "light" = for light bg (dark text)
  href?: string;
  className?: string;
}

export default function Logo({
  variant = "dark", // Defaulting to dark theme background as requested
  href = "/",
  className = "",
}: LogoProps) {
  const isDarkBg = variant === "dark";

  return (
    <Link
      href={href}
      aria-label="Biomatrixlabs Home"
      className={`group flex items-center gap-2.5 rounded-lg transition-opacity duration-200 hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 ${
        isDarkBg ? "focus-visible:outline-[#336F1E]" : "focus-visible:outline-[#336F1E]"
      } ${className}`}
    >
      {/* Logo Mark */}
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-neutral-900/10 p-0.5 dark:bg-white/5">
        <Image
          src="/images/biomatrix-logo.jpeg"
          alt="Biomatrixlabs icon"
          width={100}
          height={100}
          className="h-full w-full object-contain transition-transform duration-300 group-hover:scale-[1.03]"
          priority
        />
      </div>

      {/* Brand Text / Wordmark */}
      <span
        className={`flex items-baseline text-lg font-bold tracking-tight select-none transition-colors duration-200 ${
          isDarkBg ? "text-white" : "text-neutral-900"
        }`}
      >
        Biomatrix
        <span
          className={`ml-0.5 font-medium ${
            isDarkBg ? "text-[#336F1E] group-hover:text-[#336F1E]" : "text-[#336F1E] group-hover:text-[#336F1E]"
          }`}
        >
          labs
        </span>
      </span>
    </Link>
  );
}