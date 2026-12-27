"use client";

import { cn } from "@/lib/cn";

interface GlowOrb {
    id: string;
    side: "left" | "right";
    top: string;
    sizeClass: string;
    tone: "blue" | "purple" | "pink";
    blurClass: string;
}

const ORBS: GlowOrb[] = [
    {
        id: "orb-1",
        side: "left",
        top: "6%",
        sizeClass: "h-[280px] w-[280px] md:h-[320px] md:w-[320px]",
        tone: "blue",
        blurClass: "blur-[75px]",
    },
    {
        id: "orb-2",
        side: "right",
        top: "20%",
        sizeClass: "h-[260px] w-[260px] md:h-[300px] md:w-[300px]",
        tone: "purple",
        blurClass: "blur-[75px]",
    },
    {
        id: "orb-3",
        side: "left",
        top: "36%",
        sizeClass: "h-[250px] w-[250px] md:h-[290px] md:w-[290px]",
        tone: "pink",
        blurClass: "blur-[70px]",
    },
    {
        id: "orb-4",
        side: "right",
        top: "52%",
        sizeClass: "h-[280px] w-[280px] md:h-[320px] md:w-[320px]",
        tone: "blue",
        blurClass: "blur-[75px]",
    },
    {
        id: "orb-5",
        side: "left",
        top: "68%",
        sizeClass: "h-[260px] w-[260px] md:h-[300px] md:w-[300px]",
        tone: "purple",
        blurClass: "blur-[75px]",
    },
    {
        id: "orb-6",
        side: "right",
        top: "84%",
        sizeClass: "h-[250px] w-[250px] md:h-[290px] md:w-[290px]",
        tone: "pink",
        blurClass: "blur-[70px]",
    },
];

const TONE_CLASSES: Record<GlowOrb["tone"], string> = {
    blue: "bg-[var(--glow-blue)]",
    purple: "bg-[var(--glow-purple)]",
    pink: "bg-[var(--glow-pink)]",
};

export function AmbientBackground() {
    return (
        <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 min-h-full overflow-x-clip select-none"
        >
            {ORBS.map((orb) => (
                <span
                    key={orb.id}
                    style={{ top: orb.top }}
                    className={cn(
                        "absolute rounded-full transition-colors duration-300",
                        orb.sizeClass,
                        orb.blurClass,
                        TONE_CLASSES[orb.tone],
                        orb.side === "left"
                            ? "-left-20 md:-left-12"
                            : "-right-20 md:-right-12"
                    )}
                />
            ))}
        </div>
    );
}