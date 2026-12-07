import { lazy, Suspense } from "react";
import { AppStateProvider, useAppState } from "./context/AppStateContext";
import { BrowserChrome } from "./components/BrowserChrome";
import { CommandPalette } from "./components/CommandPalette";
import { HeritageBackdrop } from "./components/HeritageBackdrop";
import { OnboardingModal } from "./components/OnboardingModal";
import { XRaySidebar } from "./components/XRaySidebar";
import { BuddhiDrawer } from "./components/BuddhiDrawer";
import { GlanceModal } from "./components/GlanceModal";
import { HomePage } from "./pages/HomePage";

// Route-level code splitting keeps initial JS under ~65KB gzipped on any device
const OmniResultsPage = lazy(() => import("./pages/OmniResultsPage").then((m) => ({ default: m.OmniResultsPage })));
const SearchPage = lazy(() => import("./pages/SearchPage").then((m) => ({ default: m.SearchPage })));
const ExplorePage = lazy(() => import("./pages/ExplorePage").then((m) => ({ default: m.ExplorePage })));
const StudyPage = lazy(() => import("./pages/StudyPage").then((m) => ({ default: m.StudyPage })));
const JobsPage = lazy(() => import("./pages/JobsPage").then((m) => ({ default: m.JobsPage })));
const ShowcasePage = lazy(() => import("./pages/ShowcasePage").then((m) => ({ default: m.ShowcasePage })));
const ProfilePage = lazy(() => import("./pages/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const AddBusinessPage = lazy(() => import("./pages/AddBusinessPage").then((m) => ({ default: m.AddBusinessPage })));
const NewsPage = lazy(() => import("./pages/NewsPage").then((m) => ({ default: m.NewsPage })));
const BlockingPage = lazy(() => import("./pages/BlockingPage").then((m) => ({ default: m.BlockingPage })));
const VaultPage = lazy(() => import("./pages/VaultPage").then((m) => ({ default: m.VaultPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));

function renderRoute(route: string) {
  const path = route.split("?")[0] || "/";
  if (path === "/") return <HomePage />;
  if (path === "/omni") return <OmniResultsPage />;
  if (path === "/search") return <SearchPage />;
  if (path === "/explore") return <ExplorePage />;
  if (path === "/study") return <StudyPage />;
  if (path === "/jobs") return <JobsPage />;
  if (path === "/showcase") return <ShowcasePage />;
  if (path.startsWith("/u/")) return <ProfilePage handle={decodeURIComponent(path.slice(3))} />;
  if (path === "/add") return <AddBusinessPage />;
  if (path === "/news") return <NewsPage />;
  if (path === "/blocking") return <BlockingPage />;
  if (path === "/vault") return <VaultPage />;
  if (path === "/settings") return <SettingsPage />;
  return <HomePage />;
}

function WorkspaceBody() {
  const { activeTab, splitRoute, setSplitRoute, mode } = useAppState();

  return (
    <div className="relative flex h-full min-h-0">
      <HeritageBackdrop />
      <div className={`relative z-10 flex-1 min-w-0 overflow-y-auto ${splitRoute && mode !== "dhyana" ? "border-r border-[var(--border-subtle)]" : ""}`}>
        <Suspense fallback={<div className="p-8 text-center text-xs text-[var(--ink-muted)]">Loading workspace…</div>}>
          {renderRoute(activeTab.route)}
        </Suspense>
      </div>

      {splitRoute && mode !== "dhyana" && (
        <div className="hidden lg:flex w-[44%] min-w-[360px] flex-col overflow-hidden bg-[var(--bg-canvas)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] px-3 py-1.5 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[var(--accent)]">Split Tiling</span>
              <select
                value={splitRoute}
                onChange={(e) => setSplitRoute(e.target.value)}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-0.5 text-xs"
              >
                <option value="/study">Gurukul · Study &amp; Kosha</option>
                <option value="/news">Markets &amp; News</option>
                <option value="/jobs">Kārya · 3-Lane Jobs</option>
                <option value="/vault">Kosha Vault</option>
                <option value="/search">Artha · Discovery</option>
              </select>
            </div>
            <button type="button" onClick={() => setSplitRoute(null)} className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer">
              Close
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <Suspense fallback={<div className="p-6 text-xs text-[var(--ink-muted)]">Loading pane…</div>}>
              {renderRoute(splitRoute)}
            </Suspense>
          </div>
        </div>
      )}

      <XRaySidebar />
      <BuddhiDrawer />
    </div>
  );
}

export function App() {
  return (
    <AppStateProvider>
      <BrowserChrome>
        <WorkspaceBody />
      </BrowserChrome>
      <CommandPalette />
      <GlanceModal />
      <OnboardingModal />
    </AppStateProvider>
  );
}
