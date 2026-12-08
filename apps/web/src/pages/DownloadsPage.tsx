import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  Laptop,
  Newspaper,
  Smartphone,
  Sparkles,
  Table2,
} from "lucide-react";
import { api } from "../api/client";
import { resolveApiUrl } from "../api/origin";
import { useAppState } from "../context/AppStateContext";
import type { DownloadAsset } from "../types";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const PLATFORM_META: Record<string, { label: string; icon: typeof Laptop }> = {
  pwa: { label: "Desktop & Mobile App (PWA)", icon: Smartphone },
  windows: { label: "Windows Desktop", icon: Laptop },
  macos: { label: "macOS Desktop", icon: Laptop },
  linux: { label: "Linux Desktop", icon: Laptop },
  android: { label: "Android Package", icon: Smartphone },
  pdf_guide: { label: "Compliance & Guides", icon: FileText },
  press_kit: { label: "Press & Brand Kit", icon: Newspaper },
  dataset: { label: "CSV / vCard Exports", icon: Table2 },
};

export function DownloadsPage() {
  const { navigate, country } = useAppState();
  const [assets, setAssets] = useState<DownloadAsset[]>([]);
  const [platformFilter, setPlatformFilter] = useState("ALL");
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installedMsg, setInstalledMsg] = useState<string | null>(null);
  const [copiedSha, setCopiedSha] = useState<string | null>(null);
  const [exportQuery, setExportQuery] = useState("verified");

  const loadDownloads = () => {
    api.listDownloads().then((res) => setAssets(res.downloads || [])).catch(() => undefined);
  };

  useEffect(() => {
    loadDownloads();
    const handler = (ev: Event) => {
      ev.preventDefault();
      setInstallPrompt(ev as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const visible = useMemo(() => {
    if (platformFilter === "ALL") return assets;
    return assets.filter((a) => a.platform === platformFilter);
  }, [assets, platformFilter]);

  const handleInstallPwa = async () => {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstalledMsg(choice.outcome === "accepted" ? "Chanikya App installed cleanly!" : "Install dismissed — use browser Install App menu anytime.");
      setInstallPrompt(null);
    } else {
      setInstalledMsg("In Chrome / Edge: click the Install icon in the address bar. On iPhone/Safari: tap Share -> Add to Home Screen.");
    }
  };

  const triggerDownload = async (asset: DownloadAsset) => {
    const res = await api.trackDownload(asset.slug).catch(() => null);
    if (res?.asset) {
      setAssets((prev) => prev.map((a) => (a.slug === asset.slug ? res.asset : a)));
    }
    if (asset.external_url?.startsWith("/#/")) {
      navigate(asset.external_url.slice(2));
      return;
    }
    const target = asset.file_url || asset.external_url;
    if (target) {
      window.open(resolveApiUrl(`/api/v1/downloads/${encodeURIComponent(asset.slug)}/file`), "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <header className="glass-liquid rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="max-w-2xl space-y-2.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--gold-ink)]">
            <Download className="h-3.5 w-3.5" /> Official Chanikya Downloads &amp; App Releases
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
            Install Chanikya App, Compliance Kits &amp; Trade Exports
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-muted)]">
            Install Chanikya cleanly on desktop or Android for 1-tap trade search, download Indian Labour Licence / CLRA / Shop Act onboarding guides, or export verified CSV / vCard supplier directories.
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-2">
          <button
            type="button"
            onClick={handleInstallPwa}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-bold text-[var(--accent-ink)] shadow-lg hover:opacity-90 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            {installPrompt ? "Install Chanikya App Now" : "How to Install Desktop / Mobile App"}
          </button>
          <span className="text-[11px] text-[var(--ink-muted)]">
            Zero telemetry bloat · Syncs live from Admin Release Manager
          </span>
        </div>
      </header>

      {installedMsg && (
        <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-3 text-xs font-medium text-[var(--gold-ink)]">
          {installedMsg}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {["ALL", "pwa", "windows", "android", "pdf_guide", "press_kit", "dataset"].map((plat) => (
          <button
            key={plat}
            type="button"
            onClick={() => setPlatformFilter(plat)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
              platformFilter === plat
                ? "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
            }`}
          >
            {plat === "ALL" ? "All Releases" : PLATFORM_META[plat]?.label || plat}
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((asset) => {
          const meta = PLATFORM_META[asset.platform] || PLATFORM_META.pwa;
          const Icon = meta.icon;
          return (
            <article
              key={asset.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 hover:border-[var(--border-gold)] transition"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--brand-gold)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="text-right text-[11px]">
                    <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 font-mono-tabular font-semibold">
                      v{asset.version}
                    </span>
                  </div>
                </div>
                <div>
                  <h2 className="font-heading text-sm font-bold text-[var(--ink-primary)]">{asset.title}</h2>
                  <p className="text-[11px] font-medium text-[var(--brand-gold)]">{meta.label} · {asset.file_size_label}</p>
                </div>
                <p className="text-xs text-[var(--ink-muted)] leading-relaxed">{asset.summary}</p>
                {asset.sha256_checksum && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(asset.sha256_checksum || "");
                      setCopiedSha(asset.slug);
                      setTimeout(() => setCopiedSha(null), 1600);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1 text-[10px] font-mono text-[var(--ink-muted)] cursor-pointer"
                  >
                    {copiedSha === asset.slug ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                    SHA256: {asset.sha256_checksum.slice(0, 16)}…
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <span className="text-[11px] text-[var(--ink-muted)]">
                  {asset.download_count.toLocaleString()} downloads
                </span>
                <button
                  type="button"
                  onClick={() => triggerDownload(asset)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-[var(--accent-ink)] hover:opacity-90 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Live CSV / vCard Directory Exporter */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-heading text-sm font-bold text-[var(--ink-primary)]">
            Quick Export: Verified Business Contacts (CSV / vCard)
          </h3>
          <p className="text-xs text-[var(--ink-muted)]">
            Download clean trade spreadsheets or phone contact cards filtered by trade or city.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={exportQuery}
            onChange={(e) => setExportQuery(e.target.value)}
            placeholder="Trade / City (e.g. contractors, guntur)"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
          />
          <a
            href={resolveApiUrl(`/export/csv?q=${encodeURIComponent(exportQuery || "business")}&country=${country === "ALL" ? "" : country}&limit=50`)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2 text-xs font-semibold text-[var(--gold-ink)]"
          >
            <Table2 className="h-3.5 w-3.5" /> Export CSV
          </a>
          <a
            href={resolveApiUrl(`/export/vcf?q=${encodeURIComponent(exportQuery || "business")}&country=${country === "ALL" ? "" : country}&limit=50`)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Export .VCF
          </a>
        </div>
      </section>
    </div>
  );
}
