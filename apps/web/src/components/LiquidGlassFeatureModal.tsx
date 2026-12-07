import { useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  Briefcase,
  Check,
  Copy,
  ExternalLink,
  Megaphone,
  Phone,
  Rocket,
  ShieldCheck,
  Store,
  Users,
  Video,
  X,
} from "lucide-react";
import { CHANIKYA_LANGUAGES, applyLanguageDirection, type LangCode } from "../i18n";
import type { ShowcaseSummary } from "../types";

export type GlassSheetId =
  | "buyers_contacts"
  | "buyers_stores"
  | "buyers_trust"
  | "buyers_jobs"
  | "pro_website"
  | "pro_sabha"
  | "pro_pods_groups"
  | "pro_embed"
  | "tool_grader"
  | "tool_launchpad"
  | "tool_capabilities";

const CONTAINER_STYLES = [
  "Retail Grid",
  "Catalogue Drawer",
  "Wholesale Table",
  "Minimalist Showcase",
  "Export Manifest",
  "Editorial Card",
];

const FONT_STUDIOS = [
  { id: "signature", name: "Plus Jakarta Signature" },
  { id: "industrial", name: "Space Grotesk Industrial" },
  { id: "luxury", name: "Playfair Display Luxury" },
  { id: "enterprise", name: "IBM Plex Enterprise" },
  { id: "retail", name: "Poppins Retail" },
];

interface Props {
  sheetId: GlassSheetId | null;
  onClose: () => void;
  navigate: (route: string) => void;
  openXrayFor: (host: string) => void;
  launches: ShowcaseSummary[];
  onUpvote: (handle: string) => Promise<void>;
  onStartVideo: (partnerName: string, roomSlug: string) => void;
  activeLanguage: string;
  onChangeLanguage: (code: string) => void;
}

export function LiquidGlassFeatureModal({
  sheetId,
  onClose,
  navigate,
  openXrayFor,
  launches,
  onUpvote,
  onStartVideo,
  activeLanguage,
  onChangeLanguage,
}: Props) {
  const [graderInput, setGraderInput] = useState("");
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [previewStyle, setPreviewStyle] = useState(CONTAINER_STYLES[0]);
  const [previewFont, setPreviewFont] = useState(FONT_STUDIOS[0].id);

  if (!sheetId) return null;

  const embedCode = '<script src="https://chanikya.in/embed/your-business-slug.js" defer></script>';

  const handleCopyEmbed = () => {
    void navigator.clipboard?.writeText(embedCode);
    setCopiedEmbed(true);
    setTimeout(() => setCopiedEmbed(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="liquid-glass-sheet w-full max-w-2xl rounded-3xl p-6 text-left shadow-2xl space-y-5 max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-3">
            <span className="search-crest-badge">
              <img src="/brand/chanikya-emblem.svg" alt="Chanikya" className="h-7 w-7 object-contain" />
            </span>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--gold-ink)]">
                Chanikya Liquid Glass Workspace
              </div>
              <h2 className="font-heading text-lg font-bold text-[var(--ink-primary)]">
                {sheetId === "buyers_contacts" && "Location Map, Direct Call / WhatsApp & CSV / vCard Exports"}
                {sheetId === "buyers_stores" && "Zero-Commission Storefronts & B2B Quotes"}
                {sheetId === "buyers_trust" && "Website X-Ray & Official Registry Verification"}
                {sheetId === "buyers_jobs" && "Fee-Free Business Jobs & Open Sprint Bounties"}
                {sheetId === "pro_website" && "Launch Your Free Website & 6-Style Catalog in 60s"}
                {sheetId === "pro_sabha" && "Chanikya Sabha — Verified Business Social & Video"}
                {sheetId === "pro_pods_groups" && "Sabha Peer Micro-Pods (5–15) & Trade Guilds"}
                {sheetId === "pro_embed" && "1-Line External Website Trust & Catalog Embed"}
                {sheetId === "tool_grader" && "Instant Business Trust & Store Grader"}
                {sheetId === "tool_launchpad" && "Chanikya Launchpad — Indie Apps, Startups & Live Demos"}
                {sheetId === "tool_capabilities" && "10 Languages · 6 Container Styles · 5 Font Studios"}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close expanded panel"
            className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2 text-[var(--ink-muted)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Dynamic Big Interactive Content */}
        {sheetId === "tool_grader" && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ink-secondary)]">
              Enter any domain (<code className="text-[var(--gold-ink)]">example.com</code>) to run live SSL, GSTIN, GLEIF, Companies House &amp; local supplier checks in X-Ray, or type your shop name to launch a free store in 60 seconds.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                value={graderInput}
                onChange={(e) => setGraderInput(e.target.value)}
                placeholder="Enter domain (e.g. myshop.com) or business name"
                className="flex-1 min-w-[210px] rounded-full border border-[var(--border-gold)] bg-[var(--bg-input)] px-4 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={() => {
                  const val = graderInput.trim();
                  onClose();
                  if (val.includes(".") && !val.includes(" ")) {
                    openXrayFor(val);
                  } else {
                    navigate(`/add${val ? `?name=${encodeURIComponent(val)}` : ""}`);
                  }
                }}
                className="rounded-full bg-[var(--accent)] px-5 py-2.5 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                {graderInput.includes(".") && !graderInput.includes(" ") ? "Inspect in X-Ray →" : "Launch Free Store →"}
              </button>
            </div>
          </div>
        )}

        {sheetId === "tool_launchpad" && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--ink-secondary)]">
              Equal-floor organic discovery. Upvote makers, open their live apps, or hop on a free HD Video Pitch Call.
            </p>
            <div className="space-y-2.5">
              {launches.map((item) => (
                <div
                  key={item.handle}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[var(--ink-primary)]">{item.display_name}</span>
                      {item.help_signal && item.help_signal !== "none" && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--gold-ink)]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[var(--ok)] animate-gold-pulse" />
                          {item.help_signal === "need_backup" ? "Need Backup" : item.help_signal === "can_help" ? "Can Help" : "Open Sprint"}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{item.headline}</p>
                    {item.help_topic && (
                      <p className="mt-1 text-[11px] font-medium text-[var(--gold-ink)]">Signal: {item.help_topic}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onUpvote(item.handle)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-1.5 font-mono-tabular text-xs font-bold text-[var(--gold-ink)] cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" /> {item.upvotes ?? 0}
                    </button>
                    {item.live_url && (
                      <a
                        href={item.live_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-2.5 py-1.5 text-xs font-semibold hover:border-[var(--border-gold)]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> App
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onStartVideo(item.display_name, `pitch-${item.handle}`);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-gold)] px-2.5 py-1.5 text-xs font-semibold text-[var(--gold-ink)] cursor-pointer"
                    >
                      <Video className="h-3.5 w-3.5" /> Pitch Call
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate(`/u/${item.handle}`);
                      }}
                      className="rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
                    >
                      Open →
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/showcase");
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                <Rocket className="h-3.5 w-3.5" /> Explore Full Launchpad →
              </button>
            </div>
          </div>
        )}

        {sheetId === "tool_capabilities" && (
          <div className="space-y-4">
            <div>
              <div className="text-xs font-bold text-[var(--ink-primary)] mb-2">6 Storefront Container Styles</div>
              <div className="flex flex-wrap gap-1.5">
                {CONTAINER_STYLES.map((style) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setPreviewStyle(style)}
                    className={`rounded-full px-3 py-1 text-xs font-medium cursor-pointer border transition ${
                      previewStyle === style
                        ? "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)] font-bold"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    {style}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs font-bold text-[var(--ink-primary)] mb-2">5 Brand Font Studios (Live Preview: {previewFont})</div>
              <div className="flex flex-wrap gap-1.5">
                {FONT_STUDIOS.map((font) => (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => setPreviewFont(font.id)}
                    className={`font-studio-${font.id} rounded-full px-3 py-1 text-xs cursor-pointer border transition ${
                      previewFont === font.id
                        ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)] font-bold"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    {font.name}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-xs font-bold text-[var(--ink-primary)] mb-2">10 Instant Languages (Zero Refresh Switcher)</div>
              <div className="flex flex-wrap gap-1.5">
                {CHANIKYA_LANGUAGES.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      applyLanguageDirection(lang.code as LangCode);
                      onChangeLanguage(lang.code);
                    }}
                    className={`rounded-full px-3 py-1 text-xs cursor-pointer border transition ${
                      activeLanguage === lang.code
                        ? "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)] font-bold"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    {lang.native}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/sites");
                }}
                className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                Open Live Storefronts with Compare &amp; RFQ Cart →
              </button>
            </div>
          </div>
        )}

        {sheetId === "pro_embed" && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ink-secondary)]">
              Add one line to any Shopify, WordPress, Next.js, or static business site to display your Verified Chanikya Badge, live product catalog drawer, and Sabha updates.
            </p>
            <pre className="overflow-x-auto rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] p-3.5 font-mono-tabular text-xs text-[var(--gold-ink)]">
              {embedCode}
            </pre>
            <div className="flex flex-wrap justify-between gap-2">
              <button
                type="button"
                onClick={handleCopyEmbed}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] px-4 py-2 text-xs font-bold cursor-pointer"
              >
                {copiedEmbed ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedEmbed ? "Copied!" : "Copy 1-Line Snippet"}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/sites");
                }}
                className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                Get My Storefront Snippet →
              </button>
            </div>
          </div>
        )}

        {(sheetId === "buyers_contacts" ||
          sheetId === "buyers_stores" ||
          sheetId === "buyers_trust" ||
          sheetId === "buyers_jobs" ||
          sheetId === "pro_website" ||
          sheetId === "pro_sabha" ||
          sheetId === "pro_pods_groups") && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/85 p-4 text-sm text-[var(--ink-secondary)] space-y-2">
              {sheetId === "buyers_contacts" && (
                <>
                  <p className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]"><Phone className="h-4 w-4 text-[var(--ok)]" /> Direct Phone, WhatsApp &amp; Map Coordinates</p>
                  <p>Ranked fairly by capability match, reachability &lt;= 90 days, verification tier, and hourly rotation — export verified shortlists to CSV or vCard in one click.</p>
                </>
              )}
              {sheetId === "buyers_stores" && (
                <>
                  <p className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]"><Store className="h-4 w-4 text-[var(--brand-gold)]" /> Side-by-Side Specs &amp; Multi-Item RFQ Quote PDF</p>
                  <p>Compare supplier SKUs across 6 interactive container views and generate branded Proforma Estimate PDFs directly with zero platform commission.</p>
                </>
              )}
              {sheetId === "buyers_trust" && (
                <>
                  <p className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]"><ShieldCheck className="h-4 w-4 text-[var(--brand-gold)]" /> Live Domain X-Ray + Affiliated Teams &amp; Local Suppliers</p>
                  <p>Inspect SSL, GSTIN, GLEIF, and Companies House proofs — and automatically discover verified freelancers and nearby complementary SMBs connected to any site.</p>
                </>
              )}
              {sheetId === "buyers_jobs" && (
                <>
                  <p className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]"><Briefcase className="h-4 w-4 text-[var(--brand-gold)]" /> Fee-Free Jobs &amp; Open Enterprise Bounties</p>
                  <p>Apply directly via WhatsApp, email, or in-app sprints, or browse scoped startup &amp; MNC Bounties matched directly to verified maker skills.</p>
                </>
              )}
              {sheetId === "pro_website" && (
                <>
                  <p className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]"><Rocket className="h-4 w-4 text-[var(--brand-gold)]" /> 60-Second Guided Store &amp; Pro Showcase Builder</p>
                  <p>Pick your goal (Shop, Factory/Exporter, Clinic/Pro, Indie Studio), auto-fill from your existing URL or OSM pin, and get an equal-floor verified listing + Pod match immediately.</p>
                </>
              )}
              {sheetId === "pro_sabha" && (
                <>
                  <p className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]"><Megaphone className="h-4 w-4 text-[var(--brand-gold)]" /> Verified Social Feed, Reels &amp; HD Video Calls</p>
                  <p>Publish product drops, wholesale circulars, and video pitches to circles and followers with zero ad-auction suppression.</p>
                </>
              )}
              {sheetId === "pro_pods_groups" && (
                <>
                  <p className="flex items-center gap-2 font-semibold text-[var(--ink-primary)]"><Users className="h-4 w-4 text-[var(--brand-gold)]" /> No Professional Is Alone — 5–15 Peer Micro-Pods</p>
                  <p>Auto-matched small accountability pods by craft &amp; timezone plus one-tap Need Backup / Can Help live status signals and city trade guilds.</p>
                </>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetMap: Record<string, string> = {
                    buyers_contacts: "/search",
                    buyers_stores: "/sites",
                    buyers_jobs: "/jobs",
                    pro_website: "/add",
                    pro_sabha: "/feed",
                    pro_pods_groups: "/groups",
                  };
                  onClose();
                  if (sheetId === "buyers_trust") {
                    openXrayFor("chanikya.in");
                  } else {
                    navigate(targetMap[sheetId] || "/");
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                Open Workspace <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
