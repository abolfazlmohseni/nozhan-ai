"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  Code2,
  Globe,
  Layers,
  LayoutGrid,
  LogIn,
  Monitor,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/cn";
import {
  LOGIN_CTA,
  NAV_ITEMS,
  type NavSubItem,
} from "@/constants/navigation";
import { useSiteBrand } from "./SiteConfigProvider";
import { MobileNavSheet } from "./MobileNavSheet";

function SubMenuIcon({
  iconKey,
  className,
}: {
  iconKey: NavSubItem["iconKey"];
  className?: string;
}) {
  switch (iconKey) {
    case "globe":
      return <Globe className={className} />;
    case "code":
      return <Code2 className={className} />;
    case "shop":
      return <ShoppingBag className={className} />;
    case "ai":
      return <Sparkles className={className} />;
    case "monitor":
      return <Monitor className={className} />;
    case "trending":
      return <TrendingUp className={className} />;
    case "shield":
      return <ShieldCheck className={className} />;
    default:
      return <Layers className={className} />;
  }
}

export function Navbar() {
  const pathname = usePathname();
  const brand = useSiteBrand();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);

  const scheduleClose = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => setOpenMenu(null), 160);
  };

  const cancelClose = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => {
    setOpenMenu(null);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onClickOutside);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onClickOutside);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  return (
    <>
      <header className="sticky top-5 z-40 mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div
          ref={navRef}
          className="relative flex h-[68px] items-center justify-between rounded-full border border-slate-200/90 bg-white/95 px-3.5 text-slate-900 shadow-[0_10px_30px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-colors duration-300 dark:border-white/12 dark:bg-[#0b1021]/85 dark:text-white dark:shadow-[0_16px_40px_rgba(0,0,0,0.35)] sm:px-5"
        >
          {/* برند و لوگو */}
          <Link href="/" className="flex shrink-0 items-center gap-2.5 focus:outline-none">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-cyan-400 via-sky-500 to-violet-500 text-base font-extrabold text-slate-950 shadow-[0_6px_18px_rgba(56,189,248,0.28)]">
              {brand.logoLetter}
            </span>
            <span className="flex flex-col leading-none">
              <span className="whitespace-nowrap text-sm font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[15px]">
                {brand.brandName}
              </span>
              <span className="mt-1 whitespace-nowrap text-[9px] font-semibold tracking-[0.14em] text-slate-400 uppercase dark:text-slate-400">
                {brand.brandEnglish}
              </span>
            </span>
          </Link>

          {/* لینک‌های ناوبری دسکتاپ با زیرمنو */}
          <nav
            aria-label="ناوبری اصلی"
            className="hidden items-center gap-6 md:flex lg:gap-7"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : !item.href.includes("#") &&
                    (pathname === item.href || pathname.startsWith(`${item.href}/`));
              const hasChildren = Boolean(item.children?.length);
              const isDropdownOpen = openMenu === item.label;

              if (!hasChildren) {
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={cn(
                      "whitespace-nowrap text-sm font-medium transition-colors",
                      isActive
                        ? "font-semibold text-[#08738C] dark:text-cyan-400"
                        : "text-slate-600 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              }

              return (
                <div
                  key={item.label}
                  className="relative"
                  onMouseEnter={() => {
                    cancelClose();
                    setOpenMenu(item.label);
                  }}
                  onMouseLeave={scheduleClose}
                >
                  <div className="flex items-center gap-0.5">
                    <Link
                      href={item.href}
                      onClick={() => setOpenMenu(null)}
                      className={cn(
                        "whitespace-nowrap text-sm font-medium transition-colors",
                        isActive
                          ? "font-semibold text-[#08738C] dark:text-cyan-400"
                          : "text-slate-600 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
                      )}
                    >
                      {item.label}
                    </Link>
                    <button
                      type="button"
                      aria-label={`باز کردن زیرمنوی ${item.label}`}
                      aria-expanded={isDropdownOpen}
                      onClick={() =>
                        setOpenMenu((prev) => (prev === item.label ? null : item.label))
                      }
                      className={cn(
                        "cursor-pointer rounded-md p-1 transition-colors",
                        isActive
                          ? "text-[#08738C] dark:text-cyan-400"
                          : "text-slate-500 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                      )}
                    >
                      <ChevronDown
                        className={cn(
                          "h-3.5 w-3.5 transition-transform duration-200",
                          isDropdownOpen && "rotate-180"
                        )}
                      />
                    </button>
                  </div>

                  {/* پنل زیرمنوی شیشه‌ای */}
                  <div
                    role="menu"
                    onMouseEnter={cancelClose}
                    onMouseLeave={scheduleClose}
                    className={cn(
                      "absolute top-full right-1/2 mt-4 w-[min(92vw,540px)] translate-x-1/2 rounded-3xl border border-slate-200/90 bg-white/95 p-3 shadow-[0_24px_60px_rgba(15,23,42,0.14)] backdrop-blur-2xl transition-all duration-200 dark:border-white/12 dark:bg-[#0b1022]/95 dark:shadow-[0_28px_70px_rgba(0,0,0,0.55)]",
                      item.children && item.children.length <= 4 && "w-[360px]",
                      isDropdownOpen
                        ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                        : "pointer-events-none -translate-y-2 scale-[0.98] opacity-0"
                    )}
                  >
                    <div
                      className={cn(
                        "grid gap-1.5",
                        item.children && item.children.length > 4
                          ? "grid-cols-2"
                          : "grid-cols-1"
                      )}
                    >
                      {item.children?.map((sub) => {
                        const subActive = pathname === sub.href;
                        return (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            role="menuitem"
                            onClick={() => setOpenMenu(null)}
                            className={cn(
                              "group flex items-start gap-3 rounded-2xl p-3 text-right transition-colors",
                              subActive
                                ? "bg-slate-100/90 dark:bg-white/[0.08]"
                                : "hover:bg-slate-100/75 dark:hover:bg-white/[0.06]"
                            )}
                          >
                            <span
                              className={cn(
                                "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 transition-transform duration-200 group-hover:scale-105 dark:bg-white/[0.06]",
                                sub.accentColor
                              )}
                            >
                              <SubMenuIcon iconKey={sub.iconKey} className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center justify-between gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
                                <span className="truncate">{sub.label}</span>
                                <ArrowLeft className="h-3 w-3 shrink-0 opacity-0 transition-all duration-200 group-hover:-translate-x-0.5 group-hover:opacity-70" />
                              </span>
                              <span className="mt-1 block text-[11px] leading-5 text-slate-500 dark:text-slate-400">
                                {sub.description}
                              </span>
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </nav>

          {/* دکمه ورود به پنل */}
          <div className="hidden shrink-0 items-center md:flex">
            <Link
              href={LOGIN_CTA.href}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-l from-violet-400/90 via-indigo-300 to-cyan-300 px-5 py-2.5 text-xs font-bold text-slate-900 shadow-[0_8px_22px_rgba(34,211,238,0.32)] transition hover:brightness-105 active:scale-[0.98] dark:from-violet-500 dark:via-indigo-400 dark:to-cyan-400 dark:text-slate-950 lg:text-sm"
            >
              <LogIn className="h-4 w-4" />
              <span>{LOGIN_CTA.label}</span>
            </Link>
          </div>

          {/* دکمه باز کردن پاپ‌آپ شیشه‌ای در موبایل */}
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="باز کردن منوی صفحات"
              aria-expanded={mobileMenuOpen}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-800 shadow-2xs transition hover:bg-slate-50 active:scale-95 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
            >
              <LayoutGrid className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      <MobileNavSheet
        open={mobileMenuOpen}
        pathname={pathname}
        onClose={() => setMobileMenuOpen(false)}
      />
    </>
  );
}