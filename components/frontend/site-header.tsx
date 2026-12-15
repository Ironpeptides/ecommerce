"use client";

/**
 * SiteHeader.tsx — peptide site (dark, gold + white + black + #336F1E green)
 *
 * Desktop (lg+)
 *   Row A (sticky): Logo · Menu (hamburger) · FULL-WIDTH SEARCH · Login · Register · Cart
 *   Row B (sticky): key links: categories (hover = photo preview) · Products · How to buy crypto
 *
 * Mobile / tablet (< lg)
 *   Header: hamburger · Logo · Support, with a full-width search bar below.
 *   Navigation: your existing <FloatingNav /> (Home · Shop · Search · Cart · Login/Account).
 *
 * Colour roles
 *   gold  #C8A45D / #DFBE7A  → accents, hover, underlines, headings
 *   green #336F1E            → action fills (search button, Register, cart badge)
 *   white / black            → text and surfaces
 *   (green is ~3:1 on black, so it is used for FILLS with white text, never for small text)
 *
 * All wording is unchanged from the previous header. Behaviour is unchanged
 * (search + quick results, cart count, session avatar, crypto modal).
 *
 * Props
 *   session     next-auth session
 *   categories  optional [{ id, title, slug, imageUrl, description }] from your DB.
 *               Pass them from layout.tsx to get real photos in the hover preview.
 *               Without it, the old static entries (Products, Peptides) are used.
 */

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Session } from "next-auth";
import {
  Menu, Search, ShoppingCart, Dna, FileWarning, Gavel, ShieldAlert, Scale,
  ReceiptText, Loader2, Mail, Phone, MilestoneIcon, Bitcoin, Home, Store, User,
  ChevronRight,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import Logo from "../global/Logo";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { getInitials } from "@/lib/generateInitials";
import { useStore } from "@/store";
import { quickSearchProducts } from "@/actions/products";
import { CryptoBuyModal } from "@/components/frontend/cryptoBuyModal";
import { FloatingNav } from "@/components/frontend/floating-nav";

/* -------------------------------------------------------------------------- */
/*  Data                                                                       */
/* -------------------------------------------------------------------------- */

export type NavCategory = {
  id?: string;
  title?: string;
  slug?: string;
  href?: string; // overrides /category/{slug}
  description?: string;
  imageUrl?: string;
};

// Used when no `categories` prop is passed (same entries as the old Shop menu).
const fallbackCategories: NavCategory[] = [
  { id: "products", title: "Products", href: "/products", description: "All products we sell at Biomatrixlabs" },
  { id: "peptides", title: "Peptides", href: "#suggested-products", description: "Analytical grade amino acid sequences." },
];

const aboutLinks = [
  { icon: MilestoneIcon, title: "About Us", description: "Get to know us better", href: "/about-us" },
  { icon: Mail, title: "Contact Us", description: "Get in touch with our support team", href: "/contact" },
  { icon: Phone, title: "Support", description: "Technical and customer support", href: "/contact" },
];

const complianceLinks = [
  { icon: ShieldAlert, title: "Research Use Policy", href: "/legal/research-use-policy" },
  { icon: Gavel, title: "Terms of Service", href: "/legal/terms-of-service" },
  { icon: FileWarning, title: "Refund & Return Policy", href: "/legal/refund-policy" },
  { icon: Scale, title: "Shipping & Import", href: "/legal/shipping-policy" },
];

const catHref = (c: NavCategory) => c.href ?? `/products?category=/${c.slug}`;

const primaryBtn =
  "bg-[#336F1E] text-white hover:bg-[#3E8626] font-semibold uppercase tracking-[0.12em] text-xs";
const outlineBtn =
  "border border-white/20 bg-transparent text-white hover:bg-transparent hover:border-[#C8A45D] hover:text-white uppercase tracking-[0.12em] text-xs";

/* -------------------------------------------------------------------------- */
/*  Small pieces                                                               */
/* -------------------------------------------------------------------------- */

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function CategoryThumb({ c, size = 56 }: { c: NavCategory; size?: number }) {
  return (
    <div
      className="relative shrink-0 overflow-hidden border border-white/10 bg-[#111]"
      style={{ width: size, height: size }}
    >
      {c.imageUrl ? (
        <Image src={c.imageUrl} alt="" fill sizes={`${size}px`} className="object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Dna size={16} className="text-[#C8A45D]/70" />
        </div>
      )}
    </div>
  );
}

function DrawerHeading({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-1 border-b border-white/10 px-3 pb-2 pt-6 text-[10px] font-bold uppercase tracking-[0.24em] text-[#C8A45D]">
      {children}
    </div>
  );
}

function DrawerLink({
  href,
  icon: Icon,
  onNavigate,
  children,
}: {
  href: string;
  icon?: React.ComponentType<{ size?: number; className?: string }>;
  onNavigate: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className="flex min-h-12 items-center gap-3 rounded-md p-3 text-xs font-bold uppercase tracking-[0.16em] text-white/85 transition-colors hover:bg-[#C8A45D]/10 hover:text-[#DFBE7A]"
    >
      {Icon && <Icon size={16} className="text-[#C8A45D]" />}
      {children}
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/*  Header                                                                     */
/* -------------------------------------------------------------------------- */

export default function SiteHeader({
  session,
  categories,
}: {
  session: Session | null;
  categories?: NavCategory[];
}) {
  const router = useRouter();
  const pathname = usePathname();

  const navCats = React.useMemo(
    () =>
      (categories?.length ? categories : fallbackCategories)
        .filter((c) => c?.title && (c.slug || c.href))
        .slice(0, 5),
    [categories]
  );

  const [menuOpen, setMenuOpen] = React.useState(false);
  const [shopOpen, setShopOpen] = React.useState(false);
  const [cryptoModalOpen, setCryptoModalOpen] = React.useState(false);

  // Search (a single instance; CSS order moves it between rows)
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<any[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [searchActive, setSearchActive] = React.useState(false);
  const searchRef = React.useRef<HTMLFormElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const debouncedQuery = useDebounce(query, 350);

  const cart = useStore((state: any) => state.cart || []);

  // Hover preview (desktop)
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [hoverIdx, setHoverIdx] = React.useState(0);
  const closeTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const cancelClose = React.useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  }, []);
  const scheduleClose = React.useCallback(() => {
    cancelClose();
    closeTimer.current = setTimeout(() => setPanelOpen(false), 180);
  }, [cancelClose]);
  const openCat = (i: number) => {
    cancelClose();
    setHoverIdx(i);
    setPanelOpen(true);
  };

  // Instant dropdown search
  React.useEffect(() => {
    if (!debouncedQuery.trim() || debouncedQuery.length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    quickSearchProducts(debouncedQuery)
      .then((data) => {
        if (!cancelled) setResults(data);
      })
      .catch(() => {
        if (!cancelled) setResults([]);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  // Close the search dropdown on outside press
  React.useEffect(() => {
    const handler = (e: PointerEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchActive(false);
      }
    };
    document.addEventListener("pointerdown", handler);
    return () => document.removeEventListener("pointerdown", handler);
  }, []);

  // Escape closes search + preview panel
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchActive(false);
        setPanelOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Close panel/search on route change
  React.useEffect(() => {
    setPanelOpen(false);
    setSearchActive(false);
  }, [pathname]);

  const handleSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setSearchActive(false);
    inputRef.current?.blur();
    router.push(`/products?q=${encodeURIComponent(query.trim())}`);
    setQuery("");
  };

  const handleResultClick = (slug: string) => {
    setSearchActive(false);
    setQuery("");
    router.push(`/product/${slug}`);
  };

  const focusSearch = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => inputRef.current?.focus(), 120);
  };

  const trimmed = query.trim();
  const showResults = searchActive && trimmed.length >= 2 && results.length > 0;
  const showEmpty =
    searchActive && trimmed.length >= 2 && !searching && results.length === 0 && debouncedQuery === query;
  const showBrowse = searchActive && trimmed.length === 0 && navCats.length > 0;

  const active = navCats[hoverIdx] ?? navCats[0];
  const closeMenu = () => setMenuOpen(false);

  // Floating nav items (mobile / tablet)
  const bottomItems = [
    { key: "home", label: "Home", icon: Home, href: "/", isActive: pathname === "/" },
    {
      key: "shop",
      label: "Shop",
      icon: Store,
      onClick: () => setShopOpen(true),
      isActive: !!(pathname?.startsWith("/category") || pathname?.startsWith("/products")),
    },
    { key: "search", label: "Search", icon: Search, onClick: focusSearch },
    { key: "cart", label: "Cart", icon: ShoppingCart, href: "/cart", badge: cart.length, isActive: pathname === "/cart" },
    {
      key: "account",
      label: session ? "Account" : "Login",
      icon: User,
      href: session ? "/dashboard" : "/login",
      isActive: !!(pathname?.startsWith("/dashboard") || pathname === "/login"),
    },
  ];

  return (
    <>
      {cryptoModalOpen && <CryptoBuyModal onClose={() => setCryptoModalOpen(false)} />}

      {/* top-12 is kept from the old header (it sits below the 3rem banner above it).
          Use top-0 if that banner is removed. */}
      <header className="sticky top-12 z-50 w-full border-b border-white/10 bg-black/90 backdrop-blur-md">
        {/* ── Row A: logo · menu · search · actions ── */}
        <div className="container mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 sm:px-6 lg:flex-nowrap lg:gap-x-6 lg:px-8 lg:py-4">
          {/* Mobile hamburger */}
          <Button
            variant="ghost"
            size="icon"
            className="order-1 h-11 w-11 text-white hover:bg-transparent hover:text-[#DFBE7A] lg:hidden"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
          >
            <Menu className="h-6 w-6" />
          </Button>

          <div className="order-2 flex flex-1 justify-center lg:flex-none lg:justify-start">
            <Logo />
          </div>

          {/* Desktop hamburger */}
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
            className="hidden h-12 items-center gap-3 border border-white/15 px-4 text-xs font-bold uppercase tracking-[0.18em] text-white transition-colors hover:border-[#C8A45D] hover:text-[#DFBE7A] focus-visible:border-[#C8A45D] focus-visible:outline-none lg:order-3 lg:flex"
          >
            <Menu size={18} />
            Menu
          </button>

          {/* Actions */}
          <div className="order-3 flex items-center justify-end gap-2 lg:order-5 lg:gap-3">
            {/* Mobile: support shortcut keeps the header balanced */}
            <Link
              href="/contact"
              aria-label="Support"
              className="flex h-11 w-11 items-center justify-center text-white transition-colors hover:text-[#DFBE7A] lg:hidden"
            >
              <Phone size={20} />
            </Link>

            {session ? (
              <Link href="/dashboard" aria-label="Dashboard" className="group hidden items-center lg:flex">
                <Avatar className="h-9 w-9 border border-white/15 transition-colors group-hover:border-[#C8A45D]">
                  <AvatarImage src={session?.user?.image ?? ""} />
                  <AvatarFallback className="bg-[#111] text-xs text-[#DFBE7A]">
                    {getInitials(session?.user?.name)}
                  </AvatarFallback>
                </Avatar>
              </Link>
            ) : (
              <div className="hidden items-center gap-2 lg:flex">
                <Button asChild variant="outline" className={`${outlineBtn} h-12 rounded-none px-5`}>
                  <Link href="/login">Login</Link>
                </Button>
                <Button asChild className={`${primaryBtn} h-12 rounded-none px-5`}>
                  <Link href="/register">Register</Link>
                </Button>
              </div>
            )}

            <Link
              href="/cart"
              aria-label={`Shopping cart${cart.length ? `, ${cart.length} items` : ""}`}
              className="relative hidden p-2 text-white transition-colors hover:text-[#DFBE7A] lg:block"
            >
              <ShoppingCart size={24} />
              {cart.length > 0 && (
                <span className="absolute right-0 top-0 flex h-4 w-4 items-center justify-center rounded-full bg-[#336F1E] text-[10px] font-bold text-white ring-2 ring-black">
                  {cart.length}
                </span>
              )}
            </Link>
          </div>

          {/* Full-width search */}
          <form
            ref={searchRef}
            onSubmit={handleSearch}
            role="search"
            className="relative order-4 w-full lg:w-auto lg:flex-1"
          >
            <label htmlFor="site-search" className="sr-only">
              Search products
            </label>
            <input
              id="site-search"
              ref={inputRef}
              type="search"
              inputMode="search"
              enterKeyHint="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => setSearchActive(true)}
              placeholder="Search CAS#, compound, formula..."
              autoComplete="off"
              className="h-12 w-full border border-white/15 bg-[#0d0d0d] pl-5 pr-14 text-base text-white placeholder:text-white/40 transition-colors focus:border-[#C8A45D] focus:outline-none focus:ring-1 focus:ring-[#336F1E]/60 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center bg-[#336F1E] text-white transition-colors hover:bg-[#3E8626]"
            >
              {searching ? <Loader2 size={18} className="animate-spin" /> : <Search size={18} />}
            </button>

            {/* Results / browse dropdown */}
            {(showResults || showEmpty || showBrowse) && (
              <div
                data-lenis-prevent
                className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[70dvh] overflow-y-auto border border-white/10 bg-[#0a0a0a] shadow-2xl shadow-black/70"
              >
                {showResults && (
                  <>
                    <p className="border-b border-white/10 px-4 py-2 text-[10px] uppercase tracking-widest text-white/50">
                      Quick Results
                    </p>
                    {results.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => handleResultClick(product.slug)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-[#C8A45D]/10"
                      >
                        <div className="h-12 w-12 shrink-0 overflow-hidden border border-white/10 bg-[#111]">
                          {product.images?.[0]?.url ? (
                            <Image
                              src={product.images[0].url}
                              alt=""
                              width={48}
                              height={48}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <Dna size={14} className="text-[#C8A45D]" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-white">{product.name}</p>
                          <p className="truncate text-[11px] text-white/50">
                            {product.casNumber ? `CAS: ${product.casNumber}` : product.category?.title ?? ""}
                          </p>
                        </div>
                        <span className="shrink-0 text-sm font-semibold text-[#DFBE7A]">
                          ${(product.salePrice ?? product.price ?? 0).toFixed(2)}
                        </span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleSearch()}
                      className="w-full border-t border-white/10 px-4 py-3 text-center text-xs font-medium tracking-wide text-[#DFBE7A] transition-colors hover:bg-[#C8A45D]/10"
                    >
                      View all results for &quot;{query}&quot; →
                    </button>
                  </>
                )}

                {showEmpty && (
                  <p className="p-5 text-center text-sm text-white/60">
                    No products found for &quot;<span className="text-white">{query}</span>&quot;
                  </p>
                )}

                {showBrowse && (
                  <>
                    <p className="border-b border-white/10 px-4 py-2 text-[10px] uppercase tracking-widest text-white/50">
                      Catalog
                    </p>
                    {navCats.map((c) => (
                      <Link
                        key={c.id ?? c.slug ?? c.title}
                        href={catHref(c)}
                        onClick={() => setSearchActive(false)}
                        className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-[#C8A45D]/10"
                      >
                        <CategoryThumb c={c} size={40} />
                        <span className="flex-1 text-xs font-bold uppercase tracking-[0.16em] text-white">
                          {c.title}
                        </span>
                        <ChevronRight size={16} className="text-[#C8A45D]" />
                      </Link>
                    ))}
                  </>
                )}
              </div>
            )}
          </form>
        </div>

        {/* ── Row B (desktop): key links + hover photo preview ── */}
        <div
          className="relative hidden border-t border-white/10 lg:block"
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
        >
          <nav aria-label="Primary" className="container mx-auto flex h-12 max-w-7xl items-center justify-center gap-1 px-8">
            {navCats.map((c, i) => {
              const isOpen = panelOpen && hoverIdx === i;
              return (
                <Link
                  key={c.id ?? c.slug ?? c.title}
                  href={catHref(c)}
                  onMouseEnter={() => openCat(i)}
                  onFocus={() => openCat(i)}
                  aria-expanded={isOpen}
                  className={`relative px-5 py-3 text-xs font-bold uppercase tracking-[0.2em] transition-colors focus-visible:outline-none ${
                    isOpen ? "text-[#DFBE7A]" : "text-white hover:text-[#DFBE7A] focus-visible:text-[#DFBE7A]"
                  }`}
                >
                  {c.title}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-5 bottom-1 h-px origin-left bg-[#C8A45D] transition-transform duration-300 ${
                      isOpen ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                </Link>
              );
            })}

            {/* Avoid a duplicate when the fallback already contains "Products" */}
            {!navCats.some((c) => c.href === "/products") && (
              <Link
                href="/products"
                onMouseEnter={() => setPanelOpen(false)}
                onFocus={() => setPanelOpen(false)}
                className="px-5 py-3 text-xs font-bold uppercase tracking-[0.2em] text-white transition-colors hover:text-[#DFBE7A] focus-visible:text-[#DFBE7A] focus-visible:outline-none"
              >
                Products
              </Link>
            )}

            <button
              onClick={() => setCryptoModalOpen(true)}
              onMouseEnter={() => setPanelOpen(false)}
              onFocus={() => setPanelOpen(false)}
              className="flex items-center gap-1.5 px-5 py-3 text-xs font-bold uppercase tracking-[0.2em] text-[#DFBE7A] transition-colors hover:text-white focus-visible:outline-none"
            >
              <Bitcoin size={14} />
              How to buy crypto
            </button>
          </nav>

          {/* Photo preview panel */}
          <div
            aria-hidden={!panelOpen}
            className={`absolute inset-x-0 top-full z-40 border-b border-white/10 bg-black shadow-2xl shadow-black/80 transition-all duration-300 ease-out ${
              panelOpen
                ? "visible translate-y-0 opacity-100"
                : "pointer-events-none invisible -translate-y-2 opacity-0"
            }`}
          >
            {active && (
              <div className="mx-auto grid max-w-7xl grid-cols-12 items-center gap-12 px-8 py-10">
                <div className="col-span-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#C8A45D]">Catalog</p>
                  <h3 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-white">{active.title}</h3>
                  {active.description && (
                    <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/65">{active.description}</p>
                  )}
                  <Link
                    href={catHref(active)}
                    onClick={() => setPanelOpen(false)}
                    className="mt-8 inline-flex items-center gap-3 bg-[#336F1E] px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-white transition-all duration-300 hover:gap-5 hover:bg-[#3E8626]"
                  >
                    Shop {active.title}
                    <span aria-hidden="true">→</span>
                  </Link>
                </div>

                <Link
                  href={catHref(active)}
                  onClick={() => setPanelOpen(false)}
                  tabIndex={-1}
                  aria-hidden="true"
                  className="group relative col-span-7 block aspect-[16/7] overflow-hidden border border-white/10 bg-[#111]"
                >
                  {active.imageUrl ? (
                    <Image
                      key={active.id ?? active.slug ?? active.title}
                      src={active.imageUrl}
                      alt=""
                      fill
                      sizes="(min-width: 1280px) 700px, 58vw"
                      className="object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <Dna size={40} className="text-[#C8A45D]/30" />
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"
                  />
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Hamburger drawer (everything else) ── */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          data-lenis-prevent
          className="w-[320px] border-r border-white/10 bg-black p-0 text-white sm:w-[360px]"
        >
          <SheetHeader className="border-b border-white/10 p-6 text-left">
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <Logo />
          </SheetHeader>

          <nav className="flex max-h-[calc(100dvh-90px)] flex-col gap-1 overflow-y-auto p-4 pb-10">
            <DrawerLink href="/" icon={Home} onNavigate={closeMenu}>Home</DrawerLink>

            <DrawerHeading>About</DrawerHeading>
            {aboutLinks.map((l) => (
              <DrawerLink key={l.title} href={l.href} icon={l.icon} onNavigate={closeMenu}>
                {l.title}
              </DrawerLink>
            ))}

            <DrawerHeading>Catalog</DrawerHeading>
            <DrawerLink href="/products" icon={ShoppingCart} onNavigate={closeMenu}>All Products</DrawerLink>
            {navCats.map((c) => (
              <Link
                key={c.id ?? c.slug ?? c.title}
                href={catHref(c)}
                onClick={closeMenu}
                className="flex min-h-14 items-center gap-3 rounded-md p-2 transition-colors hover:bg-[#C8A45D]/10"
              >
                <CategoryThumb c={c} size={44} />
                <span className="text-xs font-bold uppercase tracking-[0.16em] text-white/90">{c.title}</span>
              </Link>
            ))}
            <DrawerLink href="/legal/refund-policy" icon={ReceiptText} onNavigate={closeMenu}>
              Refund & Return Policy
            </DrawerLink>

            <DrawerHeading>Compliance</DrawerHeading>
            {complianceLinks.map((l) => (
              <DrawerLink key={l.title} href={l.href} icon={l.icon} onNavigate={closeMenu}>
                {l.title}
              </DrawerLink>
            ))}

            <DrawerHeading>Crypto</DrawerHeading>
            <button
              onClick={() => {
                setCryptoModalOpen(true);
                closeMenu();
              }}
              className="flex min-h-12 w-full items-center gap-3 rounded-md p-3 text-left text-xs font-bold uppercase tracking-[0.16em] text-[#DFBE7A] transition-colors hover:bg-[#C8A45D]/10 hover:text-white"
            >
              <Bitcoin size={16} className="text-[#C8A45D]" />
              How to buy crypto
            </button>

            <DrawerLink href="/blogs" onNavigate={closeMenu}>Blog</DrawerLink>

            {!session && (
              <div className="mt-6 flex flex-col gap-2 border-t border-white/10 pt-5">
                <Button asChild variant="outline" className={`${outlineBtn} h-12 rounded-none`}>
                  <Link href="/login" onClick={closeMenu}>Login</Link>
                </Button>
                <Button asChild className={`${primaryBtn} h-12 rounded-none`}>
                  <Link href="/register" onClick={closeMenu}>Register</Link>
                </Button>
              </div>
            )}
          </nav>
        </SheetContent>
      </Sheet>

      {/* ── "Shop" bottom sheet (opened from the floating nav) ── */}
      <Sheet open={shopOpen} onOpenChange={setShopOpen}>
        <SheetContent
          side="bottom"
          data-lenis-prevent
          className="max-h-[85dvh] overflow-y-auto border-t border-white/10 bg-black p-0 pb-[env(safe-area-inset-bottom)] text-white"
        >
          <SheetHeader className="border-b border-white/10 p-5 text-left">
            <SheetTitle className="text-lg font-bold uppercase tracking-[0.18em] text-white">
              Shop
            </SheetTitle>
          </SheetHeader>
          <ul className="divide-y divide-white/10">
            {navCats.map((c) => (
              <li key={c.id ?? c.slug ?? c.title}>
                <Link
                  href={catHref(c)}
                  onClick={() => setShopOpen(false)}
                  className="flex min-h-[72px] items-center gap-4 px-5 py-3 transition-colors hover:bg-[#C8A45D]/10"
                >
                  <CategoryThumb c={c} size={56} />
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold text-white">{c.title}</p>
                    {c.description && <p className="line-clamp-1 text-xs text-white/55">{c.description}</p>}
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-[#C8A45D]" />
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/products"
                onClick={() => setShopOpen(false)}
                className="flex min-h-14 items-center justify-between px-5 py-3 text-xs font-bold uppercase tracking-[0.2em] text-[#DFBE7A]"
              >
                All Products
                <ChevronRight size={18} />
              </Link>
            </li>
          </ul>
        </SheetContent>
      </Sheet>

      {/* ── Floating nav (mobile / tablet), your existing component ── */}
      <FloatingNav bottomItems={bottomItems} searchActive={searchActive} />
    </>
  );
}