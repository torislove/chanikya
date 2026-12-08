import { useEffect, useState } from "react";
import { Download, Sparkles, X } from "lucide-react";
import { resolveApiUrl } from "../api/origin";

interface UpdateCheckResult {
  update_available: boolean;
  latest_version?: string;
  force_update?: boolean;
  release_notes?: string | null;
  download_url?: string | null;
}

const APP_VERSION = (import.meta.env?.VITE_APP_VERSION as string | undefined) || "2.5.0";

function detectClientPlatform(): string {
  if (typeof navigator === "undefined") return "pwa";
  const ua = navigator.userAgent.toLowerCase();
  if (/android/.test(ua)) return "android";
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/win/.test(ua)) return "windows";
  if (/linux/.test(ua)) return "linux";
  if (/mac/.test(ua)) return "macos";
  return "pwa";
}

export function AppUpdateBanner() {
  const [info, setInfo] = useState<UpdateCheckResult | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const plat = detectClientPlatform();
    fetch(
      resolveApiUrl(
        `/api/v1/updates/mobile/${encodeURIComponent(plat)}?current_version=${encodeURIComponent(APP_VERSION)}`,
      ),
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d: UpdateCheckResult | null) => {
        if (d?.update_available) setInfo(d);
      })
      .catch(() => undefined);
  }, []);

  if (!info?.update_available || (dismissed && !info.force_update)) return null;

  return (
    <div className="border-b border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2 text-xs">
      <div className="mx-auto flex max-w-[92rem] flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[var(--gold-ink)] font-medium">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>Chanikya v{info.latest_version}</strong> is available
            {info.force_update ? " (Recommended Upgrade)" : ""}
            {info.release_notes ? ` — ${info.release_notes}` : "."}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {info.download_url && (
            <a
              href={info.download_url.startsWith("/") ? resolveApiUrl(info.download_url) : info.download_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-3 py-1 font-bold text-[var(--accent-ink)]"
            >
              <Download className="h-3 w-3" /> Update Now
            </a>
          )}
          {!info.force_update && (
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Dismiss update banner"
              className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
