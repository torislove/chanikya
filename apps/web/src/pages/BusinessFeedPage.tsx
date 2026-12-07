import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Building2,
  Camera,
  CheckCircle2,
  Heart,
  Megaphone,
  MessageCircle,
  Package,
  Plus,
  Share2,
  ShieldCheck,
  Sparkles,
  Store,
  ThumbsUp,
  Users,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";
import { ListingClaimForm } from "../components/ListingClaimForm";
import { BrowseStatus } from "../components/BrowseStatus";
import { useBrowseResults } from "../api/useBrowseResults";
import { SabhaDiscussion } from "../components/SabhaDiscussion";
import { SabhaCategoryBar } from "../components/site/SabhaCategoryBar";
import { getSubscriberId } from "../components/site/templateConfigs";
import type { BusinessSiteProfile } from "../types";

const FEED_MODES = [
  { id: "all", label: "Explore" },
  { id: "for_you", label: "For you" },
  { id: "products", label: "Shared Products" },
] as const;

const POST_TABS = [
  { id: "", label: "All Types" },
  { id: "b2b_trade", label: "B2B Trade & RFQs" },
  { id: "b2c_offer", label: "B2C Local Deals" },
  { id: "company_news", label: "Company News" },
];

export function BusinessFeedPage() {
  const { activeTab, country, navigate } = useAppState();
  const postId = new URLSearchParams(activeTab.route.split("?")[1]).get("post");
  const [shareMessage, setShareMessage] = useState("");
  const [manualShareUrl, setManualShareUrl] = useState("");
  const subscriberId = useMemo(() => getSubscriberId(), []);
  const [mode, setMode] = useState<"all" | "for_you" | "products">("all");
  const [postType, setPostType] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [city, setCity] = useState("");
  const [query, setQuery] = useState("");
  const [followedSlugs, setFollowedSlugs] = useState<string[]>([]);
  const [subscribedCats, setSubscribedCats] = useState<Array<{ category_id: string; category_name: string }>>([]);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [likeOverrides, setLikeOverrides] = useState<Record<string, number>>({});
  const [sites, setSites] = useState<Pick<BusinessSiteProfile, "slug" | "trade_name" | "city">[]>([]);
  const [publishing, setPublishing] = useState(false);
  const publishingRef = useRef(false);
  const [profileRefresh, setProfileRefresh] = useState(0);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [showCompose, setShowCompose] = useState(false);
  const [postPhoto, setPostPhoto] = useState<File | undefined>(undefined);
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSabhaSubscriptions(subscriberId)
      .then((res) => {
        setFollowedSlugs(res.followed_slugs);
        setSubscribedCats(res.categories);
        setLikedIds(res.liked_post_ids);
      })
      .catch(() => undefined);
  }, [subscriberId]);

  const loadFeed = useCallback(async (signal: AbortSignal) => {
    if (postId) {
      const response = await api.listFeed({ post_id: postId }, signal);
      return response.posts;
    }
    const response = await api.listFeed({
      mode,
      subscriber_id: mode === "for_you" ? subscriberId : undefined,
      post_type: postType || undefined,
      category: activeCategory || undefined,
      country: country !== "ALL" ? country : undefined,
      city: city.trim() || undefined,
      q: query.trim() || undefined,
    }, signal);
    return response.posts;
  }, [postId, mode, subscriberId, postType, activeCategory, country, city, query]);
  const { result, reload } = useBrowseResults(loadFeed);

  const sharePost = async (id: string, title: string) => {
    const url = new URL("/", window.location.origin);
    url.hash = "/feed?" + new URLSearchParams({ post: id }).toString();
    setShareMessage("");
    setManualShareUrl("");
    try {
      if (navigator.share) {
        await navigator.share({ title, url: url.href });
      } else {
        await navigator.clipboard.writeText(url.href);
        setShareMessage("Post link copied.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setManualShareUrl(url.href);
    }
  };

  const handleToggleCategorySub = async (cat: { category_id: string; category_name: string }) => {
    try {
      const res = await api.toggleCategorySubscription({ subscriber_id: subscriberId, ...cat });
      setSubscribedCats(res.categories);
      if (mode === "for_you") reload();
    } catch {
      // ignore
    }
  };

  const handleToggleFollow = async (slug: string) => {
    try {
      const res = await api.toggleFollowBusiness(slug, subscriberId);
      setFollowedSlugs((prev) =>
        res.following ? Array.from(new Set([...prev, slug])) : prev.filter((s) => s !== slug),
      );
      if (mode === "for_you") reload();
    } catch {
      // ignore
    }
  };

  const handleToggleLike = async (postId: string) => {
    try {
      const res = await api.toggleLikePost(postId, subscriberId);
      setLikedIds((prev) => (res.liked ? Array.from(new Set([...prev, postId])) : prev.filter((id) => id !== postId)));
      setLikeOverrides((prev) => ({ ...prev, [postId]: res.like_count }));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!showCompose) return;
    const controller = new AbortController();
    setLoadingProfiles(true);
    setSites([]);
    api.listPublishingProfiles(controller.signal).then((res) => {
      if (!controller.signal.aborted) setSites(res.sites);
    }).catch(() => {
      if (!controller.signal.aborted) setFormError("Could not load business profiles. Close and reopen the composer to retry.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoadingProfiles(false);
    });
    return () => controller.abort();
  }, [showCompose, profileRefresh]);

  const handlePublish = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (publishingRef.current) return;
    publishingRef.current = true;
    setPublishing(true);
    const form = e.currentTarget;
    setFormError(null);
    setFormMsg(null);
    const fd = new FormData(form);
    const profileSlug = String(fd.get("profile_slug") || "");
    const tags = String(fd.get("tags") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      let uploadedPhotoUrl: string | null = null;
      if (postPhoto) {
        const up = await api.uploadSabhaPhoto(profileSlug, postPhoto);
        uploadedPhotoUrl = up.photo_url;
      }
      const res = await api.createPost({
        profile_slug: profileSlug,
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
    <div className="mx-auto max-w-[90rem] space-y-5 px-4 py-5 md:px-7">
      <header className="flex flex-wrap items-end justify-between gap-5 rounded-3xl bg-[var(--workspace-obsidian)] px-6 py-7 text-[var(--workspace-pearl)] sm:px-9 sm:py-10">
        <div>
          <div className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-[#b9c8ff]">
            <Megaphone aria-hidden="true" className="h-4 w-4" />
            Business network
          </div>
          <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl">Chanikya Sabha</h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#d2d9eb]">
            Find suppliers, share company news, and discover what businesses are offering.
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
      </header>

      {/* Composer */}
      {showCompose && (
        <section className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-sm font-bold">Publish a B2B, B2C, or Company News Post</h2>
            <button type="button" onClick={() => navigate("/add")} className="text-xs font-semibold text-[var(--brand-gold)] hover:underline cursor-pointer">
              Need a Business Website first? Create Free →
            </button>
          </div>
          {loadingProfiles && <p role="status" className="text-sm">Loading your listings…</p>}
          {!loadingProfiles && sites.length === 0 && !formError && (
            <p role="status" className="text-sm text-[var(--ink-muted)]">
              Open Sabha in the browser where you created your listing, or publish a free listing to get started.
            </p>
          )}
          <ListingClaimForm onClaimed={(message) => {
            setFormMsg(message);
            setFormError(null);
            setProfileRefresh((value) => value + 1);
          }} />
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

            <button type="submit" disabled={publishing} className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
              {publishing ? "Publishing…" : "Publish to Chanikya Sabha"}
            </button>
          </form>
          {formError && <div role="alert" className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-xs text-[var(--bad)]">{formError}</div>}
        </section>
      )}

      {formMsg && <div role="status" className="rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] p-3 text-xs text-[var(--ok)]">{formMsg}</div>}

      <div className="grid items-start gap-5 lg:grid-cols-[11rem_minmax(0,1fr)_17rem] xl:grid-cols-[13rem_minmax(0,1fr)_20rem]">
        <aside className="space-y-4 lg:sticky lg:top-4">
          <nav aria-label="Sabha feed views" className="flex flex-wrap gap-2 rounded-[var(--panel-radius)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 lg:grid">
            {FEED_MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setMode(m.id);
                    if (postId) navigate("/feed");
                  }}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium transition cursor-pointer ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
                  }`}
                >
                  {m.id === "for_you" && <Sparkles className="h-3.5 w-3.5" />}
                  {m.id === "products" && <Package className="h-3.5 w-3.5" />}
                  {m.label}
                  {m.id === "for_you" && subscribedCats.length + followedSlugs.length > 0 && (
                    <span className="ml-0.5 text-[10px] opacity-85">({subscribedCats.length + followedSlugs.length})</span>
                  )}
                </button>
              );
            })}
          </nav>
          <nav aria-label="Sabha network" className="flex flex-wrap gap-2 lg:grid">
            <button type="button" onClick={() => navigate("/groups")} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-[var(--bg-hover)]">
              <Users aria-hidden="true" className="h-4 w-4" /> Communities
              <ArrowUpRight aria-hidden="true" className="ml-auto h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => navigate("/sites")} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-left text-sm hover:bg-[var(--bg-hover)]">
              <Store aria-hidden="true" className="h-4 w-4" /> Websites and stores
              <ArrowUpRight aria-hidden="true" className="ml-auto h-3.5 w-3.5" />
            </button>
          </nav>
        </aside>

        <section aria-label="Sabha activity" className="min-w-0 space-y-4">
          {postId && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3 text-sm">
              <span>Shared post</span>
              <button type="button" onClick={() => navigate("/feed")} className="font-semibold underline">Back to feed</button>
            </div>
          )}
          {shareMessage && <p role="status" className="text-sm">{shareMessage}</p>}
          {manualShareUrl && (
            <label className="grid gap-1 text-sm">
              Copy this post link
              <input value={manualShareUrl} readOnly onFocus={(event) => event.target.select()}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
            </label>
          )}
          {/* Filter Bar */}
          {!postId && <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--panel-radius)] border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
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
            <div className="flex flex-wrap items-center gap-2">
              <input
                aria-label="Search Sabha posts"
                value={query}
                maxLength={120}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search posts, products, categories…"
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-1.5 text-xs"
              />
              <input
                aria-label="Filter Sabha posts by city"
                value={city}
                maxLength={80}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Filter by city…"
                className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-1.5 text-xs w-40"
              />
            </div>
          </div>}

          {/* Feed Stream */}
          <div className="space-y-4">
            {result.status === "loading" && <BrowseStatus message="Loading Chanikya Sabha posts…" />}
            {result.status === "error" && <BrowseStatus message="Business posts could not be loaded." retry={reload} />}
            {result.status === "ready" && result.items.length === 0 && (
              <BrowseStatus
                message={
                  postId ? "This post is unavailable." : mode === "for_you"
                    ? "To personalize your feed, use '+' on a topic or follow a business."
                    : "No posts match these filters."
                }
              />
            )}
            {result.status === "ready" && result.items.map((post) => {
              const waDigits = (post.whatsapp || post.phone || "").replace(/[^0-9]/g, "");
              const waHref = waDigits ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi ${post.trade_name}, saw your Chanikya Sabha post: ${post.title}`)}` : null;
              const isFollowing = followedSlugs.includes(post.profile_slug);
              const isLiked = likedIds.includes(post.id);
              const likeTotal = likeOverrides[post.id] ?? post.like_count ?? 0;
              const linked = post.linked_item;
              return (
                <article key={post.id} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3 hover:border-[var(--border-gold)] transition">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--brand-gold)]">
                        <Building2 className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <button type="button" onClick={() => navigate(`/b/${post.profile_slug}`)} className="text-sm font-bold hover:underline cursor-pointer">
                            {post.trade_name}
                          </button>
                          <button
                            type="button"
                            aria-pressed={isFollowing}
                            onClick={() => void handleToggleFollow(post.profile_slug)}
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border transition cursor-pointer ${
                              isFollowing
                                ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--brand-gold)]"
                                : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
                            }`}
                          >
                            <Heart className={`h-2.5 w-2.5 ${isFollowing ? "fill-current" : ""}`} />
                            {isFollowing ? "Following" : "+ Follow"}
                          </button>
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          {[post.city, formatCountry(post.country), post.category_name].filter(Boolean).join(" · ")} ·{" "}
                          <span className="uppercase font-semibold text-[var(--brand-gold)]">{post.post_type.replaceAll("_", " ")}</span>
                          {post.shared_by_label && <span> · Shared by {post.shared_by_label}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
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
                    <h2 className="font-heading break-words text-lg font-bold text-[var(--ink-primary)]">{post.title}</h2>
                    <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">{post.body}</p>
                    {post.photo_url && !linked && (
                      <img
                        src={post.photo_url}
                        alt={post.title}
                        className="w-full max-h-80 object-cover rounded-xl border border-[var(--border-subtle)]"
                        loading="lazy"
                      />
                    )}
                  </div>

                  {/* Embedded Live Store Product Card when shared directly from any store */}
                  {linked && (
                    <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] p-3.5 flex flex-wrap sm:flex-nowrap items-center gap-3.5">
                      {linked.image_url && (
                        <img
                          src={linked.image_url}
                          alt={linked.title}
                          className="w-20 h-20 rounded-xl object-cover border border-[var(--border-subtle)] shrink-0"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--brand-gold)]">
                            Store Product · {linked.trade_mode}
                          </span>
                          {linked.delivery_time && <span className="text-[11px] text-[var(--ink-muted)]">{linked.delivery_time}</span>}
                        </div>
                        <div className="text-sm font-bold text-[var(--ink-primary)] truncate">{linked.title}</div>
                        <div className="text-xs font-mono-tabular font-bold text-[var(--brand-gold)]">
                          {linked.price_amount != null
                            ? `${linked.currency} ${linked.price_amount.toLocaleString()} / ${linked.unit}`
                            : "Request Direct Quote"}
                          <span className="text-[11px] font-normal text-[var(--ink-muted)] ml-2">MOQ: {linked.moq} {linked.unit}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/b/${post.profile_slug}?item=${encodeURIComponent(linked.id)}`)}
                        className="rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)] shrink-0 cursor-pointer"
                      >
                        Open Product →
                      </button>
                    </div>
                  )}

                  {(post.price_hint || post.moq_hint) && !linked && (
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
                    <button
                      type="button"
                      aria-pressed={isLiked}
                      onClick={() => void handleToggleLike(post.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-semibold transition cursor-pointer ${
                        isLiked
                          ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--brand-gold)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
                      }`}
                    >
                      <ThumbsUp className={`h-3.5 w-3.5 ${isLiked ? "fill-current" : ""}`} />
                      {isLiked ? "Liked" : "Like"} · {likeTotal}
                    </button>
                    <button type="button" onClick={() => void sharePost(post.id, post.title)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 font-semibold hover:bg-[var(--bg-hover)]">
                      <Share2 aria-hidden="true" className="h-3.5 w-3.5" /> Share post
                    </button>
                    {!postId && (
                      <button type="button" onClick={() => navigate("/feed?post=" + encodeURIComponent(post.id))}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 font-semibold hover:bg-[var(--bg-hover)]">
                        <MessageCircle aria-hidden="true" className="h-3.5 w-3.5" /> Discussion
                      </button>
                    )}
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
          {postId && result.status === "ready" && result.items.some((post) => post.id === postId) && (
            <SabhaDiscussion key={postId} postId={postId}
              onVisitProfile={(slug) => navigate("/b/" + encodeURIComponent(slug))} />
          )}
        </section>
        <aside aria-label="Sabha topics" className="min-w-0 lg:sticky lg:top-4">
          <SabhaCategoryBar
            subscribedCategories={subscribedCats}
            activeCategory={activeCategory}
            onSelectCategory={(categoryName) => {
              setActiveCategory(categoryName);
              if (postId) navigate("/feed");
            }}
            onToggleSubscribe={handleToggleCategorySub}
          />
        </aside>
      </div>
    </div>
  );
}
