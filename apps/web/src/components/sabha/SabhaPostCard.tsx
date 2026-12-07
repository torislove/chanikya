import { useState } from "react";
import {
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  Share2,
  ShieldCheck,
  Store,
  Tag,
  ThumbsUp,
  UserPlus,
  Video,
} from "lucide-react";
import { VerificationBadge, formatCountry } from "../Badges";
import type { BusinessPost } from "../../types";

interface SabhaPostCardProps {
  post: BusinessPost;
  isFollowing: boolean;
  isLiked: boolean;
  likeTotal: number;
  showDiscussionButton: boolean;
  onToggleFollow: (slug: string) => void;
  onToggleLike: (postId: string) => void;
  onShare: (postId: string, title: string) => void;
  onAddToCircle: (post: BusinessPost) => void;
  onStartVideoCall: (post: BusinessPost) => void;
  onNavigate: (route: string) => void;
}

export function SabhaPostCard({
  post,
  isFollowing,
  isLiked,
  likeTotal,
  showDiscussionButton,
  onToggleFollow,
  onToggleLike,
  onShare,
  onAddToCircle,
  onStartVideoCall,
  onNavigate,
}: SabhaPostCardProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const waDigits = (post.whatsapp || post.phone || "").replace(/[^0-9]/g, "");
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi ${post.trade_name}, saw your Chanikya Sabha post: ${post.title}`)}`
    : null;
  const linked = post.linked_item;
  const photos = (post.media_urls && post.media_urls.length > 0)
    ? post.media_urls
    : post.photo_url
      ? [post.photo_url]
      : [];
  const activePhoto = photos[Math.min(slideIdx, Math.max(0, photos.length - 1))];

  return (
    <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3.5 hover:border-[var(--border-gold)] transition">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--brand-gold)] shrink-0">
            <Building2 className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <button type="button" onClick={() => onNavigate(`/b/${post.profile_slug}`)} className="text-sm font-bold hover:underline cursor-pointer text-[var(--ink-primary)]">
                {post.trade_name}
              </button>
              <button
                type="button"
                aria-pressed={isFollowing}
                onClick={() => onToggleFollow(post.profile_slug)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border transition cursor-pointer ${
                  isFollowing
                    ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--brand-gold)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
                }`}
              >
                <Heart className={`h-2.5 w-2.5 ${isFollowing ? "fill-current" : ""}`} />
                {isFollowing ? "Following" : "+ Follow"}
              </button>
              <button
                type="button"
                onClick={() => onAddToCircle(post)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--brand-gold)] cursor-pointer"
              >
                <UserPlus className="h-2.5 w-2.5" /> + Circle
              </button>
            </div>
            <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
              {[post.city, formatCountry(post.country), post.category_name || post.category].filter(Boolean).join(" · ")} ·{" "}
              <span className="uppercase font-semibold text-[var(--brand-gold)]">{post.post_type.replaceAll("_", " ")}</span>
              {post.shared_by_label && <span> · Shared by {post.shared_by_label}</span>}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {post.promo_badge && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent)] px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent-ink)]">
              <Tag className="h-2.5 w-2.5" /> {post.promo_badge}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ok)]">
            <ShieldCheck className="h-3 w-3" /> Genuine
          </span>
          {post.phone_verified && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ok-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ok)]">
              <CheckCircle2 className="h-3 w-3" /> Verified
            </span>
          )}
          {post.verification_level && <VerificationBadge level={post.verification_level} />}
        </div>
      </div>

      {/* Body + Rich Video / Photo Carousel */}
      <div className="space-y-2.5">
        <h2 className="font-heading break-words text-lg font-bold text-[var(--ink-primary)]">{post.title}</h2>
        <p className="text-sm leading-relaxed text-[var(--ink-secondary)] whitespace-pre-line">{post.body}</p>

        {post.video_url && (
          <div className="overflow-hidden rounded-xl border border-[var(--border-gold)] bg-black">
            <video src={post.video_url} controls playsInline preload="metadata" className="w-full max-h-96 object-contain" />
          </div>
        )}

        {activePhoto && !linked && (
          <div className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            <img src={activePhoto} alt={post.title} className="w-full max-h-96 object-cover" loading="lazy" />
            {photos.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={() => setSlideIdx((idx) => (idx - 1 + photos.length) % photos.length)}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-full bg-black/70 p-1.5 text-white hover:bg-black cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() => setSlideIdx((idx) => (idx + 1) % photos.length)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-black/70 p-1.5 text-white hover:bg-black cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <span className="absolute bottom-2.5 right-3 rounded-full bg-black/70 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                  {slideIdx + 1} / {photos.length}
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Embedded Live Store Product Card */}
      {linked && (
        <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] p-3.5 flex flex-wrap sm:flex-nowrap items-center gap-3.5">
          {linked.image_url && (
            <img src={linked.image_url} alt={linked.title} className="w-20 h-20 rounded-xl object-cover border border-[var(--border-subtle)] shrink-0" />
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
            onClick={() => onNavigate(`/b/${post.profile_slug}?item=${encodeURIComponent(linked.id)}`)}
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

      {/* Action Footer */}
      <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
        <button
          type="button"
          aria-pressed={isLiked}
          onClick={() => onToggleLike(post.id)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-semibold transition cursor-pointer ${
            isLiked
              ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--brand-gold)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
          }`}
        >
          <ThumbsUp className={`h-3.5 w-3.5 ${isLiked ? "fill-current" : ""}`} />
          {isLiked ? "Liked" : "Like"} · {likeTotal}
        </button>
        <button
          type="button"
          onClick={() => onShare(post.id, post.title)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 font-semibold hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <Share2 aria-hidden="true" className="h-3.5 w-3.5" /> Share
        </button>
        {showDiscussionButton && (
          <button
            type="button"
            onClick={() => onNavigate("/feed?post=" + encodeURIComponent(post.id))}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 font-semibold hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <MessageCircle aria-hidden="true" className="h-3.5 w-3.5" /> Comments
          </button>
        )}
        <button
          type="button"
          onClick={() => onStartVideoCall(post)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1.5 font-semibold text-[var(--brand-gold)] cursor-pointer"
        >
          <Video className="h-3.5 w-3.5" /> Video Call
        </button>
        {waHref && (
          <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-[var(--ok)] px-3.5 py-1.5 font-semibold text-white">
            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
          </a>
        )}
        <button
          type="button"
          onClick={() => onNavigate(`/b/${post.profile_slug}`)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 font-semibold text-[var(--ink-primary)] hover:border-[var(--border-gold)] cursor-pointer ml-auto"
        >
          <Store className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Store
        </button>
      </div>
    </article>
  );
}
