import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type {
  BrowserMode,
  BrowserTab,
  BuddhiMessage,
  BusinessCard,
  GlanceItem,
  GurukulItem,
  KoshaNote,
  SearchScope,
  ShieldPreset,
  TabLayout,
  ThemeId,
  ThemePreference,
  VaultData,
} from "../types";
import { api } from "../api/client";
import { hostBridge } from "../bridge/hostBridge";
import { getLangMeta, type BhashaLang } from "../i18n/translations";
import { VALID_THEME_IDS } from "../themeRegistry";

interface AppState {
  mode: BrowserMode;
  setMode: (mode: BrowserMode) => void;
  searchScope: SearchScope;
  setSearchScope: (scope: SearchScope) => void;
  selectSacredScope: (scope: SearchScope) => void;
  lang: BhashaLang;
  setLang: (lang: BhashaLang) => void;
  theme: ThemePreference;
  resolvedTheme: ThemeId;
  setTheme: (theme: ThemePreference) => void;
  compactMode: boolean;
  setCompactMode: (compact: boolean) => void;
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
  onboardingDone: boolean;
  completeOnboarding: () => void;
  vault: VaultData;
  toggleSaveBusiness: (card: BusinessCard) => void;
  toggleSavePaper: (paper: GurukulItem) => void;
  addBookmark: (title: string, route: string) => void;
  removeBookmark: (id: string) => void;
  koshaNotes: KoshaNote[];
  saveKoshaNote: (title: string, body: string) => void;
  deleteKoshaNote: (id: string) => void;
}

const AppStateContext = createContext<AppState | null>(null);
const DEFAULT_VAULT: VaultData = { businesses: [], papers: [], bookmarks: [] };
const VALID_THEMES: ThemeId[] = VALID_THEME_IDS;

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
  if (path.startsWith("/search")) return "Artha · Businesses";
  if (path.startsWith("/explore")) return "Viśva-Canvas · Graph";
  if (path.startsWith("/study")) return "Gurukul · Study";
  if (path.startsWith("/jobs")) return "Kārya · Jobs";
  if (path.startsWith("/news")) return "Markets & News";
  if (path.startsWith("/showcase") || path.startsWith("/u/")) return "Showcase";
  if (path.startsWith("/add")) return "Add / Claim";
  if (path.startsWith("/blocking")) return "Kavacha · Shield";
  if (path.startsWith("/vault")) return "Kosha Vault";
  if (path.startsWith("/settings")) return "Settings";
  return "Chanikya";
}

function initialRoute(): string {
  return window.location.hash.replace(/^#/, "") || "/";
}

export function speakText(text: string, langCode: BhashaLang, activeMode?: SearchScope) {
  if (!("speechSynthesis" in window) || !text.trim()) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = langCode === "hi" ? "hi-IN" : langCode === "ar" ? "ar-AE" : "en-US";
  utter.rate = activeMode === "dhyana" || activeMode === "gurukul" ? 0.94 : 1.02;
  utter.pitch = activeMode === "dhyana" ? 0.96 : 1.0;
  window.speechSynthesis.speak(utter);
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
  const [theme, setThemeState] = useState<ThemePreference>(() => {
    const raw = localStorage.getItem("chanikya.theme") as string | null;
    if (raw === "dark" || raw === "obsidian" || raw === "tapoloka") return "ink";
    if (raw === "light" || raw === "nalanda" || raw === "alabaster") return "parchment";
    if (raw && (raw === "system" || VALID_THEMES.includes(raw as ThemeId))) return raw as ThemePreference;
    return "parchment";
  });
  const [systemDark, setSystemDark] = useState(() =>
    window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)").matches : true,
  );
  const [compactMode, setCompactState] = useState(
    () => localStorage.getItem("chanikya.compact") === "1",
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
  const [buddhiOpen, setBuddhiOpen] = useState(false);
  const [buddhiMessages, setBuddhiMessages] = useState<BuddhiMessage[]>([]);
  const [buddhiBusy, setBuddhiBusy] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [glanceItem, setGlanceItem] = useState<GlanceItem | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [onboardingDone, setOnboardingDone] = useState(
    () => localStorage.getItem("chanikya.onboarded") === "1",
  );
  const [vault, setVault] = useState<VaultData>(() => readJson<VaultData>("chanikya.vault", DEFAULT_VAULT));
  const [koshaNotes, setKoshaNotes] = useState<KoshaNote[]>(() =>
    readJson<KoshaNote[]>("chanikya.kosha", []),
  );

  const resolvedTheme: ThemeId =
    theme === "system" ? (systemDark ? "ink" : "parchment") : theme;

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    const meta = getLangMeta(lang);
    document.documentElement.setAttribute("lang", meta.code);
    document.documentElement.setAttribute("dir", meta.dir);
  }, [lang]);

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
            // ignore storage errors
          }
        }
        return next;
      });
    },
    [mode],
  );

  const setMode = useCallback((next: BrowserMode) => {
    setModeState(next);
    if (next !== "private") localStorage.setItem("chanikya.mode", next);
    if (next === "dhyana") {
      setXrayOpen(false);
      setSplitRoute(null);
    }
  }, []);

  const setLang = useCallback((next: BhashaLang) => {
    setLangState(next);
    localStorage.setItem("chanikya.lang", next);
  }, []);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    localStorage.setItem("chanikya.theme", next);
  }, []);

  const setCompactMode = useCallback((compact: boolean) => {
    setCompactState(compact);
    localStorage.setItem("chanikya.compact", compact ? "1" : "0");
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
      const next = prev.includes(host) ? prev.filter((item) => item !== host) : [...prev, host];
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

  const selectSacredScope = useCallback(
    (scope: SearchScope) => {
      setSearchScope(scope);
      if (scope === "dhyana") setMode("dhyana");
      else if (scope === "gurukul") setMode("study");
      else if (scope === "artha" || scope === "karya" || scope === "showcase") setMode("work");
      else if (scope === "buddhi") setBuddhiOpen(true);
      else if (scope === "kavacha") navigate("/blocking");
    },
    [navigate, setMode],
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
          return [{ id: prev[0].id, title: "New Tab", route: "/", lastActiveAt: Date.now() }];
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
          scope: opts?.scope || (searchScope === "gurukul" || mode === "study" ? "gurukul" : searchScope === "artha" || searchScope === "karya" || searchScope === "showcase" ? searchScope : "auto"),
          active_mode: searchScope,
          theme: resolvedTheme,
          history: historySnapshot,
          active_host: xrayOpen ? xrayHost : undefined,
        });
        const assistantMsg: BuddhiMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: res.summary,
          highlights: res.highlights,
          followups: res.followups,
          intelligence: res.intelligence,
          model: res.model,
          active_mode: res.active_mode || searchScope,
          persona_label: res.persona_label,
          action_widget: res.action_widget,
        };
        setBuddhiMessages((prev) => [...prev, assistantMsg]);
        if (opts?.speak || autoSpeak) {
          speakText(res.speech_text, lang, searchScope);
        }
      } catch (err) {
        setBuddhiMessages((prev) => [
          ...prev,
          { id: `e-${Date.now()}`, role: "assistant", content: err instanceof Error ? err.message : "Buddhi could not answer." },
        ]);
      } finally {
        setBuddhiBusy(false);
      }
    },
    [autoSpeak, buddhiMessages, country, lang, mode, resolvedTheme, searchScope, xrayHost, xrayOpen],
  );

  const clearBuddhi = useCallback(() => {
    window.speechSynthesis?.cancel();
    setBuddhiMessages([]);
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
          bookmarks: [{ id: `bm-${Date.now()}`, title, route, savedAt: new Date().toISOString() }, ...prev.bookmarks],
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

  const saveKoshaNote = useCallback(
    (title: string, body: string) => {
      const note: KoshaNote = {
        id: `note-${Date.now()}`,
        title: title.trim() || "Untitled study note",
        body,
        updatedAt: new Date().toISOString(),
      };
      setKoshaNotes((prev) => {
        const next = [note, ...prev];
        if (mode !== "private") localStorage.setItem("chanikya.kosha", JSON.stringify(next));
        return next;
      });
    },
    [mode],
  );

  const deleteKoshaNote = useCallback(
    (id: string) => {
      setKoshaNotes((prev) => {
        const next = prev.filter((n) => n.id !== id);
        if (mode !== "private") localStorage.setItem("chanikya.kosha", JSON.stringify(next));
        return next;
      });
    },
    [mode],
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
      } else if ((e.ctrlKey || e.metaKey) && e.key === "\\") {
        e.preventDefault();
        setSplitRoute((p) => (p ? null : "/study"));
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "x") {
        e.preventDefault();
        setXrayOpen((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value: AppState = {
    mode, setMode, searchScope, setSearchScope, selectSacredScope, lang, setLang,
    theme, resolvedTheme, setTheme, compactMode, setCompactMode,
    country, setCountry, shieldPreset, setShieldPreset,
    siteExceptions, toggleSiteException, tabLayout, setTabLayout,
    tabs, activeTabId, activeTab, navigate, openNewTab, closeTab, switchTab,
    splitRoute, setSplitRoute, xrayOpen, setXrayOpen, xrayHost, setXrayHost, openXrayFor,
    buddhiOpen, setBuddhiOpen, buddhiMessages, buddhiBusy, autoSpeak, setAutoSpeak, askBuddhi, clearBuddhi,
    glanceItem, setGlanceItem, commandOpen, setCommandOpen, onboardingDone, completeOnboarding,
    vault, toggleSaveBusiness, toggleSavePaper, addBookmark, removeBookmark,
    koshaNotes, saveKoshaNote, deleteKoshaNote,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}
