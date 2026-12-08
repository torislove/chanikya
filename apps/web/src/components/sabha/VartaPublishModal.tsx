import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Globe,
  ImagePlus,
  MapPin,
  Newspaper,
  Search,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../../api/client";
import type { BusinessSiteProfile } from "../../types";

interface VartaPublishModalProps {
  onPublished: (msg: string) => void;
  onCreateSite: () => void;
  onClose: () => void;
}

type StudioStep = "content" | "seo" | "review";

export function VartaPublishModal({ onPublished, onCreateSite, onClose }: VartaPublishModalProps) {
  const { t } = useTranslation();
  const [step, setStep] = useState<StudioStep>("content");
  const [sites, setSites] = useState<Pick<BusinessSiteProfile, "slug" | "trade_name" | "city">[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [articleKind, setArticleKind] = useState<"news" | "event" | "press_release" | "product_launch">("news");
  const [channel, setChannel] = useState<"upi_qr" | "razorpay" | "card">("upi_qr");

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [body, setBody] = useState("");
  const [bulletsRaw, setBulletsRaw] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventVenue, setEventVenue] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);

  const [coverUrl, setCoverUrl] = useState<string>("");
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);
  const [uploadingMedia, setUploadingMedia] = useState(false);

  const [seoTitle, setSeoTitle] = useState("");
  const [seoDesc, setSeoDesc] = useState("");
  const [articleSlug, setArticleSlug] = useState("");
  const [keywordsRaw, setKeywordsRaw] = useState("");
  const [canonicalUrl, setCanonicalUrl] = useState("");

  const [confirmed, setConfirmed] = useState(true);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.listPublishingProfiles().then((res) => {
      setSites(res.sites);
      if (res.sites[0]) setSelectedSlug(res.sites[0].slug);
    }).catch(() => undefined);
  }, []);

  const expiryPreviewDate = new Date(Date.now() + 30 * 86_400_000).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  const handleUploadCover = async (file?: File) => {
    if (!file || !selectedSlug) return;
    setUploadingMedia(true);
    setError(null);
    try {
      const up = await api.uploadSabhaPhoto(selectedSlug, file);
      setCoverUrl(up.photo_url);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "Cover upload failed.");
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleUploadGallery = async (files: FileList | null) => {
    if (!files || !selectedSlug) return;
    const roomLeft = Math.max(0, 5 - galleryUrls.length);
    if (roomLeft === 0) {
      setError("Maximum 5 gallery photos per Vārtā news article.");
      return;
    }
    setUploadingMedia(true);
    setError(null);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files).slice(0, roomLeft)) {
        const up = await api.uploadSabhaPhoto(selectedSlug, file);
        uploaded.push(up.photo_url);
      }
      setGalleryUrls((prev) => [...prev, ...uploaded].slice(0, 5));
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "Photo upload failed.");
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleImportExternal = async () => {
    if (!importUrl.trim()) return;
    setImporting(true);
    setError(null);
    try {
      const imp = await api.importExternalUrl(importUrl.trim());
      if (imp.title && !title) setTitle(imp.title);
      if (imp.description && !body) setBody(imp.description);
      if (imp.external_url) setExternalUrl(imp.external_url);
      if (imp.photo_urls?.length) {
        if (!coverUrl) setCoverUrl(imp.photo_urls[0]);
        setGalleryUrls((prev) => [...prev, ...imp.photo_urls].filter((u, i, a) => a.indexOf(u) === i).slice(0, 5));
      }
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "Could not import website article.");
    } finally {
      setImporting(false);
    }
  };

  const payVartaFee = async () => {
    if (!selectedSlug) return;
    setPaying(true);
    setError(null);
    try {
      const ord = await api.vartaCheckout({
        profile_slug: selectedSlug,
        article_kind: articleKind,
        payment_channel: channel,
        event_date: eventDate.trim() || undefined,
        event_venue: eventVenue.trim() || undefined,
      });
      setOrderId(ord.order_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process ₹199 Vārtā pass.");
    } finally {
      setPaying(false);
    }
  };

  const handlePublish = async () => {
    if (!selectedSlug) return;
    if (title.trim().length < 3 || body.trim().length < 10) {
      setError("Please add a headline and at least 10 characters of article details in Step 1.");
      setStep("content");
      return;
    }
    setPublishing(true);
    setError(null);
    try {
      let activeOrder = orderId;
      if (!activeOrder) {
        const ord = await api.vartaCheckout({
          profile_slug: selectedSlug,
          article_kind: articleKind,
          payment_channel: channel,
          event_date: eventDate.trim() || undefined,
          event_venue: eventVenue.trim() || undefined,
        });
        activeOrder = ord.order_id;
        setOrderId(activeOrder);
      }
      const keywords = keywordsRaw.split(",").map((k) => k.trim()).filter(Boolean).slice(0, 12);
      const bullets = bulletsRaw.split("\n").map((b) => b.trim()).filter(Boolean).slice(0, 5);
      const res = await api.vartaPublish({
        profile_slug: selectedSlug,
        varta_order_id: activeOrder,
        title: title.trim(),
        subtitle: subtitle.trim() || undefined,
        body: body.trim(),
        article_kind: articleKind,
        author_name: authorName.trim() || undefined,
        cta_label: ctaLabel.trim() || undefined,
        cover_image_url: coverUrl.trim() || undefined,
        media_urls: galleryUrls.slice(0, 5),
        summary_bullets: bullets,
        seo_title: seoTitle.trim() || undefined,
        seo_description: seoDesc.trim() || undefined,
        article_slug: articleSlug.trim() || undefined,
        seo_keywords: keywords,
        canonical_url: canonicalUrl.trim() || undefined,
        external_url: externalUrl.trim() || undefined,
        event_date: eventDate.trim() || undefined,
        event_venue: eventVenue.trim() || undefined,
        genuineness_confirmed: confirmed,
      });
      onPublished(res.detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish Vārtā news article.");
    } finally {
      setPublishing(false);
    }
  };

  const previewMetaTitle = seoTitle.trim() || title.trim() || "Your News Headline";
  const previewMetaDesc = seoDesc.trim() || subtitle.trim() || body.trim().slice(0, 155) || "Summary preview shown in Google, WhatsApp & LinkedIn…";
  const previewSlug = (articleSlug.trim() || title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") || "varta-article").slice(0, 48);

  return (
    <section className="rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 sm:p-6 space-y-4 shadow-lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-gold)]">
            <Newspaper className="h-4 w-4" /> {t("varta_panel_title", "Chanikya Vārtā (वार्ता) — Newsroom Publisher")}
          </div>
          <p className="mt-1 text-xs text-[var(--ink-secondary)]">
            Publish verified press releases &amp; event coverage with Cover Photo + up to 5 WebP Photos, full SEO &amp; OpenGraph Meta Tags, and live Review.
          </p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer">
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Explicit 1-Month (30-Day) Expiry Disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs">
        <span className="inline-flex items-center gap-2 font-semibold text-[var(--gold-ink)]">
          <Clock className="h-4 w-4 text-amber-500 shrink-0" />
          <strong>1-Month Validity Policy:</strong> Every published Vārtā article stays live &amp; featured for <strong>30 days (until {expiryPreviewDate})</strong>, then automatically expires unless renewed.
        </span>
        <span className="font-mono font-bold text-[var(--ink-primary)]">₹199 / 30 Days</span>
      </div>

      {sites.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span>Create or claim your free business listing first to publish Chanikya Vārtā news &amp; event articles.</span>
          <button type="button" onClick={onCreateSite} className="rounded-full bg-[var(--accent)] px-4 py-1.5 font-bold text-[var(--accent-ink)] cursor-pointer">
            {t("cta_create_site", "Create Free Website")}
          </button>
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {/* 3-Step Studio Switcher */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[var(--bg-canvas)] p-1.5 border border-[var(--border-subtle)]">
            {[
              { id: "content", label: "1. Article, Cover & 5 Photos" },
              { id: "seo", label: "2. SEO & OpenGraph Meta Tags" },
              { id: "review", label: "3. Full Review & Publish (₹199)" },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id as StudioStep)}
                className={`rounded-xl px-3 py-2 font-bold transition cursor-pointer ${
                  step === s.id
                    ? "bg-[var(--accent)] text-[var(--accent-ink)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {step === "content" && (
            <div className="space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-3">
                <select value={selectedSlug} onChange={(e) => setSelectedSlug(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2">
                  {sites.map((s) => (
                    <option key={s.slug} value={s.slug}>{s.trade_name} ({s.city})</option>
                  ))}
                </select>
                <select value={articleKind} onChange={(e) => setArticleKind(e.target.value as typeof articleKind)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2">
                  <option value="news">Official Business News</option>
                  <option value="event">Public Event / Trade Expo</option>
                  <option value="press_release">Press Release</option>
                  <option value="product_launch">New Clinic / Branch Launch</option>
                </select>
                <input value={authorName} onChange={(e) => setAuthorName(e.target.value)} placeholder="Author / Spokesperson Byline" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
              </div>

              {/* Quick URL Auto-Fill */}
              <div className="flex flex-wrap gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-2">
                <input value={importUrl} onChange={(e) => setImportUrl(e.target.value)} placeholder="Optional: Import press release & photos from your website https://…" className="flex-1 min-w-[200px] bg-transparent px-2 focus:outline-none" />
                <button type="button" onClick={handleImportExternal} disabled={importing || !importUrl.trim()} className="rounded-full border border-[var(--border-gold)] px-3.5 py-1.5 font-semibold text-[var(--gold-ink)] cursor-pointer disabled:opacity-50">
                  {importing ? "Importing…" : "Import Details"}
                </button>
              </div>

              <input required minLength={3} maxLength={180} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="News / Event Headline *" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm font-semibold" />
              <input maxLength={240} value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Sub-headline / Article summary deck (optional)" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2 text-xs" />
              <textarea required minLength={10} maxLength={8000} rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write the full press release, branch announcement, agenda, speakers & details…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm" />

              <textarea rows={2} value={bulletsRaw} onChange={(e) => setBulletsRaw(e.target.value)} placeholder="Key Takeaways (one bullet per line, up to 5 highlights)…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2 text-xs" />

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <label className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2">
                  <Calendar className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
                  <input value={eventDate} onChange={(e) => setEventDate(e.target.value)} placeholder="Event Date" className="w-full bg-transparent focus:outline-none" />
                </label>
                <label className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2">
                  <MapPin className="h-3.5 w-3.5 text-[var(--brand-gold)] shrink-0" />
                  <input value={eventVenue} onChange={(e) => setEventVenue(e.target.value)} placeholder="Event Venue" className="w-full bg-transparent focus:outline-none" />
                </label>
                <input value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="Official URL (https://…)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
                <input value={ctaLabel} onChange={(e) => setCtaLabel(e.target.value)} placeholder="Button Label (e.g. RSVP Now)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
              </div>

              {/* Dedicated Cover Photo + Up to 5 Compressed WebP Photos */}
              <div className="grid gap-3 sm:grid-cols-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
                <div className="space-y-2">
                  <div className="font-bold">16:9 Editorial Cover Photo</div>
                  <div className="text-[11px] text-[var(--ink-muted)]">
                    Recommended 1200×675px+ (16:9) for Google Discover &amp; Google News rich cards.
                  </div>
                  {coverUrl && <img src={coverUrl} alt="Cover preview" className="aspect-video w-full rounded-xl object-cover border border-[var(--border-subtle)]" />}
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1.5 font-semibold text-[var(--gold-ink)] cursor-pointer">
                      <ImagePlus className="h-3.5 w-3.5" /> {uploadingMedia ? "Compressing…" : coverUrl ? "Change Cover" : "Upload Cover Photo"}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void handleUploadCover(e.target.files?.[0])} className="hidden" />
                    </label>
                    <button type="button" onClick={() => setCoverUrl("/images/examples/community-news.svg")} className="rounded-full border border-[var(--border-subtle)] px-3 py-1.5 text-[11px] hover:border-[var(--border-gold)] cursor-pointer">
                      Use Press Sample
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-bold">Article Gallery ({galleryUrls.length} / 5 Photos Max)</div>
                  <div className="flex flex-wrap gap-2">
                    {galleryUrls.map((u, idx) => (
                      <div key={u} className="relative">
                        <img src={u} alt={`Gallery ${idx + 1}`} className="h-14 w-16 rounded-xl object-cover border border-[var(--border-subtle)]" />
                        <button type="button" onClick={() => setGalleryUrls((prev) => prev.filter((x) => x !== u))} className="absolute -right-1 -top-1 rounded-full bg-black/80 p-0.5 text-white cursor-pointer">
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <label className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3 py-1.5 font-semibold cursor-pointer hover:border-[var(--border-gold)]">
                    <ImagePlus className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Add Gallery Photos (Up to 5 WebP)
                    <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => void handleUploadGallery(e.target.files)} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="flex justify-end">
                <button type="button" onClick={() => setStep("seo")} className="rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--accent-ink)] cursor-pointer">
                  Next: SEO &amp; OpenGraph Meta Tags →
                </button>
              </div>
            </div>
          )}

          {step === "seo" && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <div className="flex justify-between font-bold">
                    <span>SEO Meta Title</span>
                    <span className="text-[var(--ink-muted)]">{seoTitle.length || title.length} / 60</span>
                  </div>
                  <input maxLength={120} value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder={title || "Optimized headline for Google & Social cards"} className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
                </label>
                <label className="space-y-1">
                  <div className="font-bold">Custom URL Slug</div>
                  <input maxLength={100} value={articleSlug} onChange={(e) => setArticleSlug(e.target.value)} placeholder="e.g. guntur-dental-summit-2026" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 font-mono" />
                </label>
              </div>

              <label className="block space-y-1">
                <div className="flex justify-between font-bold">
                  <span>SEO Meta Description (og:description)</span>
                  <span className="text-[var(--ink-muted)]">{seoDesc.length || body.slice(0, 155).length} / 160</span>
                </div>
                <textarea rows={2} maxLength={260} value={seoDesc} onChange={(e) => setSeoDesc(e.target.value)} placeholder="Concise summary shown in Google search snippets and WhatsApp/LinkedIn link previews…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
              </label>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="inline-flex items-center gap-1 font-bold"><Tag className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Keywords (comma-separated)</span>
                  <input value={keywordsRaw} onChange={(e) => setKeywordsRaw(e.target.value)} placeholder="dental expo, guntur, clinic launch, healthcare" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="inline-flex items-center gap-1 font-bold"><Globe className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Canonical Press URL (optional)</span>
                  <input value={canonicalUrl} onChange={(e) => setCanonicalUrl(e.target.value)} placeholder="https://yoursite.com/press/announcement" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
                </label>
              </div>

              {/* Live Search & WhatsApp Meta Preview */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--brand-gold)]">
                  <Search className="h-3.5 w-3.5" /> Live Google &amp; OpenGraph Share Preview
                </div>
                <div className="text-[11px] text-emerald-500 font-mono">chanikya.app/varta/{previewSlug}</div>
                <div className="text-sm font-bold text-blue-400">{previewMetaTitle}</div>
                <p className="text-xs text-[var(--ink-secondary)] line-clamp-2">{previewMetaDesc}</p>
              </div>

              <div className="flex justify-between">
                <button type="button" onClick={() => setStep("content")} className="rounded-full border border-[var(--border-subtle)] px-4 py-2 font-semibold cursor-pointer">
                  ← Back to Content &amp; Photos
                </button>
                <button type="button" onClick={() => setStep("review")} className="rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--accent-ink)] cursor-pointer">
                  Next: Review Complete Article →
                </button>
              </div>
            </div>
          )}

          {step === "review" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-bold text-[var(--gold-ink)]">
                    <Eye className="h-3.5 w-3.5" /> Full Pre-Publish Review
                  </span>
                  <span className="rounded-full bg-[var(--ok-soft)] px-2.5 py-0.5 font-bold text-[var(--ok)]">
                    Active 30 Days · Expires {expiryPreviewDate}
                  </span>
                </div>
                {coverUrl && <img src={coverUrl} alt="Cover" className="aspect-video max-h-56 w-full rounded-xl object-cover" />}
                {galleryUrls.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {galleryUrls.map((u, idx) => (
                      <img key={u} src={u} alt={`Preview ${idx + 1}`} className="h-12 w-16 rounded-lg object-cover border border-[var(--border-subtle)]" />
                    ))}
                  </div>
                )}
                <h3 className="font-heading text-lg font-bold text-[var(--ink-primary)]">{title || "(Missing Headline)"}</h3>
                {subtitle && <p className="text-xs font-medium text-[var(--ink-secondary)]">{subtitle}</p>}
                <p className="text-xs whitespace-pre-line text-[var(--ink-primary)]">{body || "(Missing Body)"}</p>
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-2.5 text-[11px] text-[var(--ink-muted)]">
                  <strong>Meta Title:</strong> {previewMetaTitle} · <strong>Meta Desc:</strong> {previewMetaDesc}
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 cursor-pointer">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 accent-[var(--accent)]" />
                <span>I confirm this press release or event notice is genuine, and understand it publishes for <strong>₹199</strong> and remains featured for <strong>30 days (1 month)</strong>.</span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setStep("seo")} className="rounded-full border border-[var(--border-subtle)] px-4 py-2 font-semibold cursor-pointer">
                    ← Edit Meta
                  </button>
                  <select value={channel} onChange={(e) => setChannel(e.target.value as typeof channel)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2">
                    <option value="upi_qr">UPI / QR (₹199)</option>
                    <option value="razorpay">Razorpay (₹199)</option>
                    <option value="card">Card (₹199)</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!orderId ? (
                    <button type="button" onClick={payVartaFee} disabled={paying} className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2 font-bold text-[var(--gold-ink)] cursor-pointer">
                      {paying ? "Processing ₹199…" : "1. Pay ₹199 Pass"}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--ok)] bg-[var(--ok-soft)] px-3 py-1 font-bold text-[var(--ok)]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> ₹199 Pass Ready
                    </span>
                  )}
                  <button type="button" onClick={handlePublish} disabled={publishing || !confirmed} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--accent-ink)] cursor-pointer disabled:opacity-50">
                    <Sparkles className="h-3.5 w-3.5" />
                    {publishing ? "Publishing News…" : orderId ? "Publish News (30 Days)" : "Pay ₹199 & Publish (30 Days)"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {error && <div role="alert" className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-[var(--bad)]">{error}</div>}
        </div>
      )}
    </section>
  );
}
