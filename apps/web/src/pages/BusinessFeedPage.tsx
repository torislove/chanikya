import React, { useCallback, useEffect, useRef, useState } from "react";
import { Building2, Camera, CheckCircle2, Megaphone, MessageCircle, Plus, ShieldCheck, Store, X } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";
import { BrowseStatus } from "../components/BrowseStatus";
import { useBrowseResults } from "../api/useBrowseResults";
import type { BusinessSiteProfile } from "../types";

const POST_TABS = [
  { id: "", label: "All Business Updates" },
  { id: "b2b_trade", label: "B2B Trade & RFQs" },
  { id: "b2c_offer", label: "B2C Local Deals" },
  { id: "company_news", label: "Company News" },
];

export function BusinessFeedPage() {
  const { country, navigate } = useAppState();
  const [postType, setPostType] = useState("");
  const [city, setCity] = useState("");
  const [query, setQuery] = useState("");
  const [sites, setSites] = useState<BusinessSiteProfile[]>([]);
  const [publishing, setPublishing] = useState(false);
  const publishingRef = useRef(false);
  const [showCompose, setShowCompose] = useState(false);
  const [postPhoto, setPostPhoto] = useState<File | undefined>(undefined);
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadFeed = useCallback(async (signal: AbortSignal) => {
    const response = await api.listFeed({
      post_type: postType || undefined,
      country: country !== "ALL" ? country : undefined,
      city: city.trim() || undefined,
      q: query.trim() || undefined,
    }, signal);
    return response.posts;
  }, [postType, country, city, query]);
  const { result, reload } = useBrowseResults(loadFeed);

  useEffect(() => {
    if (!showCompose) return;
    const controller = new AbortController();
    api.listSites(undefined, controller.signal).then((res) => {
      if (!controller.signal.aborted) setSites(res.sites);
    }).catch(() => {
      if (!controller.signal.aborted) setFormError("Could not load business profiles. Close and reopen the composer to retry.");
    });
    return () => controller.abort();
  }, [showCompose]);

  const handlePublish = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (publishingRef.current) return;
    publishingRef.current = true;
    setPublishing(true);
    const form = e.currentTarget;
    setFormError(null);
    setFormMsg(null);
    const fd = new FormData(form);
    const tags = String(fd.get("tags") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      let uploadedPhotoUrl: string | null = null;
      if (postPhoto) {
        const up = await api.uploadSabhaPhoto(postPhoto);
        uploadedPhotoUrl = up.photo_url;
      }
      const res = await api.createPost({
        profile_slug: String(fd.get("profile_slug") || ""),
        post_type: String(fd.get("post_type") || "b2b_trade"),
        title: String(fd.get("title") || "").trim(),
        body: String(fd.get("body") || "").trim(),
        city: String(fd.get("city") || "").trim() || null,
        price_hint: String(fd.get("price_hint") || "").trim() || null,
        moq_hint: String(fd.get("moq_hint") || "").trim() || null,
        photo_url: uploadedPhotoUrl,
        tags,
        genuineness_confirmed: fd.get("genuineness_confirmed") === "on",
      });
      setFormMsg(res.detail);
      setShowCompose(false);
      setPostPhoto(undefined);
      form.reset();
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not publish post.");
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-gold)]">
            <Megaphone className="h-4 w-4" /> Chanikya Sabha · Business Social Network
          </div>
          <h1 className="mt-1 font-heading text-2xl font-bold">
            Chanikya Sabha — Promote products, B2B offers &amp; company news
          </h1>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Strictly for genuine businesses &amp; professionals. No personal clutter, no memes, no ad auctions.
          </p>
        </div>
        <button
          type="button"
          disabled={publishing}
          aria-expanded={showCompose}
          onClick={() => {
            setFormError(null);
            setPostPhoto(undefined);
            setShowCompose(!showCompose);
          }}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
        >
          {showCompose ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          {showCompose ? "Close" : "Post Business Update"}
        </button>
      </div>

      {/* Composer */}
      {showCompose && (
        <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-sm font-bold">Publish a B2B, B2C, or Company News Post</h2>
            <button type="button" onClick={() => navigate("/add")} className="text-xs font-semibold text-[var(--brand-gold)] hover:underline cursor-pointer">
              Need a Business Website first? Create Free →
            </button>
          </div>
          <form onSubmit={handlePublish} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <select name="profile_slug" aria-label="Posting as" required className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                {sites.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.trade_name} ({s.city})
                  </option>
                ))}
              </select>
              <select name="post_type" aria-label="Post type" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                <option value="b2b_trade">B2B Trade / Bulk Offer / RFQ</option>
                <option value="b2c_offer">B2C Local Deal / Launch</option>
                <option value="company_news">Company News / Milestone</option>
              </select>
              <input name="title" required minLength={3} maxLength={180} placeholder="Headline (e.g. Ready Stock: Custom Kraft Mailer Boxes)" className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="price_hint" placeholder="Price (optional, e.g. INR 24 / unit)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="moq_hint" placeholder="MOQ / Availability (e.g. 500 pcs or Walk-in)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="city" maxLength={80} placeholder="Target City (optional)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <input name="tags" placeholder="Tags comma-separated (packaging, wholesale, pune)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            </div>
            <textarea name="body" required minLength={10} maxLength={3000} rows={3} placeholder="Share honest details, pricing, stock, delivery timelines, or how clients can reach you…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />

            <label className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--brand-gold)] cursor-pointer">
              <Camera className="h-3.5 w-3.5" />
              <span>{postPhoto ? `Photo attached: ${postPhoto.name}` : "Attach Product / Business Photo (Optional)"}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setPostPhoto(e.target.files?.[0])}
                className="hidden"
              />
            </label>

            <label className="flex items-start gap-2.5 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-3 text-xs cursor-pointer">
              <input type="checkbox" name="genuineness_confirmed" required className="mt-0.5 accent-[var(--accent)]" />
              <span>
                <strong>Genuineness Confirmation:</strong> I confirm this business post is genuine, truthful, and accurately reflects our real products, services, or company news.
              </span>
            </label>

            {formError && <div role="alert" className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-xs text-[var(--bad)]">{formError}</div>}
            <button type="submit" disabled={publishing} className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
              {publishing ? "Publishing…" : "Publish to Chanikya Sabha"}
            </button>
          </form>
        </section>
      )}

      {formMsg && <div role="status" className="rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] p-3 text-xs text-[var(--ok)]">{formMsg}</div>}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {POST_TABS.map((t) => {
            const active = postType === t.id;
            return (
              <button
                key={t.id || "all"}
                type="button"
                aria-pressed={active}
                onClick={() => setPostType(t.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                  active
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
        <input
          aria-label="Search Sabha posts"
          value={query}
          maxLength={120}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search posts…"
          className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-1.5 text-xs"
        />
        <input
          aria-label="Filter Sabha posts by city"
          value={city}
          maxLength={80}
          onChange={(e) => setCity(e.target.value)}
          placeholder="Filter by city…"
          className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-1.5 text-xs w-44"
        />
      </div>

      {/* Feed Stream */}
      <div className="space-y-4">
        {result.status === "loading" && <BrowseStatus message="Loading business posts…" />}
        {result.status === "error" && <BrowseStatus message="Business posts could not be loaded." retry={reload} />}
        {result.status === "ready" && result.items.length === 0 && <BrowseStatus message="No posts match these filters." />}
        {result.status === "ready" && result.items.map((post) => {
          const waDigits = (post.whatsapp || post.phone || "").replace(/[^0-9]/g, "");
          const waHref = waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi ${post.trade_name}, saw your Chanikya post: ${post.title}`)}` : null;
          return (
            <article key={post.id} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3 hover:border-[var(--border-gold)] transition">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--brand-gold)]">
                    <Building2 className="h-4 w-4" />
                  </span>
                  <div>
                    <button type="button" onClick={() => navigate(`/b/${post.profile_slug}`)} className="text-sm font-bold hover:underline cursor-pointer">
                      {post.trade_name}
                    </button>
                    <div className="text-[11px] text-[var(--ink-muted)]">
                      {[post.city, formatCountry(post.country)].filter(Boolean).join(", ")} ·{" "}
                      <span className="uppercase font-semibold text-[var(--brand-gold)]">{post.post_type.replaceAll("_", " ")}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ok)]">
                    <ShieldCheck className="h-3 w-3" /> Genuine
                  </span>
                  {post.phone_verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ok)]">
                      <CheckCircle2 className="h-3 w-3" /> Mobile Verified
                    </span>
                  )}
                  {post.verification_level && <VerificationBadge level={post.verification_level} />}
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="font-heading text-base font-bold text-[var(--ink-primary)]">{post.title}</h2>
                <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">{post.body}</p>
                {post.photo_url && (
                  <img
                    src={post.photo_url}
                    alt={post.title}
                    className="w-full max-h-80 object-cover rounded-xl border border-[var(--border-subtle)]"
                    loading="lazy"
                  />
                )}
              </div>

              {(post.price_hint || post.moq_hint) && (
                <div className="flex flex-wrap gap-2 text-xs">
                  {post.price_hint && (
                    <span className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2.5 py-1 font-mono-tabular font-semibold">
                      Price: {post.price_hint}
                    </span>
                  )}
                  {post.moq_hint && (
                    <span className="rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2.5 py-1 font-mono-tabular text-[var(--ink-secondary)]">
                      MOQ: {post.moq_hint}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                {waHref && (
                  <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ok)] px-3.5 py-1.5 font-semibold text-white">
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Direct
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => navigate(`/b/${post.profile_slug}`)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1.5 font-semibold text-[var(--ink-primary)] cursor-pointer"
                >
                  <Store className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Visit Website &amp; Store
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
