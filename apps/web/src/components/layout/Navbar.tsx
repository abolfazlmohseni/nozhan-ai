"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid } from "lucide-react";
import { cn } from "@/lib/cn";
import { LOGIN_CTA, NAV_ITEMS, PRIMARY_CTA } from "@/constants/navigation";
import { MobileNavSheet } from "./MobileNavSheet";

export function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      <header className="sticky top-5 z-40 mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="flex h-[68px] items-center justify-between rounded-full border border-slate-200/90 bg-white/95 px-3.5 text-slate-900 shadow-[0_10px_30px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-colors duration-300 dark:border-white/12 dark:bg-[#0b1021]/80 dark:text-white dark:shadow-none sm:px-5">
          {/* برند و لوگو */}
          <Link href="/" className="flex items-center gap-2.5 focus:outline-none">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-cyan-400 via-sky-500 to-violet-500 text-base font-extrabold text-slate-950 shadow-[0_6px_18px_rgba(56,189,248,0.28)]">
              N
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-sm font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-[15px]">
                نوژان تک
              </span>
              <span className="mt-1 text-[9px] font-semibold tracking-[0.14em] text-slate-400 uppercase dark:text-slate-400">
                NOZHAN TECH
              </span>
            </span>
          </Link>

          {/* لینک‌های ناوبری دسکتاپ */}
          <nav
            aria-label="ناوبری اصلی"
            className="hidden items-center gap-7 md:flex lg:gap-8"
          >
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : !item.href.includes("#") &&
                    (pathname === item.href || pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={cn(
                    "text-sm font-medium transition-colors",
                    isActive
                      ? "font-semibold text-[#08738C] dark:text-cyan-400"
                      : "text-slate-600 hover:text-slate-950 dark:text-slate-200 dark:hover:text-white"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* دکمه‌های اقدام دسکتاپ */}
          <div className="hidden items-center gap-2.5 md:flex">
            <Link
              href={LOGIN_CTA.href}
              className="rounded-xl border border-slate-200/90 bg-white/80 px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-white hover:text-slate-950 dark:border-white/15 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10 dark:hover:text-white lg:text-sm"
            >
              {LOGIN_CTA.label}
            </Link>
            <Link
              href={PRIMARY_CTA.href}
              className="rounded-xl bg-gradient-to-l from-violet-400/90 via-indigo-300 to-cyan-300 px-5 py-2.5 text-xs font-bold text-slate-900 shadow-[0_8px_22px_rgba(34,211,238,0.32)] transition hover:brightness-105 active:scale-[0.98] dark:from-violet-500 dark:via-indigo-400 dark:to-cyan-400 dark:text-slate-950 lg:text-sm"
            >
              {PRIMARY_CTA.label}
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