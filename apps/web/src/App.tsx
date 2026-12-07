import { AppStateProvider, useAppState } from "./context/AppStateContext";
import { BrowserChrome } from "./components/BrowserChrome";
import { CommandPalette } from "./components/CommandPalette";
import { OnboardingModal } from "./components/OnboardingModal";
import { XRaySidebar } from "./components/XRaySidebar";
import { HomePage } from "./pages/HomePage";
import { OmniResultsPage } from "./pages/OmniResultsPage";
import { SearchPage } from "./pages/SearchPage";
import { StudyPage } from "./pages/StudyPage";
import { JobsPage } from "./pages/JobsPage";
import { ShowcasePage } from "./pages/ShowcasePage";
import { ProfilePage } from "./pages/ProfilePage";
import { AddBusinessPage } from "./pages/AddBusinessPage";
import { NewsPage } from "./pages/NewsPage";
import { BlockingPage } from "./pages/BlockingPage";
import { VaultPage } from "./pages/VaultPage";
import { SettingsPage } from "./pages/SettingsPage";

function renderRoute(route: string) {
  const path = route.split("?")[0] || "/";
  if (path === "/") return <HomePage />;
  if (path === "/omni") return <OmniResultsPage />;
  if (path === "/search") return <SearchPage />;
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
    <div className="flex h-full min-h-0">
      <div className={`flex-1 min-w-0 overflow-y-auto ${splitRoute && mode !== "dhyana" ? "border-r border-[var(--border-subtle)]" : ""}`}>
        {renderRoute(activeTab.route)}
      </div>

      {splitRoute && mode !== "dhyana" && (
        <div className="hidden lg:flex w-[44%] min-w-[360px] flex-col overflow-hidden bg-[var(--bg-canvas)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-chrome)] px-3 py-1.5 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[var(--accent)]">Split View</span>
              <select
                value={splitRoute}
                onChange={(e) => setSplitRoute(e.target.value)}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2 py-0.5 text-xs"
              >
                <option value="/study">Study · Gurukul</option>
                <option value="/news">Markets &amp; News</option>
                <option value="/jobs">Karma Jobs</option>
                <option value="/vault">Local Vault</option>
                <option value="/search">Discovery</option>
              </select>
            </div>
            <button type="button" onClick={() => setSplitRoute(null)} className="text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer">
              Close
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">{renderRoute(splitRoute)}</div>
        </div>
      )}

      <XRaySidebar />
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
      <OnboardingModal />
    </AppStateProvider>
  );
}
