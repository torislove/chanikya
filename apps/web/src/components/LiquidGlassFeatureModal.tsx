import { useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  Bookmark,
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
  | "dock_discover"
  | "dock_stores"
  | "dock_sabha"
  | "dock_launchpad"
  | "dock_trust";

const QUICK_LOCAL_SEARCHES = [
  "Dentists in Guntur",
  "Dentists in Bengaluru",
  "CNC Machining Pune",
  "Guntur Spices & Exports",
  "Chartered Accountants",
];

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
  onSaveBookmark: (title: string, route: string) => void;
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
  onSaveBookmark,
  onStartVideo,
  activeLanguage,
  onChangeLanguage,
}: Props) {
  const [graderInput, setGraderInput] = useState("");
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [previewStyle, setPreviewStyle] = useState(CONTAINER_STYLES[0]);
  const [previewFont, setPreviewFont] = useState(FONT_STUDIOS[0].id);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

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
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-3">
            <span className="search-crest-badge">
              <img src="/brand/chanikya-emblem.svg" alt="Chanikya" className="h-8 w-8 object-contain" />
            </span>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--gold-ink)]">
                Chanikya Liquid Glass Workspace
              </div>
              <h2 className="font-heading text-lg font-bold text-[var(--ink-primary)]">
                {sheetId === "dock_discover" && "Discover Verified Businesses & Save Inside Browser"}
                {sheetId === "dock_stores" && "Free Websites, 6 Store Containers & 10 Languages"}
                {sheetId === "dock_sabha" && "Chanikya Sabha, Peer Micro-Pods (5–15) & Guilds"}
                {sheetId === "dock_launchpad" && "Indie Launchpad & Open Fee-Free Bounties"}
                {sheetId === "dock_trust" && "Instant Trust Grader (X-Ray) & 1-Line Embed"}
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

        {/* 1. Discover & Save in Browser */}
        {sheetId === "dock_discover" && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--ink-secondary)]">
              Equal-floor fair ranking across local units, specialists, and global enterprises. Bookmark businesses directly inside Chanikya Folders with private sticky notes — private &amp; ad-free.
            </p>
            <div>
              <div className="text-xs font-bold text-[var(--ink-primary)] mb-2">Popular Verified Searches</div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_LOCAL_SEARCHES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/omni?q=${encodeURIComponent(term)}&scope=all`);
                    }}
                    className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium hover:border-[var(--border-gold)] cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/vault");
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2 text-xs font-bold text-[var(--gold-ink)] cursor-pointer"
              >
                <Bookmark className="h-3.5 w-3.5" /> Open Saved Folders →
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/categories");
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-bold text-[var(--ink-primary)] hover:border-[var(--border-gold)] cursor-pointer"
              >
                All Categories →
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/search");
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                <Phone className="h-3.5 w-3.5" /> Open Map &amp; Directory →
              </button>
            </div>
          </div>
        )}

        {/* 2. Free Websites, 6 Containers, 10 Languages & 5 Fonts */}
        {sheetId === "dock_stores" && (
          <div className="space-y-4">
            <div>
              <div className="text-xs font-bold text-[var(--ink-primary)] mb-2">6 Multi-Container Store Styles</div>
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
              <div className="text-xs font-bold text-[var(--ink-primary)] mb-2">5 Brand Font Studios</div>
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
              <div className="text-xs font-bold text-[var(--ink-primary)] mb-2">10 Instant Languages</div>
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
            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/sites");
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] px-4 py-2 text-xs font-bold text-[var(--gold-ink)] cursor-pointer"
              >
                <Store className="h-3.5 w-3.5" /> Browse Live Stores &amp; RFQ PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/add");
                }}
                className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                Launch Free Website in 60s →
              </button>
            </div>
          </div>
        )}

        {/* 3. Sabha & Peer Micro-Pods (5-15) */}
        {sheetId === "dock_sabha" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 p-4 space-y-2.5 text-sm text-[var(--ink-secondary)]">
              <p className="flex items-center gap-2 font-bold text-[var(--ink-primary)]">
                <Megaphone className="h-4 w-4 text-[var(--brand-gold)]" /> Chanikya Sabha (Verified Business Social)
              </p>
              <p className="text-xs">Post catalog drops, factory updates, reels &amp; wholesale offers directly to followers and Circles with zero ad-auction suppression.</p>
              <hr className="border-[var(--border-subtle)]" />
              <p className="flex items-center gap-2 font-bold text-[var(--ink-primary)]">
                <Users className="h-4 w-4 text-[var(--brand-gold)]" /> No Professional Is Alone · Peer Micro-Pods (5–15)
              </p>
              <p className="text-xs">Auto-matched small pods with 1-tap Need Backup, Can Help &amp; Open Sprint live status switches plus built-in HD Video Huddles.</p>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/groups");
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2 text-xs font-bold text-[var(--gold-ink)] cursor-pointer"
              >
                <Users className="h-3.5 w-3.5" /> Open Peer Pods &amp; Guilds →
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/feed");
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                Open Chanikya Sabha <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* 4. Indie Launchpad & Open Bounties */}
        {sheetId === "dock_launchpad" && (
          <div className="space-y-3">
            {savedNotice && (
              <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--gold-ink)]">
                {savedNotice}
              </div>
            )}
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
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void onUpvote(item.handle)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-1.5 font-mono-tabular text-xs font-bold text-[var(--gold-ink)] cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" /> {item.upvotes ?? 0}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveBookmark(item.display_name, `/u/${item.handle}`);
                        setSavedNotice(`Saved ${item.display_name} to Browser Vault`);
                      }}
                      title="Save inside Chanikya Browser"
                      className="rounded-xl border border-[var(--border-subtle)] p-1.5 text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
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
            <div className="flex flex-wrap justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/jobs");
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] px-4 py-2 text-xs font-bold text-[var(--gold-ink)] cursor-pointer"
              >
                Explore Open Bounties &amp; Jobs →
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate("/showcase");
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
              >
                <Rocket className="h-3.5 w-3.5" /> Pitch Your Indie App Free →
              </button>
            </div>
          </div>
        )}

        {/* 5. Trust Grader (X-Ray) & 1-Line Embed */}
        {sheetId === "dock_trust" && (
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--ink-primary)]">
                <ShieldCheck className="h-4 w-4 text-[var(--brand-gold)]" /> Instant Website Trust &amp; Store Grader
              </div>
              <p className="text-xs text-[var(--ink-secondary)]">
                Enter <code className="text-[var(--gold-ink)]">example.com</code> to inspect GSTIN / GLEIF / Companies House proofs plus affiliated makers &amp; nearby local suppliers in X-Ray, or type your shop name to launch a free store in 60s.
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  value={graderInput}
                  onChange={(e) => setGraderInput(e.target.value)}
                  placeholder="Enter domain (e.g. myshop.com) or business name"
                  className="flex-1 min-w-[200px] rounded-full border border-[var(--border-gold)] bg-[var(--bg-input)] px-4 py-2 text-xs"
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
                  className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
                >
                  {graderInput.includes(".") && !graderInput.includes(" ") ? "Inspect X-Ray →" : "Launch Free Store →"}
                </button>
              </div>
            </div>

            <hr className="border-[var(--border-subtle)]" />

            <div className="space-y-2.5">
              <div className="text-xs font-bold text-[var(--ink-primary)]">1-Line External Website Trust &amp; Catalog Embed</div>
              <pre className="overflow-x-auto rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] p-3 font-mono-tabular text-[11px] text-[var(--gold-ink)]">
                {embedCode}
              </pre>
              <button
                type="button"
                onClick={handleCopyEmbed}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] px-4 py-1.5 text-xs font-bold cursor-pointer"
              >
                {copiedEmbed ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedEmbed ? "Copied!" : "Copy 1-Line Embed"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
