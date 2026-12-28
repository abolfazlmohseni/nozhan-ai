export function AmbientBackground() {
    return (
        <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 -z-10 overflow-hidden print:hidden"
        >
            <div className="absolute -top-32 right-[-10%] h-[28rem] w-[28rem] rounded-full bg-cyan-400/18 blur-[110px] dark:bg-cyan-500/12" />
            <div className="absolute top-[28%] left-[-12%] h-[26rem] w-[26rem] rounded-full bg-violet-500/14 blur-[120px] dark:bg-violet-500/12" />
            <div className="absolute bottom-[-12%] right-[24%] h-[24rem] w-[24rem] rounded-full bg-sky-400/14 blur-[110px] dark:bg-indigo-500/12" />
        </div>
    );
}
