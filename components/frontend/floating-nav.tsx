"use client";

/**
 * FloatingNav.tsx — liquid-glass floating tab bar (mobile / tablet)
 *
 * What makes it read as glass (and what was missing before)
 *  1. The lens OVERFLOWS the dock (taller + a little wider than the bar), so
 *     its top/bottom edges sit over the page and catch what is behind them.
 *     In the reference, the lens is bigger than the bar. That is most of the effect.
 *  2. Real refraction: backdrop-filter with an SVG displacement map bends the
 *     backdrop at the lens edges. This works in Chromium only (Chrome, Edge,
 *     Android). Safari/iOS and Firefox ignore url() inside backdrop-filter,
 *     so they automatically get the fallback: blur + saturate + brightness
 *     plus the same rim light, specular highlight and edge vignette.
 *  3. A bright gradient rim (masked 1px border), an inner top highlight and
 *     darkened side edges, which mimic the thick-glass look in the screenshot.
 *
 * Gotchas (do not undo)
 *  - Never put backdrop-filter, opacity < 1, filter or overflow-hidden on an
 *    ANCESTOR of the lens: it becomes a "backdrop root" and the lens can no
 *    longer see the page behind it. The dock's blur lives on a sibling layer.
 *  - The nav hides with translate only (no opacity) for the same reason.
 *
 * Props are unchanged, plus an optional `variant`:
 *   "obsidian" (default) dark dock + gold-tinted glass lens, closest to the reference.
 *   "gold"               your current gold dock with a white glass lens.
 */

import React from "react";
import Link from "next/link";

type Item = {
  key: string;
  label: string;
  href?: string;
  onClick?: () => void;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  isActive?: boolean;
  badge?: number;
};

/* ---------------------------- Refraction map (SVG) ---------------------------- */
// Neutral grey in the middle, red/blue ramps at the edges → pushes the backdrop
// inward near the rim like a thick glass edge. Tune `scale` on the filter below.
const MAP_SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="88" viewBox="0 0 200 88">` +
  `<defs>` +
  `<linearGradient id="r" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient>` +
  `<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#00f"/><stop offset="1" stop-color="#000"/></linearGradient>` +
  `</defs>` +
  `<rect width="200" height="88" fill="#808080"/>` +
  `<rect width="200" height="88" fill="url(#r)"/>` +
  `<rect width="200" height="88" fill="url(#b)" style="mix-blend-mode:screen"/>` +
  `<rect x="12" y="12" width="176" height="64" rx="28" fill="#808080" style="filter:blur(10px)"/>` +
  `</svg>`;
const MAP_URI = `data:image/svg+xml;utf8,${encodeURIComponent(MAP_SVG)}`;

/* -------------------------------- Palettes -------------------------------- */
const palettes = {
  obsidian: {
    glow: "bg-[#C8A45D]/25",
    surface:
      "border border-white/10 bg-[#0B0B0D]/80 backdrop-blur-xl " +
      "shadow-[0_18px_40px_-12px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.08)]",
    active: "text-[#FAF9F6] drop-shadow-[0_0_8px_rgba(223,190,122,0.85)]",
    inactive: "text-[#FAF9F6]/55 group-hover:text-[#FAF9F6] group-focus-visible:text-[#FAF9F6]",
    labelActive: "font-semibold text-[#FAF9F6]",
    labelInactive: "font-medium text-[#FAF9F6]/55 group-hover:text-[#FAF9F6]",
    badge: "bg-[#C8A45D] text-[#09090B] ring-[#0B0B0D]",
    focus: "focus-visible:ring-[#DFBE7A]/70",
    lensTint:
      "radial-gradient(120% 90% at 25% 0%, rgba(255,255,255,0.24), rgba(255,255,255,0.05) 45%, rgba(255,255,255,0) 70%)," +
      "linear-gradient(180deg, rgba(223,190,122,0.18), rgba(223,190,122,0.05))",
    lensShadow:
      "0 12px 28px -8px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,255,255,0.22)," +
      "inset 0 1.5px 1px rgba(255,255,255,0.75), inset 0 -1.5px 1px rgba(255,255,255,0.3)," +
      "inset 0 0 18px rgba(255,255,255,0.07)," +
      "inset 14px 0 22px -14px rgba(0,0,0,0.6), inset -14px 0 22px -14px rgba(0,0,0,0.6)",
  },
  gold: {
    glow: "bg-[#DFBE7A]/45",
    surface:
      "border border-[#F3DCAA]/60 bg-gradient-to-b from-[#E8CA8A] via-[#DFBE7A] to-[#C8A45D] " +
      "shadow-[0_14px_36px_-10px_rgba(0,0,0,0.9),inset_0_1px_1px_rgba(255,255,255,0.55)]",
    active: "text-[#09090B]",
    inactive: "text-[#09090B]/70 group-hover:text-[#09090B] group-focus-visible:text-[#09090B]",
    labelActive: "font-bold text-[#09090B]",
    labelInactive: "font-medium text-[#09090B]/70 group-hover:text-[#09090B]",
    badge: "bg-[#09090B] text-[#DFBE7A] ring-[#DFBE7A]",
    focus: "focus-visible:ring-[#09090B]/40",
    lensTint:
      "radial-gradient(120% 90% at 25% 0%, rgba(255,255,255,0.55), rgba(255,255,255,0.15) 45%, rgba(255,255,255,0.04) 75%)",
    lensShadow:
      "0 10px 24px -8px rgba(9,9,11,0.45), 0 0 0 1px rgba(255,255,255,0.5)," +
      "inset 0 1.5px 1px rgba(255,255,255,0.9), inset 0 -2px 6px rgba(200,164,93,0.45)," +
      "inset 0 0 16px rgba(255,255,255,0.18)",
  },
} as const;

export function FloatingNav({
  bottomItems,
  searchActive,
  variant = "obsidian",
}: {
  bottomItems: Item[];
  searchActive: boolean;
  variant?: keyof typeof palettes;
}) {
  const p = palettes[variant];
  const activeIndex = bottomItems.findIndex((item) => item.isActive);
  const hasActive = activeIndex >= 0;

  // Real SVG refraction only where it is supported (Chromium, not iOS browsers).
  const [refract, setRefract] = React.useState(false);
  React.useEffect(() => {
    const ua = navigator.userAgent;
    const chromium = /Chrome\//.test(ua) && !/(CriOS|EdgiOS|FxiOS|OPiOS)/.test(ua);
    setRefract(chromium);
  }, []);

  const lensBackdrop = refract
    ? "url(#sf-liquid-glass) blur(1px) saturate(1.8) brightness(1.15)"
    : "blur(6px) saturate(1.7) brightness(1.15)";

  return (
    <nav
      aria-label="Quick navigation"
      className={`fixed inset-x-0 bottom-0 z-40 px-4 transition-transform duration-300 ease-out motion-reduce:transition-none lg:hidden ${
        searchActive ? "pointer-events-none translate-y-[140%]" : "translate-y-0"
      }`}
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 12px)" }}
    >
      {/* Hidden SVG: refraction filter referenced by the lens (Chromium only) */}
      <svg aria-hidden="true" focusable="false" width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <filter id="sf-liquid-glass" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feImage
              href={MAP_URI}
              x="0"
              y="0"
              width="100%"
              height="100%"
              preserveAspectRatio="none"
              result="map"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              scale="28"
              xChannelSelector="R"
              yChannelSelector="B"
            />
          </filter>
        </defs>
      </svg>

      <div className="relative mx-auto max-w-md">
        {/* Ambient glow under the dock */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-10 -bottom-2 h-6 rounded-full blur-2xl ${p.glow}`}
        />

        {/* Dock */}
        <div className="relative rounded-full p-1.5">
          {/* Surface (blur lives here, as a SIBLING of the lens, never an ancestor) */}
          <span aria-hidden="true" className={`absolute inset-0 rounded-full ${p.surface}`} />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent"
          />

          <div className="relative">
            {/* Liquid-glass lens: wider and taller than the cell so it overflows the dock */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 left-0 w-1/5 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none ${
                hasActive ? "opacity-100" : "opacity-0"
              }`}
              style={{ transform: `translateX(${Math.max(0, activeIndex) * 100}%)` }}
            >
              <div
                className="absolute -inset-x-1.5 -inset-y-4 rounded-[28px]"
                style={{
                  background: p.lensTint,
                  boxShadow: p.lensShadow,
                  backdropFilter: lensBackdrop,
                  WebkitBackdropFilter: lensBackdrop,
                }}
              >
                {/* Gradient rim light (masked 1px border) */}
                <span
                  className="absolute inset-0 rounded-[inherit] p-px"
                  style={{
                    background:
                      "linear-gradient(135deg, rgba(255,255,255,0.95), rgba(255,255,255,0.06) 32%, rgba(255,255,255,0.06) 68%, rgba(255,255,255,0.75))",
                    WebkitMask: "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
                    WebkitMaskComposite: "xor",
                    mask: "linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)",
                  }}
                />
                {/* Specular glint */}
                <span className="absolute inset-x-4 top-1.5 h-3 rounded-full bg-gradient-to-b from-white/45 to-transparent blur-[1px]" />
              </div>
            </div>

            <ul className="relative z-10 grid grid-cols-5">
              {bottomItems.map((item) => {
                const Icon = item.icon;
                const isActive = !!item.isActive;

                const inner = (
                  <span className="relative flex flex-col items-center justify-center gap-1">
                    <span
                      className={`relative flex h-8 w-8 items-center justify-center rounded-full transition-all duration-300 motion-reduce:transition-none ${
                        isActive ? `-translate-y-0.5 scale-110 ${p.active}` : p.inactive
                      }`}
                    >
                      <Icon size={19} strokeWidth={isActive ? 2.25 : 1.75} />
                      {!!item.badge && item.badge > 0 && (
                        <span
                          className={`absolute -right-1.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold tabular-nums leading-none ring-2 ${p.badge}`}
                        >
                          {item.badge > 9 ? "9+" : item.badge}
                        </span>
                      )}
                    </span>

                    <span
                      className={`text-[9px] uppercase tracking-[0.12em] transition-colors duration-300 ${
                        isActive ? p.labelActive : p.labelInactive
                      }`}
                    >
                      {item.label}
                    </span>
                  </span>
                );

                const cls =
                  "group flex h-14 w-full items-center justify-center rounded-full transition-transform duration-150 " +
                  `active:scale-95 focus-visible:outline-none focus-visible:ring-2 ${p.focus}`;

                return (
                  <li key={item.key}>
                    {item.href ? (
                      <Link href={item.href} className={cls} aria-current={isActive ? "page" : undefined}>
                        {inner}
                      </Link>
                    ) : (
                      <button type="button" onClick={item.onClick} className={cls}>
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </nav>
  );
}