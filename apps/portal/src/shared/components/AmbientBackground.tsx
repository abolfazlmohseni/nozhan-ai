export function AmbientBackground() {
    return (
        <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden"
        >
            {/* Subtle monochrome light refraction so glass cards have depth without any purple/neon tint */}
            <div className="absolute -top-48 right-[-6%] h-[30rem] w-[30rem] rounded-full bg-zinc-400/15 blur-[130px] dark:bg-white/[0.045]" />
            <div className="absolute top-[38%] left-[-10%] h-[28rem] w-[28rem] rounded-full bg-zinc-300/20 blur-[140px] dark:bg-cyan-400/[0.03]" />
            <div className="absolute bottom-[-18%] right-[28%] h-[26rem] w-[26rem] rounded-full bg-zinc-300/15 blur-[130px] dark:bg-white/[0.03]" />
        </div>
    );
}
