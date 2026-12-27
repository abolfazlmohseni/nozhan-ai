"use client";

import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import { AmbientBackground } from "@/components/layout/AmbientBackground";
import { Moon, Sun } from "lucide-react";

export default function AuthLayout({ children }: { children: ReactNode }) {
    const [isDark, setIsDark] = useState(false);

    useEffect(() => {
        const root = document.documentElement;
        if (isDark) {
            root.classList.add("dark");
        } else {
            root.classList.remove("dark");
        }
    }, [isDark]);

    return (
        <div className="relative min-h-dvh overflow-x-clip bg-slate-50 text-slate-900 dark:bg-[#070b19] dark:text-white lg:h-dvh lg:overflow-hidden">
            {/* دکمه موقت تست تم روشن و تاریک */}
            <div className="fixed bottom-4 left-4 z-40">
                <button
                    type="button"
                    onClick={() => setIsDark((prev) => !prev)}
                    aria-label="تغییر تم روشن و تاریک"
                    className="flex items-center gap-2 rounded-full border border-[var(--border-card)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-medium shadow-sm backdrop-blur-md transition hover:scale-[1.02]"
                >
                    {isDark ? (
                        <Sun className="h-4 w-4 text-amber-400" />
                    ) : (
                        <Moon className="h-4 w-4 text-indigo-600" />
                    )}
                    <span>{isDark ? "تم روشن" : "تم تاریک"}</span>
                </button>
            </div>

            <AmbientBackground />
            <div className="relative z-10 h-full">{children}</div>
        </div>
    );
}