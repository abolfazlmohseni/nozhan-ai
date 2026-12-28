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
    setTheme: (next: ThemeMode) => void;
    toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readTheme(): ThemeMode {
    if (typeof window === "undefined") return "light";
    try {
        const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (saved === "dark" || saved === "light") return saved;
    } catch {
        // ignore storage errors
    }
    if (document.documentElement.classList.contains("dark")) return "dark";
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
}

function applyTheme(mode: ThemeMode) {
    const root = document.documentElement;
    if (mode === "dark") {
        root.classList.add("dark");
        root.style.colorScheme = "dark";
    } else {
        root.classList.remove("dark");
        root.style.colorScheme = "light";
    }
}

function subscribe(cb: () => void) {
    const onStorage = (e: StorageEvent) => {
        if (e.key === THEME_STORAGE_KEY) cb();
    };
    const onCustom = () => cb();
    window.addEventListener("storage", onStorage);
    window.addEventListener(THEME_CHANGE_EVENT, onCustom);
    return () => {
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(THEME_CHANGE_EVENT, onCustom);
    };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
    const theme = useSyncExternalStore<ThemeMode>(subscribe, readTheme, () => "light");

    useEffect(() => {
        applyTheme(theme);
    }, [theme]);

    const setTheme = useCallback((next: ThemeMode) => {
        applyTheme(next);
        try {
            window.localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
            // ignore
        }
        window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
    }, []);

    const toggleTheme = useCallback(() => {
        setTheme(readTheme() === "dark" ? "light" : "dark");
    }, [setTheme]);

    const value = useMemo(
        () => ({ theme, isDark: theme === "dark", setTheme, toggleTheme }),
        [theme, setTheme, toggleTheme]
    );

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    const ctx = useContext(ThemeContext);
    if (!ctx) {
        return {
            theme: "light" as ThemeMode,
            isDark: false,
            setTheme: () => {},
            toggleTheme: () => {},
        };
    }
    return ctx;
}
