import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  BrowserMode,
  BrowserTab,
  BusinessCard,
  GurukulItem,
  SearchScope,
  ShieldPreset,
  TabLayout,
  ThemePreference,
  VaultData,
} from "../types";
import { getLangMeta, type BhashaLang } from "../i18n/translations";
import { hostBridge } from "../bridge/hostBridge";

interface AppState {
  mode: BrowserMode;
  setMode: (mode: BrowserMode) => void;
  searchScope: SearchScope;
  setSearchScope: (scope: SearchScope) => void;
  lang: BhashaLang;
  setLang: (lang: BhashaLang) => void;
  theme: ThemePreference;
  resolvedTheme: "dark" | "light";
  setTheme: (theme: ThemePreference) => void;
  country: string;
  setCountry: (country: string) => void;
  shieldPreset: ShieldPreset;
  setShieldPreset: (preset: ShieldPreset) => void;
  siteExceptions: string[];
  toggleSiteException: (host: string) => void;
  tabLayout: TabLayout;
  setTabLayout: (layout: TabLayout) => void;
  tabs: BrowserTab[];
  activeTabId: string;
  activeTab: BrowserTab;
  navigate: (route: string, title?: string) => void;
  openNewTab: (route?: string, title?: string) => void;
  closeTab: (id: string) => void;
  switchTab: (id: string) => void;
  splitRoute: string | null;
  setSplitRoute: (route: string | null) => void;
  xrayOpen: boolean;
  setXrayOpen: (open: boolean) => void;
  xrayHost: string;
  setXrayHost: (host: string) => void;
  openXrayFor: (host: string) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  onboardingDone: boolean;
  completeOnboarding: () => void;
  vault: VaultData;
  toggleSaveBusiness: (card: BusinessCard) => void;
  toggleSavePaper: (paper: GurukulItem) => void;
  addBookmark: (title: string, route: string) => void;
  removeBookmark: (id: string) => void;
}

const AppStateContext = createContext<AppState | null>(null);

const DEFAULT_VAULT: VaultData = { businesses: [], papers: [], bookmarks: [] };

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function titleForRoute(route: string): string {
  const path = route.split("?")[0] || "/";
  if (path === "/") return "New Tab";
  if (path.startsWith("/omni")) return "Omni Intelligence";
  if (path.startsWith("/search")) return "Discovery";
  if (path.startsWith("/study")) return "Study · Gurukul";
  if (path.startsWith("/jobs")) return "Karma Jobs";
  if (path.startsWith("/news")) return "Markets & News";
  if (path.startsWith("/showcase") || path.startsWith("/u/")) return "Showcase";
  if (path.startsWith("/add")) return "Add Business";
  if (path.startsWith("/blocking")) return "Shield & Privacy";
  if (path.startsWith("/vault")) return "Local Vault";
  if (path.startsWith("/settings")) return "Settings";
  return "Chanikya";
}

function initialRoute(): string {
  const raw = window.location.hash.replace(/^#/, "");
  return raw || "/";
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<BrowserMode>(() => {
    const saved = localStorage.getItem("chanikya.mode") as BrowserMode | null;
    return saved && ["dhyana", "work", "study"].includes(saved) ? saved : "dhyana";
  });
  const [searchScope, setSearchScope] = useState<SearchScope>("dhyana");
  const [lang, setLangState] = useState<BhashaLang>(
    () => (localStorage.getItem("chanikya.lang") as BhashaLang | null) || "en",
  );
  const [theme, setThemeState] = useState<ThemePreference>(
    () => (localStorage.getItem("chanikya.theme") as ThemePreference | null) || "dark",
  );
  const [systemDark, setSystemDark] = useState(() =>
    window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)").matches : true,
  );
  const [country, setCountryState] = useState(() => localStorage.getItem("chanikya.country") || "ALL");
  const [shieldPreset, setShieldState] = useState<ShieldPreset>(
    () => (localStorage.getItem("chanikya.shield.preset") as ShieldPreset | null) || "family",
  );
  const [siteExceptions, setSiteExceptions] = useState<string[]>(() =>
    readJson<string[]>("chanikya.shield.exceptions", []),
  );
  const [tabLayout, setTabLayoutState] = useState<TabLayout>(
    () => (localStorage.getItem("chanikya.tabLayout") as TabLayout | null) || "horizontal",
  );
  const [tabs, setTabs] = useState<BrowserTab[]>(() => [
    { id: "tab-1", title: titleForRoute(initialRoute()), route: initialRoute(), lastActiveAt: Date.now() },
  ]);
  const [activeTabId, setActiveTabId] = useState("tab-1");
  const [splitRoute, setSplitRoute] = useState<string | null>(null);
  const [xrayOpen, setXrayOpen] = useState(false);
  const [xrayHost, setXrayHost] = useState("koramangala.example");
  const [commandOpen, setCommandOpen] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(
    () => localStorage.getItem("chanikya.onboarded") === "1",
  );
  const [vault, setVault] = useState<VaultData>(() => readJson<VaultData>("chanikya.vault", DEFAULT_VAULT));

  const resolvedTheme: "dark" | "light" =
    theme === "system" ? (systemDark ? "dark" : "light") : theme;

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    const meta = getLangMeta(lang);
    document.documentElement.setAttribute("lang", meta.code);
    document.documentElement.setAttribute("dir", meta.dir);
  }, [lang]);

  const setLang = useCallback((next: BhashaLang) => {
    setLangState(next);
    localStorage.setItem("chanikya.lang", next);
  }, []);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  const persistVault = useCallback(
    (updater: (prev: VaultData) => VaultData) => {
      setVault((prev) => {
        const next = updater(prev);
        if (mode !== "private") {
          try {
            localStorage.setItem("chanikya.vault", JSON.stringify(next));
          } catch {
            // ignore quota errors
          }
        }
        return next;
      });
    },
    [mode],
  );

  const setMode = useCallback((next: BrowserMode) => {
    setModeState(next);
    if (next !== "private") {
      localStorage.setItem("chanikya.mode", next);
    }
    if (next === "dhyana") {
      setXrayOpen(false);
      setSplitRoute(null);
    }
  }, []);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    localStorage.setItem("chanikya.theme", next);
  }, []);

  const setCountry = useCallback((next: string) => {
    const clean = next.toUpperCase();
    setCountryState(clean);
    localStorage.setItem("chanikya.country", clean);
  }, []);

  const setShieldPreset = useCallback((next: ShieldPreset) => {
    setShieldState(next);
    hostBridge.setShieldPreset(next);
  }, []);

  const toggleSiteException = useCallback((host: string) => {
    setSiteExceptions((prev) => {
      const exists = prev.includes(host);
      const next = exists ? prev.filter((item) => item !== host) : [...prev, host];
      localStorage.setItem("chanikya.shield.exceptions", JSON.stringify(next));
      return next;
    });
  }, []);

  const setTabLayout = useCallback((next: TabLayout) => {
    setTabLayoutState(next);
    localStorage.setItem("chanikya.tabLayout", next);
  }, []);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId],
  );

  const syncHash = useCallback((route: string) => {
    const nextHash = `#${route.startsWith("/") ? route : `/${route}`}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, "", nextHash);
    }
  }, []);

  const navigate = useCallback(
    (route: string, title?: string) => {
      const normalized = route.startsWith("/") ? route : `/${route}`;
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === activeTabId
            ? { ...tab, route: normalized, title: title || titleForRoute(normalized), lastActiveAt: Date.now(), hibernated: false }
            : tab,
        ),
      );
      syncHash(normalized);
    },
    [activeTabId, syncHash],
  );

  const openNewTab = useCallback(
    (route = "/", title?: string) => {
      const normalized = route.startsWith("/") ? route : `/${route}`;
      const id = `tab-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setTabs((prev) => [
        ...prev,
        { id, title: title || titleForRoute(normalized), route: normalized, lastActiveAt: Date.now() },
      ]);
      setActiveTabId(id);
      syncHash(normalized);
    },
    [syncHash],
  );

  const closeTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        if (prev.length === 1) {
          const reset = [{ id: prev[0].id, title: "New Tab", route: "/", lastActiveAt: Date.now() }];
          syncHash("/");
          return reset;
        }
        const idx = prev.findIndex((t) => t.id === id);
        const filtered = prev.filter((t) => t.id !== id);
        if (id === activeTabId) {
          const fallback = filtered[Math.max(0, idx - 1)];
          setActiveTabId(fallback.id);
          syncHash(fallback.route);
        }
        return filtered;
      });
    },
    [activeTabId, syncHash],
  );

  const switchTab = useCallback(
    (id: string) => {
      setTabs((prev) =>
        prev.map((t) => (t.id === id ? { ...t, lastActiveAt: Date.now(), hibernated: false } : t)),
      );
      setActiveTabId(id);
      const target = tabs.find((t) => t.id === id);
      if (target) syncHash(target.route);
    },
    [tabs, syncHash],
  );

  const openXrayFor = useCallback((host: string) => {
    const clean = hostBridge.extractHost(host) || host;
    setXrayHost(clean);
    setXrayOpen(true);
  }, []);

  const completeOnboarding = useCallback(() => {
    setOnboardingDone(true);
    localStorage.setItem("chanikya.onboarded", "1");
  }, []);

  const toggleSaveBusiness = useCallback(
    (card: BusinessCard) => {
      persistVault((prev) => {
        const exists = prev.businesses.some((b) => b.id === card.id);
        return {
          ...prev,
          businesses: exists ? prev.businesses.filter((b) => b.id !== card.id) : [card, ...prev.businesses],
        };
      });
    },
    [persistVault],
  );

  const toggleSavePaper = useCallback(
    (paper: GurukulItem) => {
      persistVault((prev) => {
        const exists = prev.papers.some((p) => p.url === paper.url);
        return {
          ...prev,
          papers: exists ? prev.papers.filter((p) => p.url !== paper.url) : [paper, ...prev.papers],
        };
      });
    },
    [persistVault],
  );

  const addBookmark = useCallback(
    (title: string, route: string) => {
      persistVault((prev) => {
        if (prev.bookmarks.some((b) => b.route === route)) return prev;
        return {
          ...prev,
          bookmarks: [
            { id: `bm-${Date.now()}`, title, route, savedAt: new Date().toISOString() },
            ...prev.bookmarks,
          ],
        };
      });
    },
    [persistVault],
  );

  const removeBookmark = useCallback(
    (id: string) => {
      persistVault((prev) => ({
        ...prev,
        bookmarks: prev.bookmarks.filter((b) => b.id !== id),
      }));
    },
    [persistVault],
  );

  useEffect(() => {
    const onHash = () => {
      const next = initialRoute();
      navigate(next);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [navigate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "\\") {
        e.preventDefault();
        setSplitRoute((prev) => (prev ? null : "/study"));
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "x") {
        e.preventDefault();
        setXrayOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value: AppState = {
    mode,
    setMode,
    searchScope,
    setSearchScope,
    lang,
    setLang,
    theme,
    resolvedTheme,
    setTheme,
    country,
    setCountry,
    shieldPreset,
    setShieldPreset,
    siteExceptions,
    toggleSiteException,
    tabLayout,
    setTabLayout,
    tabs,
    activeTabId,
    activeTab,
    navigate,
    openNewTab,
    closeTab,
    switchTab,
    splitRoute,
    setSplitRoute,
    xrayOpen,
    setXrayOpen,
    xrayHost,
    setXrayHost,
    openXrayFor,
    commandOpen,
    setCommandOpen,
    onboardingDone,
    completeOnboarding,
    vault,
    toggleSaveBusiness,
    toggleSavePaper,
    addBookmark,
    removeBookmark,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}
