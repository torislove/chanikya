import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  BrowserTab,
  BuddhiMessage,
  BusinessCard,
  GlanceItem,
  SearchScope,
  ShieldPreset,
  ThemeId,
  UserLocation,
  VaultData,
  VaultFolder,
} from "../types";
import { api } from "../api/client";
import { hostBridge } from "../bridge/hostBridge";

interface AppState {
  searchScope: SearchScope;
  setSearchScope: (scope: SearchScope) => void;
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  toggleTheme: () => void;
  country: string;
  setCountry: (country: string) => void;
  userLocation: UserLocation | null;
  locating: boolean;
  locateMe: () => Promise<UserLocation | null>;
  clearLocation: () => void;
  recentSearches: string[];
  addRecentSearch: (q: string) => void;
  removeRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;
  shieldPreset: ShieldPreset;
  setShieldPreset: (preset: ShieldPreset) => void;
  siteExceptions: string[];
  toggleSiteException: (host: string) => void;
  tabs: BrowserTab[];
  activeTabId: string;
  activeTab: BrowserTab;
  navigate: (route: string, title?: string) => void;
  openNewTab: (route?: string, title?: string) => void;
  closeTab: (id: string) => void;
  switchTab: (id: string) => void;
  xrayOpen: boolean;
  setXrayOpen: (open: boolean) => void;
  xrayHost: string;
  setXrayHost: (host: string) => void;
  openXrayFor: (host: string) => void;
  buddhiOpen: boolean;
  setBuddhiOpen: (open: boolean) => void;
  buddhiMessages: BuddhiMessage[];
  buddhiBusy: boolean;
  autoSpeak: boolean;
  setAutoSpeak: (on: boolean) => void;
  askBuddhi: (text: string, opts?: { speak?: boolean; scope?: string }) => Promise<void>;
  clearBuddhi: () => void;
  glanceItem: GlanceItem | null;
  setGlanceItem: (item: GlanceItem | null) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  vault: VaultData;
  toggleSaveBusiness: (card: BusinessCard) => void;
  saveManyBusinesses: (cards: BusinessCard[]) => void;
  setSavedBusinessMeta: (id: string, meta: { folder?: Exclude<VaultFolder, "All">; note?: string }) => void;
  addBookmark: (title: string, route: string, folder?: string) => void;
  removeBookmark: (id: string) => void;
}

const AppStateContext = createContext<AppState | null>(null);
const DEFAULT_VAULT: VaultData = { businesses: [], bookmarks: [] };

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
  if (path === "/") return "Search";
  if (path.startsWith("/omni")) return "Search Results";
  if (path.startsWith("/search")) return "Businesses";
  if (path.startsWith("/jobs")) return "Jobs";
  if (path.startsWith("/showcase") || path.startsWith("/u/")) return "Showcase";
  if (path.startsWith("/add")) return "List Your Business";
  if (path.startsWith("/blocking")) return "Privacy";
  if (path.startsWith("/vault")) return "Saved Leads";
  if (path.startsWith("/settings")) return "Settings";
  return "Chanikya";
}

function initialRoute(): string {
  return window.location.hash.replace(/^#/, "") || "/";
}

export function speakText(text: string) {
  if (!("speechSynthesis" in window) || !text.trim()) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "en-US";
  utter.rate = 1.0;
  window.speechSynthesis.speak(utter);
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [searchScope, setSearchScope] = useState<SearchScope>("all");
  const [theme, setThemeState] = useState<ThemeId>(() => {
    const raw = localStorage.getItem("chanikya.theme");
    return raw === "dark" ? "dark" : "light";
  });
  const [country, setCountryState] = useState(() => localStorage.getItem("chanikya.country") || "ALL");
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readJson<string[]>("chanikya.recent", []),
  );
  const [shieldPreset, setShieldState] = useState<ShieldPreset>(
    () => (localStorage.getItem("chanikya.shield.preset") as ShieldPreset | null) || "family",
  );
  const [siteExceptions, setSiteExceptions] = useState<string[]>(() =>
    readJson<string[]>("chanikya.shield.exceptions", []),
  );
  const [tabs, setTabs] = useState<BrowserTab[]>(() => [
    { id: "tab-1", title: titleForRoute(initialRoute()), route: initialRoute(), lastActiveAt: Date.now() },
  ]);
  const [activeTabId, setActiveTabId] = useState("tab-1");
  const [xrayOpen, setXrayOpen] = useState(false);
  const [xrayHost, setXrayHost] = useState("koramangala.example");
  const [buddhiOpen, setBuddhiOpen] = useState(false);
  const [buddhiMessages, setBuddhiMessages] = useState<BuddhiMessage[]>([]);
  const [buddhiBusy, setBuddhiBusy] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [glanceItem, setGlanceItem] = useState<GlanceItem | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [vault, setVault] = useState<VaultData>(() => {
    const raw = readJson<Partial<VaultData>>("chanikya.vault", DEFAULT_VAULT);
    return {
      businesses: Array.isArray(raw.businesses) ? raw.businesses : [],
      bookmarks: Array.isArray(raw.bookmarks) ? raw.bookmarks : [],
    };
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.setAttribute("lang", "en");
    document.documentElement.setAttribute("dir", "ltr");
  }, [theme]);

  const persistVault = useCallback((updater: (prev: VaultData) => VaultData) => {
    setVault((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem("chanikya.vault", JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const setTheme = useCallback((next: ThemeId) => {
    setThemeState(next);
    localStorage.setItem("chanikya.theme", next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("chanikya.theme", next);
      return next;
    });
  }, []);

  const setCountry = useCallback((next: string) => {
    const clean = next.toUpperCase();
    setCountryState(clean);
    localStorage.setItem("chanikya.country", clean);
  }, []);

  const locateMe = useCallback((): Promise<UserLocation | null> => {
    if (!("geolocation" in navigator)) return Promise.resolve(null);
    setLocating(true);
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lon = Number(pos.coords.longitude.toFixed(5));
          const loc: UserLocation = { lat, lon, label: "Near you" };
          setUserLocation(loc);
          setLocating(false);
          api
            .osmReverse(lat, lon)
            .then((addr) => {
              const nice = [addr.suburb, addr.city].filter(Boolean).join(", ") || addr.state_region || "Near you";
              setUserLocation({ lat, lon, label: nice });
            })
            .catch(() => undefined);
          resolve(loc);
        },
        () => {
          setLocating(false);
          resolve(null);
        },
        { timeout: 6000, maximumAge: 300_000 },
      );
    });
  }, []);

  const clearLocation = useCallback(() => setUserLocation(null), []);

  const addRecentSearch = useCallback((q: string) => {
    const clean = q.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [clean, ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 8);
      try {
        localStorage.setItem("chanikya.recent", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((q: string) => {
    setRecentSearches((prev) => {
      const next = prev.filter((item) => item !== q);
      try {
        localStorage.setItem("chanikya.recent", JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem("chanikya.recent");
    } catch {
      // ignore
    }
  }, []);

  const setShieldPreset = useCallback((next: ShieldPreset) => {
    setShieldState(next);
    hostBridge.setShieldPreset(next);
  }, []);

  const toggleSiteException = useCallback((host: string) => {
    setSiteExceptions((prev) => {
      const next = prev.includes(host) ? prev.filter((item) => item !== host) : [...prev, host];
      localStorage.setItem("chanikya.shield.exceptions", JSON.stringify(next));
      return next;
    });
  }, []);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId],
  );

  const syncHash = useCallback((route: string) => {
    const nextHash = `#${route.startsWith("/") ? route : `/${route}`}`;
    if (window.location.hash !== nextHash) window.history.replaceState(null, "", nextHash);
  }, []);

  const navigate = useCallback(
    (route: string, title?: string) => {
      const normalized = route.startsWith("/") ? route : `/${route}`;
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === activeTabId
            ? { ...tab, route: normalized, title: title || titleForRoute(normalized), lastActiveAt: Date.now() }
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
          syncHash("/");
          return [{ id: prev[0].id, title: "Search", route: "/", lastActiveAt: Date.now() }];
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
      setTabs((prev) => prev.map((t) => (t.id === id ? { ...t, lastActiveAt: Date.now() } : t)));
      setActiveTabId(id);
      const target = tabs.find((t) => t.id === id);
      if (target) syncHash(target.route);
    },
    [tabs, syncHash],
  );

  const openXrayFor = useCallback((host: string) => {
    setXrayHost(hostBridge.extractHost(host) || host);
    setXrayOpen(true);
  }, []);

  const askBuddhi = useCallback(
    async (text: string, opts?: { speak?: boolean; scope?: string }) => {
      const clean = text.trim();
      if (clean.length < 2) return;
      setBuddhiOpen(true);
      setBuddhiBusy(true);
      const userMsg: BuddhiMessage = { id: `u-${Date.now()}`, role: "user", content: clean };
      const historySnapshot = buddhiMessages.slice(-8).map((m) => ({ role: m.role, content: m.content }));
      setBuddhiMessages((prev) => [...prev, userMsg]);
      try {
        const res = await api.buddhiAsk({
          q: clean,
          country: country !== "ALL" ? country : undefined,
          scope: opts?.scope || (searchScope === "all" || searchScope === "ai" ? "auto" : searchScope),
          active_mode: searchScope,
          theme,
          history: historySnapshot,
          active_host: xrayOpen ? xrayHost : undefined,
          lat: userLocation?.lat,
          lon: userLocation?.lon,
          radius_m: userLocation ? 25000 : undefined,
        });
        const assistantMsg: BuddhiMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.summary,
          highlights: res.highlights,
          followups: res.followups,
          visual_cards: res.visual_cards,
          intelligence: res.intelligence,
          model: res.model,
          active_mode: res.active_mode || searchScope,
          persona_label: res.persona_label,
          action_widget: res.action_widget,
        };
        setBuddhiMessages((prev) => [...prev, assistantMsg]);
        if (opts?.speak || autoSpeak) speakText(res.speech_text);
      } catch (err) {
        setBuddhiMessages((prev) => [
          ...prev,
          { id: `e-${Date.now()}`, role: "assistant", content: err instanceof Error ? err.message : "Could not answer right now." },
        ]);
      } finally {
        setBuddhiBusy(false);
      }
    },
    [autoSpeak, buddhiMessages, country, searchScope, theme, userLocation, xrayHost, xrayOpen],
  );

  const clearBuddhi = useCallback(() => {
    window.speechSynthesis?.cancel();
    setBuddhiMessages([]);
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

  const saveManyBusinesses = useCallback(
    (cards: BusinessCard[]) => {
      persistVault((prev) => {
        const seen = new Set(prev.businesses.map((b) => b.id));
        const added = cards.filter((c) => !seen.has(c.id));
        return { ...prev, businesses: [...added, ...prev.businesses] };
      });
    },
    [persistVault],
  );

  const setSavedBusinessMeta = useCallback(
    (id: string, meta: { folder?: Exclude<VaultFolder, "All">; note?: string }) => {
      persistVault((prev) => ({
        ...prev,
        folders: meta.folder !== undefined ? { ...(prev.folders || {}), [id]: meta.folder } : prev.folders,
        notes: meta.note !== undefined ? { ...(prev.notes || {}), [id]: meta.note } : prev.notes,
      }));
    },
    [persistVault],
  );

  const addBookmark = useCallback(
    (title: string, route: string, folder?: string) => {
      persistVault((prev) => {
        if (prev.bookmarks.some((b) => b.route === route)) return prev;
        return {
          ...prev,
          bookmarks: [{ id: `bm-${Date.now()}`, title, route, folder, savedAt: new Date().toISOString() }, ...prev.bookmarks],
        };
      });
    },
    [persistVault],
  );

  const removeBookmark = useCallback(
    (id: string) => {
      persistVault((prev) => ({ ...prev, bookmarks: prev.bookmarks.filter((b) => b.id !== id) }));
    },
    [persistVault],
  );

  useEffect(() => {
    const onHash = () => navigate(initialRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [navigate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((p) => !p);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        setBuddhiOpen((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value: AppState = {
    searchScope, setSearchScope,
    theme, setTheme, toggleTheme,
    country, setCountry,
    userLocation, locating, locateMe, clearLocation,
    recentSearches, addRecentSearch, removeRecentSearch, clearRecentSearches,
    shieldPreset, setShieldPreset, siteExceptions, toggleSiteException,
    tabs, activeTabId, activeTab, navigate, openNewTab, closeTab, switchTab,
    xrayOpen, setXrayOpen, xrayHost, setXrayHost, openXrayFor,
    buddhiOpen, setBuddhiOpen, buddhiMessages, buddhiBusy, autoSpeak, setAutoSpeak, askBuddhi, clearBuddhi,
    glanceItem, setGlanceItem, commandOpen, setCommandOpen,
    vault, toggleSaveBusiness, saveManyBusinesses, setSavedBusinessMeta, addBookmark, removeBookmark,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}
