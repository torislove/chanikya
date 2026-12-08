import { useEffect, useState } from "react";
import {
  Activity,
  BriefcaseBusiness,
  CheckCircle2,
  Download,
  ExternalLink,
  Layers,
  LogOut,
  Mail,
  Menu,
  Moon,
  Newspaper,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import {
  adminFetch,
  adminLogout,
  loadSavedServerUrl,
  probeServerHealth,
  saveServerUrl,
  validateRemoteServerUrl,
} from "./api/adminClient";
import { AdminAccountsPanel } from "./components/AdminAccountsPanel";
import { AdminDirectorySitesPanel } from "./components/AdminDirectorySitesPanel";
import { AdminDownloadsPanel } from "./components/AdminDownloadsPanel";
import { AdminInquiriesPanel } from "./components/AdminInquiriesPanel";
import { AdminInvestorsPitchesPanel } from "./components/AdminInvestorsPitchesPanel";
import { AdminLoginScreen } from "./components/AdminLoginScreen";
import { AdminModerationPanel } from "./components/AdminModerationPanel";
import { AdminSocialStudioPanel } from "./components/AdminSocialStudioPanel";
import { BulkCleanerPanel } from "./components/BulkCleanerPanel";
import { OverviewOpsPanel } from "./components/OverviewOpsPanel";
import { VerificationLegalPanel } from "./components/VerificationLegalPanel";

type AdminSection =
  | "legal"
  | "ops"
  | "sites"
  | "investors"
  | "social"
  | "accounts"
  | "moderation"
  | "downloads"
  | "inquiries"
  | "hygiene";

const NAV_ITEMS: Array<{ id: AdminSection; label: string; icon: typeof ShieldCheck }> = [
  { id: "legal", label: "Verifications & <2h SLA", icon: ShieldCheck },
  { id: "ops", label: "Command KPIs & Ops", icon: Activity },
  { id: "sites", label: "Websites & Directory", icon: Store },
  { id: "investors", label: "Investors & ₹200 Pitches", icon: BriefcaseBusiness },
  { id: "social", label: "Social → Vārtā & Sabha", icon: Newspaper },
  { id: "accounts", label: "Users & Accounts", icon: Users },
  { id: "moderation", label: "Vārtā, Groups & Jobs", icon: Newspaper },
  { id: "downloads", label: "Downloads & Builds", icon: Download },
  { id: "inquiries", label: "Support Inbox", icon: Mail },
  { id: "hygiene", label: "Hygiene & Sabha Posts", icon: Sparkles },
];

export function App() {
  const [section, setSection] = useState<AdminSection>("legal");
  const [adminTheme, setAdminTheme] = useState<"dark" | "light">(() => {
    try {
      return localStorage.getItem("chanikya.admin.theme") === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });
  const [serverUrl, setServerUrl] = useState(() => loadSavedServerUrl());
  const [health, setHealth] = useState<{ ok: boolean; detail: string }>({ ok: false, detail: "Checking…" });
  const [probing, setProbing] = useState(false);
  const [authenticatedEmail, setAuthenticatedEmail] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [badges, setBadges] = useState<{ pendingMemberships: number; openInquiries: number }>({
    pendingMemberships: 0,
    openInquiries: 0,
  });

  const checkServer = async (target: string) => {
    setProbing(true);
    const res = await probeServerHealth(target);
    setHealth(res);
    setProbing(false);
    try {
      const me = await adminFetch<{ admin: { email: string } }>(target, "/api/v1/admin/me");
      setAuthenticatedEmail(me.admin.email);
      const ov = await adminFetch<{ platform?: { pendingMemberships: number; openInquiries: number } }>(
        target,
        "/api/v1/admin/overview",
      ).catch(() => null);
      if (ov?.platform) {
        setBadges({
          pendingMemberships: ov.platform.pendingMemberships || 0,
          openInquiries: ov.platform.openInquiries || 0,
        });
      }
    } catch {
      setAuthenticatedEmail(null);
    } finally {
      setAuthChecked(true);
    }
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-admin-theme", adminTheme);
    try {
      localStorage.setItem("chanikya.admin.theme", adminTheme);
    } catch {
      // ignore storage failure
    }
  }, [adminTheme]);

  useEffect(() => {
    void checkServer(serverUrl);
  }, [serverUrl]);

  const handleServerChange = (raw: string) => {
    const chk = validateRemoteServerUrl(raw);
    if (chk.ok) {
      saveServerUrl(chk.normalized);
      setServerUrl(chk.normalized);
    }
  };

  if (authChecked && !authenticatedEmail) {
    return (
      <AdminLoginScreen
        serverUrl={serverUrl}
        onChangeServerUrl={handleServerChange}
        health={health}
        probing={probing}
        onAuthenticated={(email) => {
          setAuthenticatedEmail(email);
          void checkServer(serverUrl);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 sm:px-6 py-3">
        <div className="mx-auto flex max-w-[92rem] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              aria-label="Toggle Admin Navigation"
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-700 cursor-pointer"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-amber-400 shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                Chanikya Executive Admin Workbench
              </h1>
              <p className="text-[11px] text-slate-500">
                34 Umbrellas · 434 Categories · Legal Verifier · Downloads · Support Inbox · Zero Local AI
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${
                health.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
              }`}
            >
              {probing ? <Loader2Icon /> : health.ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {health.detail}
            </span>
            {authenticatedEmail && (
              <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 font-semibold text-amber-800">
                Verified: {authenticatedEmail} · Zero Local AI
              </span>
            )}
            <button
              type="button"
              onClick={() => setAdminTheme((t) => (t === "dark" ? "light" : "dark"))}
              title="Switch Dark / Light Theme"
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 font-semibold text-slate-700 hover:border-amber-400 cursor-pointer"
            >
              {adminTheme === "dark" ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
              {adminTheme === "dark" ? "Light" : "Dark"}
            </button>
            <a
              href="/"
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 font-semibold text-slate-700 hover:border-amber-400"
            >
              Main Site <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={async () => {
                await adminLogout(serverUrl).catch(() => undefined);
                setAuthenticatedEmail(null);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 font-semibold text-slate-700 hover:border-red-400 hover:text-red-700 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[92rem] flex-1 grid lg:grid-cols-[248px_1fr] gap-6 px-4 sm:px-6 py-6">
        <aside className={`${mobileNavOpen ? "block" : "hidden"} lg:block space-y-1.5`}>
          <div className="rounded-2xl border border-slate-200 bg-white p-2.5 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const badge =
                item.id === "legal" && badges.pendingMemberships > 0
                  ? badges.pendingMemberships
                  : item.id === "inquiries" && badges.openInquiries > 0
                    ? badges.openInquiries
                    : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition cursor-pointer ${
                    section === item.id
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon className={`h-4 w-4 ${section === item.id ? "text-amber-400" : "text-slate-500"}`} />
                    {item.label}
                  </span>
                  {badge !== null && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-slate-950">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-[11px] text-slate-500 space-y-1">
            <div className="inline-flex items-center gap-1.5 font-bold text-slate-700">
              <Layers className="h-3.5 w-3.5 text-amber-600" /> Synced Taxonomy
            </div>
            <div>34 Umbrellas · 434 Categories · India Labour Licence + 11 Countries Active</div>
          </div>
        </aside>

        <main className="min-w-0">
          {section === "legal" && <VerificationLegalPanel serverUrl={serverUrl} />}
          {section === "ops" && <OverviewOpsPanel serverUrl={serverUrl} />}
          {section === "sites" && <AdminDirectorySitesPanel serverUrl={serverUrl} />}
          {section === "investors" && <AdminInvestorsPitchesPanel serverUrl={serverUrl} />}
          {section === "social" && <AdminSocialStudioPanel serverUrl={serverUrl} />}
          {section === "accounts" && <AdminAccountsPanel serverUrl={serverUrl} />}
          {section === "moderation" && <AdminModerationPanel serverUrl={serverUrl} />}
          {section === "downloads" && <AdminDownloadsPanel serverUrl={serverUrl} />}
          {section === "inquiries" && <AdminInquiriesPanel serverUrl={serverUrl} />}
          {section === "hygiene" && <BulkCleanerPanel serverUrl={serverUrl} />}
        </main>
      </div>
    </div>
  );
}

function Loader2Icon() {
  return <Activity className="h-3.5 w-3.5 animate-pulse" />;
}
