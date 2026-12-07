import React, { useEffect, useRef, useState } from "react";
import { Camera, Clapperboard, Sparkles, Tag, X } from "lucide-react";
import { api } from "../../api/client";
import { ListingClaimForm } from "../ListingClaimForm";
import type { BusinessSiteProfile } from "../../types";

interface SabhaPostComposerProps {
  onPublished: (message: string) => void;
  onCreateSite: () => void;
  onClose: () => void;
}

const PROMO_PRESETS = ["", "Flash Deal", "Wholesale Offer", "New Arrival", "Demo Live", "Limited Stock"];

export function SabhaPostComposer({ onPublished, onCreateSite, onClose }: SabhaPostComposerProps) {
  const [sites, setSites] = useState<Pick<BusinessSiteProfile, "slug" | "trade_name" | "city">[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState(true);
  const [profileRefresh, setProfileRefresh] = useState(0);
  const [photos, setPhotos] = useState<File[]>([]);
  const [videoFile, setVideoFile] = useState<File | undefined>(undefined);
  const [promoBadge, setPromoBadge] = useState("");
  const [alsoStory, setAlsoStory] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const publishingRef = useRef(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingProfiles(true);
    api.listPublishingProfiles(controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) setSites(res.sites);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFormError("Could not load your verified listings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingProfiles(false);
      });
    return () => controller.abort();
  }, [profileRefresh]);

  const handlePublish = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (publishingRef.current) return;
    publishingRef.current = true;
    setPublishing(true);
    setFormError(null);

    const form = e.currentTarget;
    const fd = new FormData(form);
    const profileSlug = String(fd.get("profile_slug") || "");
    const title = String(fd.get("title") || "").trim();
    const tags = String(fd.get("tags") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const uploadedPhotos: string[] = [];
      for (const file of photos.slice(0, 6)) {
        const up = await api.uploadSabhaPhoto(profileSlug, file);
        uploadedPhotos.push(up.photo_url);
      }

      let uploadedVideoUrl: string | null = null;
      if (videoFile) {
        const vidUp = await api.uploadSabhaVideo(profileSlug, videoFile);
        uploadedVideoUrl = vidUp.video_url;
      }

      const res = await api.createPost({
        profile_slug: profileSlug,
        post_type: String(fd.get("post_type") || "b2b_trade"),
        title,
        body: String(fd.get("body") || "").trim(),
        city: String(fd.get("city") || "").trim() || null,
        price_hint: String(fd.get("price_hint") || "").trim() || null,
        moq_hint: String(fd.get("moq_hint") || "").trim() || null,
        photo_url: uploadedPhotos[0] || null,
        media_urls: uploadedPhotos,
        video_url: uploadedVideoUrl,
        promo_badge: promoBadge.trim() || null,
        tags,
        genuineness_confirmed: fd.get("genuineness_confirmed") === "on",
      });

      if (alsoStory) {
        const storyKind = uploadedVideoUrl ? "video" : promoBadge ? "promo" : "product";
        await api.createStory({
          profile_slug: profileSlug,
          story_kind: storyKind,
          headline: title.slice(0, 120),
          caption: promoBadge ? `${promoBadge} · ${String(fd.get("price_hint") || "").trim()}`.trim() : undefined,
          media_url: uploadedPhotos[0],
          video_url: uploadedVideoUrl || undefined,
        }).catch(() => undefined);
      }

      form.reset();
      setPhotos([]);
      setVideoFile(undefined);
      setPromoBadge("");
      onPublished(res.detail);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not publish post.");
    } finally {
      publishingRef.current = false;
      setPublishing(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--brand-gold)]" />
          <h2 className="font-heading text-sm font-bold text-[var(--ink-primary)]">
            Create Sabha Post, Video Reel, or Promotion
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" onClick={onCreateSite} className="text-xs font-semibold text-[var(--brand-gold)] hover:underline cursor-pointer">
            Need a Free Site first? Create →
          </button>
          <button type="button" onClick={onClose} aria-label="Close composer" className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loadingProfiles && <p role="status" className="text-xs text-[var(--ink-muted)]">Loading your verified listings…</p>}
      {!loadingProfiles && sites.length === 0 && !formError && (
        <p role="status" className="text-xs text-[var(--ink-muted)]">
          Sign in with your verified mobile/email or enter your listing claim secret below to publish posts &amp; reels.
        </p>
      )}

      <ListingClaimForm onClaimed={() => setProfileRefresh((v) => v + 1)} />

      <form onSubmit={handlePublish} className={sites.length ? "space-y-3" : "hidden"}>
        <div className="grid gap-3 sm:grid-cols-2">
          <select name="profile_slug" aria-label="Posting as" required className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
            {sites.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.trade_name} ({s.city})
              </option>
            ))}
          </select>
          <select name="post_type" aria-label="Post type" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
            <option value="b2b_trade">B2B Trade / Wholesale / RFQ</option>
            <option value="b2c_offer">B2C Storefront Deal / Launch</option>
            <option value="company_news">Company News / Milestone</option>
          </select>
          <input name="title" required minLength={3} maxLength={180} placeholder="Headline (e.g. Ready Stock: Stainless Steel CNC Valves — Live Factory Video)" className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
          <input name="price_hint" placeholder="Price (optional, e.g. ₹240 / unit)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
          <input name="moq_hint" placeholder="MOQ / Availability (e.g. 100 pcs or Walk-in)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
          <input name="city" maxLength={80} placeholder="Target City (optional)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
          <input name="tags" placeholder="Tags comma-separated (cnc, export, pune)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
        </div>

        <textarea
          name="body"
          required
          minLength={10}
          maxLength={3000}
          rows={3}
          placeholder="Share genuine product specifications, pricing, stock readiness, or promotions…"
          className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs"
        />

        {/* Promo Badge Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-muted)] mr-1">
            <Tag className="h-3 w-3 text-[var(--brand-gold)]" /> Promo badge:
          </span>
          {PROMO_PRESETS.map((preset) => (
            <button
              key={preset || "none"}
              type="button"
              onClick={() => setPromoBadge(preset)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold border transition cursor-pointer ${
                promoBadge === preset
                  ? "border-[var(--border-gold)] bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
              }`}
            >
              {preset || "Standard"}
            </button>
          ))}
        </div>

        {/* Rich Media Uploads: Multi-Photo + Product Video Reel */}
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--brand-gold)] cursor-pointer">
            <Camera className="h-3.5 w-3.5" />
            <span>{photos.length > 0 ? `${photos.length} Photo(s) Ready` : "Add Photos (Carousel up to 6)"}</span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setPhotos(Array.from(e.target.files || []).slice(0, 6))}
              className="hidden"
            />
          </label>
          <label className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-gold)] cursor-pointer">
            <Clapperboard className="h-3.5 w-3.5 text-[var(--brand-gold)]" />
            <span>{videoFile ? `Reel: ${videoFile.name}` : "Upload Video Reel (MP4 / WEBM)"}</span>
            <input
              type="file"
              accept="video/mp4,video/webm"
              onChange={(e) => setVideoFile(e.target.files?.[0])}
              className="hidden"
            />
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-secondary)] cursor-pointer ml-auto">
            <input
              type="checkbox"
              checked={alsoStory}
              onChange={(e) => setAlsoStory(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Also highlight in 24h Gold Stories
          </label>
        </div>

        <label className="flex items-start gap-2.5 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-3 text-xs cursor-pointer">
          <input type="checkbox" name="genuineness_confirmed" required className="mt-0.5 accent-[var(--accent)]" />
          <span>
            <strong>Genuineness Confirmation:</strong> I confirm this business post is genuine, truthful, and accurately reflects our real products, services, or company news.
          </span>
        </label>

        <button type="submit" disabled={publishing} className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
          {publishing ? "Publishing…" : "Publish to Chanikya Sabha"}
        </button>
      </form>

      {formError && <div role="alert" className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-xs text-[var(--bad)]">{formError}</div>}
    </section>
  );
}
