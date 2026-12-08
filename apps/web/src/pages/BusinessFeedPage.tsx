import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useVirtualizer } from "@tanstack/react-virtual";
import {
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Globe,
  LogIn,
  LogOut,
  Megaphone,
  Package,
  Plus,
  Sparkles,
  Store,
  Tag,
  Users,
  X,
} from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { BrowseStatus } from "../components/BrowseStatus";
import { useBrowseResults } from "../api/useBrowseResults";
import { SabhaDiscussion } from "../components/SabhaDiscussion";
import { SabhaCategoryBar } from "../components/site/SabhaCategoryBar";
import { getSubscriberId } from "../components/site/templateConfigs";
import { AuthModal } from "../components/sabha/AuthModal";
import { AddToCircleModal, CirclesPanel } from "../components/sabha/CirclesPanel";
import { INTEREST_OPTIONS, InterestPickerModal } from "../components/sabha/InterestPickerModal";
import { SabhaPostCard } from "../components/sabha/SabhaPostCard";
import { type ComposerMode, SabhaPostComposer } from "../components/sabha/SabhaPostComposer";
import { MembershipWelcomeBanner } from "../components/sabha/MembershipWelcomeBanner";
import { StoriesStrip } from "../components/sabha/StoriesStrip";
import { VideoCallModal } from "../components/sabha/VideoCallModal";
import type { BusinessPost, BusinessStory, ChanikyaAccount, ChanikyaCircle, LinkedBusinessSummary } from "../types";

const FEED_MODES = [
  { id: "all", label: "Explore All" },
  { id: "for_you", label: "For You" },
  { id: "products", label: "Shared Products" },
  { id: "promotions", label: "Promotions" },
] as const;

type FeedMode = (typeof FEED_MODES)[number]["id"] | "circle";

const POST_TABS = [
  { id: "", label: "All Free Posts" },
  { id: "b2c_offer", label: "B2C Deals (Free)" },
  { id: "b2b_trade", label: "B2B Trade & RFQs (Free)" },
];

export function BusinessFeedPage() {
  const { t } = useTranslation();
  const { activeTab, country, navigate } = useAppState();
  const routeQuery = useMemo(() => new URLSearchParams(activeTab.route.split("?")[1]), [activeTab.route]);
  const postId = routeQuery.get("post");
  const joinCallId = routeQuery.get("call");
  const composeParam = routeQuery.get("compose");

  const subscriberId = useMemo(() => getSubscriberId(), []);
  const [account, setAccount] = useState<ChanikyaAccount | null>(null);
  const [linkedBusinesses, setLinkedBusinesses] = useState<LinkedBusinessSummary[]>([]);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showInterestsModal, setShowInterestsModal] = useState(false);
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [mode, setMode] = useState<FeedMode>("all");
  const [activeCircleId, setActiveCircleId] = useState<string | null>(null);
  const [postType, setPostType] = useState("");
  const [activeCategory, setActiveCategory] = useState("");
  const [city, setCity] = useState("");
  const [query, setQuery] = useState("");

  const [followedSlugs, setFollowedSlugs] = useState<string[]>([]);
  const [subscribedCats, setSubscribedCats] = useState<Array<{ category_id: string; category_name: string }>>([]);
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [likeOverrides, setLikeOverrides] = useState<Record<string, number>>({});
  const [stories, setStories] = useState<BusinessStory[]>([]);
  const [circles, setCircles] = useState<ChanikyaCircle[]>([]);

  const [showCompose, setShowCompose] = useState(Boolean(composeParam));
  const [composerMode, setComposerMode] = useState<ComposerMode>("default");
  const feedListRef = useRef<HTMLDivElement>(null);
  const [scrollEl, setScrollEl] = useState<Element | null>(null);

  useEffect(() => {
    setScrollEl(feedListRef.current?.closest(".overflow-y-auto") ?? null);
  }, []);
  const [formMsg, setFormMsg] = useState<string | null>(null);
  const [shareMessage, setShareMessage] = useState("");
  const [manualShareUrl, setManualShareUrl] = useState("");
  const [circleTarget, setCircleTarget] = useState<{ slug: string; name: string } | null>(null);
  const [activeCall, setActiveCall] = useState<{ roomId: string; title: string } | null>(null);

  const refreshAccount = useCallback(() => {
    api.authMe()
      .then((res) => {
        setAccount(res.account);
        setLinkedBusinesses(res.linked_businesses || []);
      })
      .catch(() => undefined);
  }, []);

  const refreshSocialGraph = useCallback(() => {
    api.getSabhaSubscriptions(subscriberId)
      .then((res) => {
        setFollowedSlugs(res.followed_slugs);
        setSubscribedCats(res.categories);
        setLikedIds(res.liked_post_ids);
      })
      .catch(() => undefined);
    api.listCircles(subscriberId).then((res) => setCircles(res.circles)).catch(() => undefined);
    api.listStories().then((res) => setStories(res.stories)).catch(() => undefined);
  }, [subscriberId]);

  useEffect(() => {
    refreshAccount();
    refreshSocialGraph();
  }, [refreshAccount, refreshSocialGraph]);

  useEffect(() => {
    if (composeParam) setShowCompose(true);
  }, [composeParam]);

  useEffect(() => {
    if (!joinCallId) return;
    api.getRtcRoom(joinCallId)
      .then((room) => setActiveCall({ roomId: room.id, title: room.title }))
      .catch(() => setActiveCall({ roomId: joinCallId, title: "Chanikya Live Video Call" }));
  }, [joinCallId]);

  const loadFeed = useCallback(async (signal: AbortSignal) => {
    if (postId) {
      const response = await api.listFeed({ post_id: postId }, signal);
      return response.posts;
    }
    const effectiveMode = activeCircleId ? "circle" : mode;
    const response = await api.listFeed({
      mode: effectiveMode,
      circle_id: activeCircleId || undefined,
      subscriber_id: (effectiveMode === "for_you" || effectiveMode === "circle") ? subscriberId : undefined,
      post_type: postType || undefined,
      category: activeCategory || undefined,
      country: country !== "ALL" ? country : undefined,
      city: city.trim() || undefined,
      q: query.trim() || undefined,
    }, signal);
    return response.posts;
  }, [postId, activeCircleId, mode, subscriberId, postType, activeCategory, country, city, query]);
  const { result, reload } = useBrowseResults(loadFeed);

  const visiblePosts = useMemo(() => {
    if (result.status !== "ready") return [];
    return verifiedOnly
      ? result.items.filter((p) => p.phone_verified || p.verification_level === "registry_verified")
      : result.items;
  }, [result, verifiedOnly]);

  const rowVirtualizer = useVirtualizer({
    count: visiblePosts.length,
    getScrollElement: () => scrollEl,
    estimateSize: () => 360,
    overscan: 6,
  });

  const hasApprovedMember = linkedBusinesses.some((b) => (b.sabha_membership_status || "approved") === "approved");

  const openQuickCompose = (preset: ComposerMode) => {
    if (!hasApprovedMember) {
      setFormMsg("To post in Chanikya Sabha, apply for Free Membership above (Admin approves within 24 hours). Meanwhile, watch Sabha, join Circles & Groups, pitch projects, and customize your free website!");
      return;
    }
    setComposerMode(preset);
    setShowCompose(true);
  };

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
      setFollowedSlugs((prev) => (res.following ? Array.from(new Set([...prev, slug])) : prev.filter((s) => s !== slug)));
      if (mode === "for_you") reload();
    } catch {
      // ignore
    }
  };

  const handleToggleLike = async (id: string) => {
    try {
      const res = await api.toggleLikePost(id, subscriberId);
      setLikedIds((prev) => (res.liked ? Array.from(new Set([...prev, id])) : prev.filter((x) => x !== id)));
      setLikeOverrides((prev) => ({ ...prev, [id]: res.like_count }));
    } catch {
      // ignore
    }
  };

  const startInstantCall = async (title: string, slug?: string) => {
    try {
      const room = await api.createRtcRoom({
        title,
        host_name: account?.display_name || "Chanikya Member",
        profile_slug: slug,
        call_mode: "video",
      });
      setActiveCall({ roomId: room.room_id, title: room.title });
    } catch {
      setFormMsg("Could not start live video call right now.");
    }
  };

  const selectedInterests = account?.interests?.length ? account.interests : subscribedCats.map((c) => c.category_name);

  return (
    <div className="mx-auto max-w-[92rem] space-y-5 px-4 py-5 md:px-7">
      {/* Compact Hero */}
      <header className="flex flex-wrap items-end justify-between gap-5 rounded-3xl bg-[var(--workspace-obsidian)] px-6 py-6 text-[var(--workspace-pearl)] sm:px-8 sm:py-8">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--brand-gold)]">
            <Megaphone aria-hidden="true" className="h-4 w-4" /> {t("sabha_hero_badge", "CHANIKYA SABHA · 100% FREE COMMUNITY & OFFERS")}
          </div>
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
            {t("sabha_hero_title", "Share Photos, Products & Direct Offers Free")}
          </h1>
          <p className="mt-1.5 max-w-xl text-xs leading-relaxed opacity-85">
            {t("sabha_hero_explain", "Post up to 3 crisp photos for free — share items from your own external website or your free Chanikya website.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInterestsModal(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white hover:border-[var(--border-gold)] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Pick Interests
          </button>
          <button
            type="button"
            aria-expanded={showCompose}
            onClick={() => (showCompose ? setShowCompose(false) : openQuickCompose("default"))}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
          >
            {showCompose ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {showCompose ? "Close" : t("sabha_btn_post_free", "Publish Free in Sabha")}
          </button>
        </div>
      </header>

      <StoriesStrip stories={stories} onNavigate={navigate} />

      {!hasApprovedMember && (
        <MembershipWelcomeBanner
          account={account}
          country={country}
          linkedBusinesses={linkedBusinesses}
          onNavigate={navigate}
          onOpenAuth={() => setShowAuthModal(true)}
        />
      )}

      {/* Rich Facebook-style Free Photo & Product Composer */}
      {showCompose && (
        <SabhaPostComposer
          initialMode={composerMode}
          onCreateSite={() => navigate("/add")}
          onClose={() => setShowCompose(false)}
          onPublished={(msg) => {
            setFormMsg(msg);
            setShowCompose(false);
            reload();
            refreshSocialGraph();
          }}
        />
      )}

      {formMsg && (
        <div role="status" className="flex items-center justify-between rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] p-3 text-xs text-[var(--ok)]">
          <span>{formMsg}</span>
          <button type="button" onClick={() => setFormMsg(null)} aria-label="Dismiss message"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      {/* 3-Column Facebook + Instagram Workspace */}
      <div className="grid items-start gap-5 lg:grid-cols-[15rem_minmax(0,1fr)_19rem] xl:grid-cols-[16.5rem_minmax(0,1fr)_21rem]">
        {/* Left Rail: Signed-in Account + Feed Views + Chanikya Circles */}
        <aside className="space-y-4 lg:sticky lg:top-4">
          {/* 1-Tap Sign-In Card */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5 space-y-2.5">
            {account ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate text-[var(--ink-primary)]">{account.display_name}</div>
                    <div className="text-[11px] text-[var(--ink-muted)] truncate">{account.contact_target}</div>
                  </div>
                  <button
                    type="button"
                    aria-label="Sign out"
                    onClick={() => api.logoutAccount().then(() => { setAccount(null); window.dispatchEvent(new Event("chanikya:auth-changed")); })}
                    className="rounded-lg border border-[var(--border-subtle)] p-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="text-[11px] font-semibold text-[var(--brand-gold)]">
                  {account.role_type} · {linkedBusinesses.length} linked site(s)
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[var(--ink-primary)]">1-Tap Google, Mobile or Email</p>
                <p className="text-[11px] text-[var(--ink-muted)]">Zero business form required to search, save, watch Sabha &amp; join Circles.</p>
                <button
                  type="button"
                  onClick={() => setShowAuthModal(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
                >
                  <LogIn className="h-3.5 w-3.5" /> Sign In (Google / OTP)
                </button>
              </div>
            )}
          </div>

          <nav aria-label="Sabha feed views" className="grid gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
            {FEED_MODES.map((m) => {
              const active = !activeCircleId && mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setActiveCircleId(null);
                    setMode(m.id);
                    if (postId) navigate("/feed");
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                      : "text-[var(--ink-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {m.id === "for_you" && <Sparkles className="h-3.5 w-3.5" />}
                  {m.id === "products" && <Package className="h-3.5 w-3.5" />}
                  {m.id === "promotions" && <Tag className="h-3.5 w-3.5" />}
                  <span>{m.label}</span>
                  {m.id === "for_you" && subscribedCats.length + followedSlugs.length > 0 && (
                    <span className="ml-auto text-[10px] opacity-80">({subscribedCats.length + followedSlugs.length})</span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Trusted Chanikya Circles */}
          <CirclesPanel
            subscriberId={subscriberId}
            circles={circles}
            activeCircleId={activeCircleId}
            onSelectCircle={(id) => {
              setActiveCircleId(id);
              if (id) setMode("circle");
              if (postId) navigate("/feed");
            }}
            onRefresh={refreshSocialGraph}
            onStartVideoCall={(title, slug) => void startInstantCall(title, slug)}
            onNavigate={navigate}
          />

          <nav aria-label="Sabha network" className="grid gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
            <button type="button" onClick={() => navigate("/groups")} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold hover:bg-[var(--bg-hover)] cursor-pointer">
              <Users aria-hidden="true" className="h-4 w-4 text-[var(--brand-gold)]" /> Trade Communities
              <ArrowUpRight aria-hidden="true" className="ml-auto h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => navigate("/sites")} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold hover:bg-[var(--bg-hover)] cursor-pointer">
              <Store aria-hidden="true" className="h-4 w-4 text-[var(--brand-gold)]" /> Websites &amp; Stores
              <ArrowUpRight aria-hidden="true" className="ml-auto h-3.5 w-3.5" />
            </button>
          </nav>
        </aside>

        {/* Center Feed Stream */}
        <section aria-label="Sabha activity" className="min-w-0 space-y-4">
          {!postId && !showCompose && (
            <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-4 space-y-3 shadow-xs">
              <button
                type="button"
                onClick={() => openQuickCompose("default")}
                className="w-full rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-4 py-2.5 text-left text-sm text-[var(--ink-muted)] hover:border-[var(--border-gold)] hover:text-[var(--ink-primary)] transition cursor-pointer"
              >
                {t("sabha_quick_prompt", "What are you offering today? Add up to 3 crisp photos or paste a product link…")}
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openQuickCompose("photo")}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-semibold hover:border-[var(--border-gold)] cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> 3 Photos (Free)
                </button>
                <button
                  type="button"
                  onClick={() => openQuickCompose("import_url")}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-semibold hover:border-[var(--border-gold)] cursor-pointer"
                >
                  <Globe className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> From Your Website
                </button>
                <button
                  type="button"
                  onClick={() => openQuickCompose("product")}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-semibold hover:border-[var(--border-gold)] cursor-pointer"
                >
                  <Package className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Free Site Product
                </button>
                <button
                  type="button"
                  onClick={() => openQuickCompose("promo")}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-semibold hover:border-[var(--border-gold)] cursor-pointer"
                >
                  <Tag className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Deal / B2B RFQ
                </button>
              </div>
            </div>
          )}

          {postId && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3 text-sm">
              <span>Viewing single shared post discussion</span>
              <button type="button" onClick={() => navigate("/feed")} className="font-semibold text-[var(--brand-gold)] underline cursor-pointer">Back to feed</button>
            </div>
          )}
          {shareMessage && <p role="status" className="text-xs font-semibold text-[var(--ok)]">{shareMessage}</p>}
          {manualShareUrl && (
            <label className="grid gap-1 text-xs">
              Copy this post link
              <input value={manualShareUrl} readOnly onFocus={(e) => e.target.select()} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
            </label>
          )}

          {!postId && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3">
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
                          : "border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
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
                  placeholder="Search posts, reels, products…"
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-1.5 text-xs"
                />
                <input
                  aria-label="Filter Sabha posts by city"
                  value={city}
                  maxLength={80}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City…"
                  className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-1.5 text-xs w-28"
                />
                <button
                  type="button"
                  aria-pressed={verifiedOnly}
                  onClick={() => setVerifiedOnly((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    verifiedOnly
                      ? "border-[var(--border-gold)] bg-[var(--ok-soft)] text-[var(--ok)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verified Only
                </button>
              </div>
            </div>
          )}

          <div ref={feedListRef}>
            {result.status === "loading" && <BrowseStatus message="Loading Chanikya Sabha feed…" />}
            {result.status === "error" && <BrowseStatus message="Business posts could not be loaded." retry={reload} />}
            {result.status === "ready" && visiblePosts.length === 0 && (
              <BrowseStatus
                message={
                  postId
                    ? "This post is unavailable."
                    : activeCircleId
                      ? "No posts yet from members of this Circle. Add businesses or professionals to this Circle."
                      : verifiedOnly
                        ? "No verified-only posts match these filters."
                        : mode === "for_you"
                          ? "Pick visual interests on the right or follow businesses to personalize your For You feed."
                          : "No posts match these filters."
                }
              />
            )}
            {result.status === "ready" && visiblePosts.length > 0 && (
              <div
                style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: "relative" }}
              >
                {rowVirtualizer.getVirtualItems().map((vItem) => {
                  const post: BusinessPost = visiblePosts[vItem.index];
                  return (
                    <div
                      key={post.id}
                      data-index={vItem.index}
                      ref={rowVirtualizer.measureElement}
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        transform: `translateY(${vItem.start}px)`,
                        paddingBottom: "16px",
                      }}
                    >
                      <SabhaPostCard
                        post={post}
                        isFollowing={followedSlugs.includes(post.profile_slug)}
                        isLiked={likedIds.includes(post.id)}
                        likeTotal={likeOverrides[post.id] ?? post.like_count ?? 0}
                        showDiscussionButton={!postId}
                        onToggleFollow={(slug) => void handleToggleFollow(slug)}
                        onToggleLike={(id) => void handleToggleLike(id)}
                        onShare={(id, title) => void sharePost(id, title)}
                        onAddToCircle={(p) => setCircleTarget({ slug: p.profile_slug, name: p.trade_name })}
                        onStartVideoCall={(p) => void startInstantCall(`${p.trade_name} · Live Business Call`, p.profile_slug)}
                        onNavigate={navigate}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {postId && result.status === "ready" && result.items.some((post) => post.id === postId) && (
            <SabhaDiscussion key={postId} postId={postId} onVisitProfile={(slug) => navigate("/b/" + encodeURIComponent(slug))} />
          )}
        </section>

        {/* Right Rail: Visual Interest Icon Picker + Category Bar */}
        <aside aria-label="Sabha interests and categories" className="min-w-0 space-y-4 lg:sticky lg:top-4">
          <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-xs font-bold uppercase tracking-wider text-[var(--brand-gold)]">
                What Are You Interested In?
              </h2>
              <button
                type="button"
                onClick={() => setShowInterestsModal(true)}
                className="text-xs font-semibold text-[var(--ink-primary)] underline cursor-pointer"
              >
                {selectedInterests.length ? "Edit" : "Choose"}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(selectedInterests.length ? INTEREST_OPTIONS.filter((o) => selectedInterests.includes(o.id)) : INTEREST_OPTIONS.slice(0, 6)).map((opt) => {
                const Icon = opt.icon;
                const picked = selectedInterests.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (picked) {
                        setActiveCategory(opt.id);
                      } else {
                        setShowInterestsModal(true);
                      }
                    }}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      picked
                        ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--brand-gold)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)]"
                    }`}
                  >
                    <Icon className="h-3 w-3" /> {opt.id}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setShowInterestsModal(true)}
              className="w-full rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
            >
              Browse All 16 Interest Icons
            </button>
          </div>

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

      {/* Modals */}
      {showAuthModal && (
        <AuthModal
          onSuccess={(acc) => {
            setAccount(acc);
            refreshAccount();
            refreshSocialGraph();
            setFormMsg(`Signed in as ${acc.display_name}.`);
          }}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {showInterestsModal && (
        <InterestPickerModal
          initialInterests={selectedInterests}
          subscriberId={subscriberId}
          onSaved={(saved) => {
            setAccount((prev) => (prev ? { ...prev, interests: saved } : prev));
            refreshSocialGraph();
            if (mode === "for_you") reload();
            setFormMsg(`Saved ${saved.length} interests for your Chanikya Sabha feed.`);
          }}
          onClose={() => setShowInterestsModal(false)}
        />
      )}

      {circleTarget && (
        <AddToCircleModal
          subscriberId={subscriberId}
          targetSlug={circleTarget.slug}
          targetName={circleTarget.name}
          circles={circles}
          onAdded={(msg) => {
            setFormMsg(msg);
            refreshSocialGraph();
          }}
          onClose={() => setCircleTarget(null)}
        />
      )}

      {activeCall && (
        <VideoCallModal
          roomId={activeCall.roomId}
          title={activeCall.title}
          displayName={account?.display_name || "Chanikya Member"}
          onClose={() => {
            setActiveCall(null);
            if (joinCallId) navigate("/feed");
          }}
        />
      )}

      <footer className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 py-3 text-[11px] text-[var(--ink-muted)]">
        <span className="font-semibold text-[var(--ink-secondary)]">Chanikya Sabha Open Feeds (100% Free · Direct Trade):</span>
        <div className="flex flex-wrap items-center gap-3">
          <a href="/sabha/rss.xml" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--brand-gold)] underline">Sabha RSS 2.0 Feed</a>
          <a href="/sabha/sitemap.xml" target="_blank" rel="noopener noreferrer" className="hover:text-[var(--brand-gold)] underline">Offers XML Sitemap</a>
        </div>
      </footer>
    </div>
  );
}
