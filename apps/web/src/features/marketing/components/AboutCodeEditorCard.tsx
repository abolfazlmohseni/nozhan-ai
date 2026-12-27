"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/cn";

type OrbitFocusKey = "react" | "wordpress" | "nextjs" | null;

interface CodeSnippetConfig {
    stack?: string[];
    cms?: string;
    design?: string;
    speed?: string;
    comment?: string;
}

export function AboutCodeEditorCard({
    snippet,
}: {
    snippet?: CodeSnippetConfig;
}) {
    const [focusedTech, setFocusedTech] = useState<OrbitFocusKey>(null);
    const [copied, setCopied] = useState(false);

    const stack = snippet?.stack?.length ? snippet.stack : ["Next.js", "Tailwind", "Node"];
    const cms = snippet?.cms ?? "WordPress";
    const design = snippet?.design ?? "unique";
    const speed = snippet?.speed ?? "100 / 100";
    const comment = snippet?.comment ?? "// shipped to the future";

    const handleCopyCode = async () => {
        const stackText = stack.map((s) => `'${s}'`).join(", ");
        const code = `const project = await nozhan.build({\n  stack: [${stackText}],\n  cms: '${cms}' | 'custom',\n  design: '${design}',\n  speed: '${speed}',\n});\n${comment}`;
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            setCopied(false);
        }
    };

    const isStackHighlighted = focusedTech === "react" || focusedTech === "nextjs";
    const isCmsHighlighted = focusedTech === "wordpress";

    return (
        <div className="relative mx-auto w-full max-w-[460px] py-8 sm:py-10">
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-10 -z-10 h-60 rounded-3xl bg-gradient-to-tr from-violet-500/25 via-indigo-400/20 to-cyan-400/25 blur-2xl dark:from-violet-600/35 dark:via-indigo-500/25 dark:to-cyan-500/25"
            />

            <button
                type="button"
                onMouseEnter={() => setFocusedTech("react")}
                onMouseLeave={() => setFocusedTech(null)}
                onClick={() => setFocusedTech((prev) => (prev === "react" ? null : "react"))}
                className={cn(
                    "absolute -top-1 right-4 z-20 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold shadow-md backdrop-blur-md transition-all duration-300 hover:-translate-y-1 sm:right-8",
                    focusedTech === "react"
                        ? "scale-105 border-cyan-400 bg-white text-slate-950 shadow-cyan-500/25 dark:border-cyan-400 dark:bg-[#131b38] dark:text-white"
                        : "border-slate-200/90 bg-white/95 text-slate-700 hover:border-cyan-400/50 dark:border-white/12 dark:bg-[#0e152b]/90 dark:text-slate-200"
                )}
            >
                <span dir="ltr">React</span>
                <span className="h-2 w-2 rounded-full bg-cyan-500 shadow-[0_0_8px_rgba(6,182,212,0.85)]" />
            </button>

            <div
                dir="ltr"
                className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white/95 text-left shadow-[0_18px_45px_rgba(15,23,42,0.08)] backdrop-blur-xl transition-all duration-300 hover:border-indigo-400/40 dark:border-white/12 dark:bg-[#0a0f22]/90 dark:shadow-[0_20px_50px_rgba(0,0,0,0.45)]"
            >
                <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-white/10">
                    <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
                        <span className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
                        <span className="ml-2 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                            nozhan.config.ts
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={handleCopyCode}
                        aria-label="کپی کد پیکربندی"
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[10px] text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-200"
                    >
                        {copied ? (
                            <>
                                <Check className="h-3 w-3 text-emerald-500" />
                                <span>copied</span>
                            </>
                        ) : (
                            <>
                                <Copy className="h-3 w-3" />
                                <span>copy</span>
                            </>
                        )}
                    </button>
                </div>

                <pre className="overflow-x-auto px-5 py-5 font-mono text-xs leading-7 sm:text-[13px]">
                    <code>
                        <span className="text-purple-600 dark:text-purple-400">const</span>{" "}
                        <span className="text-sky-600 dark:text-cyan-300">project</span>{" "}
                        <span className="text-slate-400">=</span>{" "}
                        <span className="text-purple-600 dark:text-purple-400">await</span>{" "}
                        <span className="text-indigo-600 dark:text-indigo-300">nozhan</span>
                        <span className="text-slate-400">.</span>
                        <span className="text-amber-600 dark:text-amber-300">build</span>
                        <span className="text-slate-400">({"{"}</span>
                        {"\n"}
                        <span
                            className={cn(
                                "-mx-2 block rounded-md px-2 transition-colors duration-200",
                                isStackHighlighted &&
                                "bg-cyan-500/15 ring-1 ring-cyan-400/40 dark:bg-cyan-400/15"
                            )}
                        >
                            {"  "}
                            <span className="text-slate-700 dark:text-slate-200">stack:</span>{" "}
                            <span className="text-slate-400">[</span>
                            {stack.map((item, i) => (
                                <span key={`${item}-${i}`}>
                                    <span className="text-emerald-600 dark:text-emerald-300">
                                        &apos;{item}&apos;
                                    </span>
                                    {i < stack.length - 1 && (
                                        <span className="text-slate-400">, </span>
                                    )}
                                </span>
                            ))}
                            <span className="text-slate-400">],</span>
                        </span>
                        <span
                            className={cn(
                                "-mx-2 block rounded-md px-2 transition-colors duration-200",
                                isCmsHighlighted &&
                                "bg-sky-500/15 ring-1 ring-sky-400/40 dark:bg-sky-400/15"
                            )}
                        >
                            {"  "}
                            <span className="text-slate-700 dark:text-slate-200">cms:</span>{" "}
                            <span className="text-emerald-600 dark:text-emerald-300">
                                &apos;{cms}&apos;
                            </span>{" "}
                            <span className="text-purple-600 dark:text-purple-400">|</span>{" "}
                            <span className="text-emerald-600 dark:text-emerald-300">
                                &apos;custom&apos;
                            </span>
                            <span className="text-slate-400">,</span>
                        </span>
                        {"  "}
                        <span className="text-slate-700 dark:text-slate-200">design:</span>{" "}
                        <span className="text-emerald-600 dark:text-emerald-300">
                            &apos;{design}&apos;
                        </span>
                        <span className="text-slate-400">,</span>
                        {"\n"}
                        {"  "}
                        <span className="text-slate-700 dark:text-slate-200">speed:</span>{" "}
                        <span className="text-emerald-600 dark:text-emerald-300">
                            &apos;{speed}&apos;
                        </span>
                        <span className="text-slate-400">,</span>
                        {"\n"}
                        <span className="text-slate-400">{"});"}</span>
                        {"\n"}
                        <span className="text-slate-400 dark:text-slate-500">{comment}</span>
                    </code>
                </pre>
            </div>

            <button
                type="button"
                onMouseEnter={() => setFocusedTech("nextjs")}
                onMouseLeave={() => setFocusedTech(null)}
                onClick={() => setFocusedTech((prev) => (prev === "nextjs" ? null : "nextjs"))}
                className={cn(
                    "absolute bottom-1 left-2 z-20 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold shadow-md backdrop-blur-md transition-all duration-300 hover:-translate-y-1 sm:left-4",
                    focusedTech === "nextjs"
                        ? "scale-105 border-indigo-400 bg-white text-slate-950 shadow-indigo-500/25 dark:border-indigo-400 dark:bg-[#131b38] dark:text-white"
                        : "border-slate-200/90 bg-white/95 text-slate-700 hover:border-indigo-400/50 dark:border-white/12 dark:bg-[#0e152b]/90 dark:text-slate-200"
                )}
            >
                <span dir="ltr">Next.js</span>
                <span className="h-2 w-2 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.85)]" />
            </button>

            <button
                type="button"
                onMouseEnter={() => setFocusedTech("wordpress")}
                onMouseLeave={() => setFocusedTech(null)}
                onClick={() =>
                    setFocusedTech((prev) => (prev === "wordpress" ? null : "wordpress"))
                }
                className={cn(
                    "absolute right-10 -bottom-1 z-20 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold shadow-md backdrop-blur-md transition-all duration-300 hover:-translate-y-1 sm:right-14",
                    focusedTech === "wordpress"
                        ? "scale-105 border-sky-400 bg-white text-slate-950 shadow-sky-500/25 dark:border-sky-400 dark:bg-[#131b38] dark:text-white"
                        : "border-slate-200/90 bg-white/95 text-slate-700 hover:border-sky-400/50 dark:border-white/12 dark:bg-[#0e152b]/90 dark:text-slate-200"
                )}
            >
                <span dir="ltr">WordPress</span>
                <span className="h-2 w-2 rounded-full bg-sky-500 shadow-[0_0_8px_rgba(14,165,233,0.85)]" />
            </button>
        </div>
    );
}
