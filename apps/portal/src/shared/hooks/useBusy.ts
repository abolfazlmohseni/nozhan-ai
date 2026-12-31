import { useCallback, useState } from "react";

/**
 * Tracks per-button/per-action loading keys so clicking one button
 * never puts unrelated buttons on the page into a loading state.
 */
export function useBusy() {
    const [busyKeys, setBusyKeys] = useState<Record<string, boolean>>({});

    const isBusy = useCallback(
        (key: string) => Boolean(busyKeys[key]),
        [busyKeys]
    );

    const anyBusy = Object.values(busyKeys).some(Boolean);

    const run = useCallback(async <T,>(key: string, fn: () => Promise<T>): Promise<T> => {
        setBusyKeys((prev) => ({ ...prev, [key]: true }));
        try {
            return await fn();
        } finally {
            setBusyKeys((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
            });
        }
    }, []);

    return { busyKeys, isBusy, anyBusy, run };
}
