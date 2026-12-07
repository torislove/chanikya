const VERIFICATION_META: Record<string, { label: string; cls: string }> = {
  indexed: { label: "Indexed", cls: "border-[var(--border-subtle)] text-[var(--ink-secondary)] bg-[var(--bg-elevated)]" },
  self_listed: { label: "Self-listed", cls: "border-[var(--border-gold)] text-[var(--warn)] bg-[var(--warn-soft)]" },
  contact_verified: { label: "Contact verified", cls: "border-[color:rgba(52,199,145,0.35)] text-[var(--ok)] bg-[var(--ok-soft)]" },
  document_checked: { label: "Document checked", cls: "border-[color:rgba(52,199,145,0.45)] text-[var(--ok)] bg-[var(--ok-soft)]" },
  registry_matched: { label: "Registry matched", cls: "border-[color:rgba(229,188,84,0.5)] text-[var(--accent)] bg-[var(--accent-soft)]" },
};

export function VerificationBadge({ level }: { level: string }) {
  const meta = VERIFICATION_META[level] || { label: level.replaceAll("_", " "), cls: "border-[var(--border-subtle)] text-[var(--ink-muted)]" };
  return (
    <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold tracking-wider uppercase ${meta.cls}`}>
      {meta.label}
    </span>
  );
}

export function TrustBadge({ trust }: { trust?: string | null }) {
  if (!trust) return null;
  const cls =
    trust === "direct_verified"
      ? "text-[var(--ok)] border-[color:rgba(52,199,145,0.35)] bg-[var(--ok-soft)]"
      : trust === "proxy"
        ? "text-[var(--warn)] border-[var(--border-gold)] bg-[var(--warn-soft)]"
        : "text-[var(--ink-muted)] border-[var(--border-subtle)]";
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide border ${cls}`}>
      {trust.replaceAll("_", " ")}
    </span>
  );
}

export function formatCountry(code?: string | null): string {
  if (!code) return "";
  return code === "GB" ? "UK" : code;
}

export function formatFreshness(days?: number | null): { text: string; stale: boolean } {
  if (days === null || days === undefined) return { text: "Freshness unknown", stale: true };
  if (days < 1) return { text: "Updated today", stale: false };
  if (days < 2) return { text: "Updated yesterday", stale: false };
  const rounded = Math.round(days);
  return { text: `Updated ${rounded}d ago`, stale: rounded > 90 };
}

export function formatDistance(metres?: number | null): string {
  if (metres === null || metres === undefined) return "";
  return metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`;
}

export function contactHref(type?: string | null, value?: string | null): string | null {
  if (!value) return null;
  if (type === "phone") return `tel:${value}`;
  if (type === "whatsapp") return `https://wa.me/${value.replace(/[^0-9]/g, "")}`;
  if (type === "email") return `mailto:${value}`;
  if (type === "website") return value.startsWith("http") ? value : `https://${value}`;
  return null;
}

export const LADDER_STEPS: Array<[string, string]> = [
  ["indexed", "Indexed"],
  ["self_listed", "Self-listed"],
  ["contact_verified", "Contact verified"],
  ["document_checked", "Document checked"],
  ["registry_matched", "Registry matched"],
];

export function VerificationLadder({ level }: { level: string }) {
  const activeIdx = LADDER_STEPS.findIndex(([k]) => k === level);
  return (
    <div className="flex flex-wrap gap-1.5">
      {LADDER_STEPS.map(([key, label], idx) => {
        const done = idx <= activeIdx;
        return (
          <span
            key={key}
            className={`rounded-md px-2 py-1 text-[10px] font-semibold uppercase tracking-wider border ${
              done
                ? "bg-[var(--accent)] text-[var(--accent-ink)] border-transparent"
                : "border-[var(--border-subtle)] text-[var(--ink-muted)] bg-transparent"
            }`}
          >
            {label}
          </span>
        );
      })}
    </div>
  );
}
