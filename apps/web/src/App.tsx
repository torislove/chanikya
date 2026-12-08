import { lazy, Suspense } from "react";
import { AppStateProvider, useAppState } from "./context/AppStateContext";
import { TradeTrayProvider } from "./context/TradeTrayContext";
import { BrowserChrome } from "./components/BrowserChrome";
import { CommandPalette } from "./components/CommandPalette";
import { XRaySidebar } from "./components/XRaySidebar";
import { GlanceModal } from "./components/GlanceModal";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { SiteFooter } from "./components/SiteFooter";
import { TradeTrayDrawer } from "./components/TradeTrayDrawer";
import { HomePage } from "./pages/HomePage";

const OmniResultsPage = lazy(() => import("./pages/OmniResultsPage").then((m) => ({ default: m.OmniResultsPage })));
const CategoriesPage = lazy(() => import("./pages/CategoriesPage").then((m) => ({ default: m.CategoriesPage })));
const SearchPage = lazy(() => import("./pages/SearchPage").then((m) => ({ default: m.SearchPage })));
const BusinessSitesPage = lazy(() => import("./pages/BusinessSitesPage").then((m) => ({ default: m.BusinessSitesPage })));
const BusinessWebsitePage = lazy(() => import("./pages/BusinessWebsitePage").then((m) => ({ default: m.BusinessWebsitePage })));
const BusinessFeedPage = lazy(() => import("./pages/BusinessFeedPage").then((m) => ({ default: m.BusinessFeedPage })));
const VartaPage = lazy(() => import("./pages/VartaPage").then((m) => ({ default: m.VartaPage })));
const BusinessGroupsPage = lazy(() => import("./pages/BusinessGroupsPage").then((m) => ({ default: m.BusinessGroupsPage })));
const JobsPage = lazy(() => import("./pages/JobsPage").then((m) => ({ default: m.JobsPage })));
const ShowcasePage = lazy(() => import("./pages/ShowcasePage").then((m) => ({ default: m.ShowcasePage })));
const ProfilePage = lazy(() => import("./pages/ProfilePage").then((m) => ({ default: m.ProfilePage })));
const AddBusinessPage = lazy(() => import("./pages/AddBusinessPage").then((m) => ({ default: m.AddBusinessPage })));
const BlockingPage = lazy(() => import("./pages/BlockingPage").then((m) => ({ default: m.BlockingPage })));
const VaultPage = lazy(() => import("./pages/VaultPage").then((m) => ({ default: m.VaultPage })));
const SettingsPage = lazy(() => import("./pages/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const LoginPage = lazy(() => import("./pages/LoginPage").then((m) => ({ default: m.LoginPage })));
const DownloadsPage = lazy(() => import("./pages/DownloadsPage").then((m) => ({ default: m.DownloadsPage })));
const ContactPage = lazy(() => import("./pages/ContactPage").then((m) => ({ default: m.ContactPage })));

function renderRoute(route: string) {
  const path = route.split("?")[0] || "/";
  if (path === "/") return <HomePage />;
  if (path === "/omni") return <OmniResultsPage />;
  if (path === "/categories") return <CategoriesPage />;
  if (path === "/search") return <SearchPage />;
  if (path === "/sites") return <BusinessSitesPage />;
  if (path.startsWith("/b/")) return <BusinessWebsitePage key={path} slug={decodeURIComponent(path.slice(3))} />;
  if (path === "/feed" || path === "/sabha") return <BusinessFeedPage />;
  if (path === "/varta") return <VartaPage />;
  if (path === "/groups") return <BusinessGroupsPage />;
  if (path.startsWith("/groups/")) return <BusinessGroupsPage initialSlug={decodeURIComponent(path.slice(8))} />;
  if (path === "/jobs") return <JobsPage />;
  if (path === "/showcase") return <ShowcasePage />;
  if (path === "/investors") return <ShowcasePage initialTab="investors" />;
  if (path.startsWith("/u/")) return <ProfilePage handle={decodeURIComponent(path.slice(3))} />;
  if (path === "/add") return <AddBusinessPage />;
  if (path === "/blocking") return <BlockingPage />;
  if (path === "/vault") return <VaultPage />;
  if (path === "/settings") return <SettingsPage />;
  if (path === "/login") return <LoginPage />;
  if (path === "/downloads") return <DownloadsPage />;
  if (path === "/contact") return <ContactPage />;
  return <HomePage />;
}

function WorkspaceBody() {
  const { activeTab } = useAppState();

  return (
    <div className="relative flex h-full min-h-0 overflow-hidden bg-[var(--bg-canvas)]">
      <div aria-hidden="true" className="chanikya-left-backdrop">
        <img
          src="/brand/chanikya-emblem.svg"
          alt=""
          className="chanikya-left-backdrop-svg"
        />
      </div>
      <div className="flex-1 min-w-0 overflow-y-auto flex flex-col">
        <div className="flex-1">
          <Suspense fallback={<div className="p-8 text-center text-xs text-[var(--ink-muted)]">Loading…</div>}>
            {renderRoute(activeTab.route)}
          </Suspense>
        </div>
        <SiteFooter />
      </div>
      <XRaySidebar />
    </div>
  );
}

export function App() {
  return (
    <AppStateProvider>
      <TradeTrayProvider>
        <BrowserChrome>
          <WorkspaceBody />
        </BrowserChrome>
        <CommandPalette />
        <GlanceModal />
        <TradeTrayDrawer />
        <OfflineIndicator />
      </TradeTrayProvider>
    </AppStateProvider>
  );
}
