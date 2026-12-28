"use client";

import type { ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { AmbientBackground } from "@/components/layout/AmbientBackground";
import { Navbar } from "@/components/layout/Navbar";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { useTheme } from "@/components/theme/ThemeProvider";

export default function PublicLayout({ children }: { children: ReactNode }) {
    const { isDark, toggleTheme } = useTheme();

    return (
        <div className="relative flex min-h-full flex-col overflow-x-clip">
            <AmbientBackground />
            <Navbar />

            {/* دکمه تغییر تم روشن و تاریک */}
            <div className="fixed bottom-5 left-5 z-40">
                <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label="تغییر تم روشن و تاریک"
                    aria-pressed={isDark}
                    className="flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border-card)] bg-[var(--surface-card)] px-4 py-2 text-xs font-medium shadow-sm backdrop-blur-md transition hover:scale-[1.02]"
                >
                    {isDark ? (
                        <Sun className="h-4 w-4 text-amber-400" />
                    ) : (
                        <Moon className="h-4 w-4 text-indigo-600" />
                    )}
                    <span>{isDark ? "تم روشن" : "تم تاریک"}</span>
                </button>
            </div>

            <main className="flex-1">{children}</main>
            <SiteFooter />
        </div>
    );
}