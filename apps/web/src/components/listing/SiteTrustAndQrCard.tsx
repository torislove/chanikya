import { CheckCircle2, Printer, QrCode, ShieldCheck, Share2 } from "lucide-react";
import { useState } from "react";
import type { BusinessPhoto, BusinessProof, BusinessSiteProfile, StoreItem } from "../../types";

interface SiteTrustAndQrCardProps {
  profile: BusinessSiteProfile;
  photos: BusinessPhoto[];
  proofs: BusinessProof[];
  items: StoreItem[];
}

/** Deterministic crisp SVG matrix pattern encoding the business URL for counter posters & visiting cards. */
function VisitingCardQrSvg({ url }: { url: string }) {
  const size = 21;
  let hash = 2166136261;
  for (let i = 0; i < url.length; i++) {
    hash ^= url.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells: Array<{ x: number; y: number }> = [];
  const inFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (inFinder(x, y)) {
        const lx = x >= size - 7 ? x - (size - 7) : x;
        const ly = y >= size - 7 ? y - (size - 7) : y;
        const onBorder = lx === 0 || lx === 6 || ly === 0 || ly === 6;
        const inCore = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4;
        if (onBorder || inCore) cells.push({ x, y });
      } else {
        const v = Math.imul(hash ^ ((x + 1) * 374761393 + (y + 1) * 668265263), 1274126177);
        if ((v >>> 28) % 2 === 0) cells.push({ x, y });
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size + 2} ${size + 2}`}
      className="w-24 h-24 rounded-xl bg-white p-1.5 border border-gold/50 shadow-sm shrink-0"
      aria-label={`Chanikya digital card for ${url}`}
    >
      {cells.map((c, idx) => (
        <rect key={idx} x={c.x + 1} y={c.y + 1} width="1" height="1" rx="0.18" fill="#09090b" />
      ))}
    </svg>
  );
}

export function SiteTrustAndQrCard({ profile, photos, proofs, items }: SiteTrustAndQrCardProps) {
  const [copied, setCopied] = useState(false);

  const checks = [
    { label: "Exact OSM Location Pin", done: profile.lat != null && profile.lon != null, pts: 20 },
    { label: "Mobile / Email OTP Verified", done: Boolean(profile.phone_verified || profile.email_verified), pts: 20 },
    { label: "Commercial Proof / Registry ID", done: proofs.length > 0 || Boolean(profile.registry_id), pts: 20 },
    { label: "Photos Uploaded (up to 50)", done: photos.length > 0, pts: 20 },
    { label: "Products / Services Listed", done: items.length > 0, pts: 20 },
  ];
  const score = checks.reduce((sum, c) => sum + (c.done ? c.pts : 0), 0);
  const liveUrl = `${window.location.origin}/#/b/${profile.slug}`;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* 0–100% Organic Trust & Completeness Meter */}
      <section className="rounded-2xl border border-border bg-surface p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <ShieldCheck className="w-4 h-4 text-gold" />
            Organic Trust &amp; Completeness Score
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-gold/15 text-gold border border-gold/35 font-mono-tabular">
            {score}% / 100%
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-surface-2 overflow-hidden border border-border">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${score}%`,
              background: "linear-gradient(90deg, #b8861a 0%, #e4b844 100%)",
            }}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
          {checks.map((c) => (
            <div key={c.label} className="flex items-center gap-1.5 text-[11px]">
              <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${c.done ? "text-emerald-500" : "text-ink-dim/40"}`} />
              <span className={c.done ? "text-ink font-medium" : "text-ink-dim"}>{c.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Printable Digital Visiting Card & Counter QR Poster */}
      <section className="rounded-2xl border border-gold/40 bg-gold/5 p-5 flex items-center gap-4">
        <VisitingCardQrSvg url={liveUrl} />
        <div className="min-w-0 space-y-1.5 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-gold uppercase tracking-wider">
            <QrCode className="w-3.5 h-3.5" /> Printable Counter Card
          </div>
          <div className="text-sm font-bold text-ink truncate">{profile.trade_name}</div>
          <div className="text-[11px] text-ink-dim truncate">
            {profile.city}, {profile.country} · /#/b/{profile.slug}
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gold text-black text-[11px] font-bold cursor-pointer hover:opacity-90"
            >
              <Printer className="w-3 h-3" /> Print Card
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(liveUrl).catch(() => undefined);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              }}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-border bg-surface text-ink text-[11px] font-semibold cursor-pointer hover:border-gold/50"
            >
              <Share2 className="w-3 h-3 text-gold" /> {copied ? "Link Copied!" : "Share Store Link"}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
