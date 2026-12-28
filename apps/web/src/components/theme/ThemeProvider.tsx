"use client";

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useSyncExternalStore,
    type ReactNode,
} from "react";

export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "noujan_theme";
const THEME_CHANGE_EVENT = "noujan:theme-change";

interface ThemeContextValue {
    theme: ThemeMode;
    isDark: boolean;
    mounted: boolean;
    setTheme: (next: ThemeMode) => void;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStoredOrSystemTheme(): ThemeMode {
    if (typeof window === "undefined") return "light";
    try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === "dark" || stored === "light") return stored;
    } catch {
        // ignore storage access issues
    }
    if (document.documentElement.classList.contains("dark")) {
        return "dark";
    }
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
}

function applyThemeToDocument(theme: ThemeMode) {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (theme === "dark") {
        root.classList.add("dark");
        root.style.colorScheme = "dark";
    } else {
        root.classList.remove("dark");
        root.style.colorScheme = "light";
    }
}

function subscribeTheme(onStoreChange: () => void) {
    if (typeof window === "undefined") return () => {};
    const onStorage = (e: StorageEvent) => {
        if (e.key === THEME_STORAGE_KEY) onStoreChange();
    };
    const onCustom = () => onStoreChange();
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onMedia = () => {
        try {
            if (!window.localStorage.getItem(THEME_STORAGE_KEY)) onStoreChange();
        } catch {
            onStoreChange();
        }
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(THEME_CHANGE_EVENT, onCustom);
    media?.addEventListener?.("change", onMedia);

    return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(THEME_CHANGE_EVENT, onCustom);
        media?.removeEventListener?.("change", onMedia);
    };
}

const subscribeNoop = () => () => {};

export function ThemeProvider({ children }: { children: ReactNode }) {
    const mounted = useSyncExternalStore(
        subscribeNoop,
        () => true,
        () => false
    );

    const theme = useSyncExternalStore<ThemeMode>(
        subscribeTheme,
        readStoredOrSystemTheme,
        () => "light"
    );

    useEffect(() => {
        applyThemeToDocument(theme);
    }, [theme]);

    const setTheme = useCallback((next: ThemeMode) => {
        applyThemeToDocument(next);
        try {
            window.localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
            // ignore storage errors
        }
        window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
    }, []);

    const toggleTheme = useCallback(() => {
        const current = readStoredOrSystemTheme();
        setTheme(current === "dark" ? "light" : "dark");
    }, [setTheme]);

    const value = useMemo<ThemeContextValue>(
        () => ({
            theme,
            isDark: mounted && theme === "dark",
            mounted,
            setTheme,
            toggleTheme,
        }),
        [theme, mounted, setTheme, toggleTheme]
    );

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
    const ctx = useContext(ThemeContext);
    if (!ctx) {
        return {
            theme: "light",
            isDark: false,
            mounted: false,
            setTheme: () => {},
            toggleTheme: () => {},
        };
    }
    return ctx;
}
