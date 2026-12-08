import { useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import "yet-another-react-lightbox/styles.css";
import {
  Building2,
  CheckCircle2,
  Columns3,
  Expand,
  ExternalLink,
  Heart,
  MessageCircle,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  ThumbsUp,
  UserPlus,
  Video,
} from "lucide-react";
import { useTradeTray } from "../../context/TradeTrayContext";
import { VerificationBadge, formatCountry } from "../Badges";
import type { BusinessPost } from "../../types";
import { SabhaShareKitModal } from "./SabhaShareKitModal";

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
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [shareKitOpen, setShareKitOpen] = useState(false);
  const { toggleCompare, isCompared, addToCart } = useTradeTray();

  const photos = (post.media_urls && post.media_urls.length > 0
    ? post.media_urls
    : post.photo_url
      ? [post.photo_url]
      : []
  ).slice(0, 3);

  const waDigits = (post.whatsapp || post.phone || "").replace(/[^0-9]/g, "");
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Hi ${post.trade_name}, saw your Chanikya Sabha post: ${post.title}`)}`
    : null;
  const linked = post.linked_item;

  return (
    <article className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 sm:p-5 space-y-3.5 hover:border-[var(--border-gold)] transition">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)] shrink-0">
            <Building2 className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => onNavigate(`/b/${post.profile_slug}`)}
                className="font-heading text-sm sm:text-[15px] font-bold hover:underline cursor-pointer text-[var(--ink-primary)]"
              >
                {post.trade_name}
              </button>
              <button
                type="button"
                aria-pressed={isFollowing}
                onClick={() => onToggleFollow(post.profile_slug)}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold border transition cursor-pointer ${
                  isFollowing
                    ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
                }`}
              >
                <Heart className={`h-2.5 w-2.5 ${isFollowing ? "fill-current" : ""}`} />
                {isFollowing ? "Following" : "+ Follow"}
              </button>
              <button
                type="button"
                onClick={() => onAddToCircle(post)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-secondary)] hover:border-[var(--border-gold)] hover:text-[var(--gold-ink)] cursor-pointer"
              >
                <UserPlus className="h-2.5 w-2.5" /> + Circle
              </button>
            </div>
            <div className="text-[11px] text-[var(--ink-muted)] mt-0.5">
              {[post.city, formatCountry(post.country), post.category_name || post.category].filter(Boolean).join(" · ")} ·{" "}
              <span className="uppercase font-semibold text-[var(--gold-ink)]">{post.post_type.replaceAll("_", " ")}</span>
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

      {/* Editorial Body + Video Reel / Embla Photo Carousel + Lightbox */}
      <div className="space-y-2.5">
        <h2 className="font-heading break-words text-[17px] sm:text-lg font-bold leading-snug text-[var(--ink-primary)]">
          {post.title}
        </h2>
        <p className="prose-measure text-[14.5px] leading-relaxed text-[var(--ink-secondary)] whitespace-pre-line">
          {post.body}
        </p>

        {(() => {
          const sp = post as BusinessPost & { source_platform?: string | null; embed_url?: string | null; video_url?: string | null };
          const embed = sp.embed_url || (sp.video_url?.includes("youtube") ? sp.video_url : null);
          return (
            <>
              {sp.source_platform && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[var(--gold-ink)]">
                  Official {sp.source_platform} Briefing
                </div>
              )}
              {embed && (
                <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-black aspect-video">
                  <iframe
                    src={embed}
                    title={post.title}
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                </div>
              )}
            </>
          );
        })()}

        {post.external_url && (
          <a
            href={post.external_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1 text-xs font-semibold text-[var(--gold-ink)] hover:opacity-90"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Visit Website / Order Directly →
          </a>
        )}

        {photos.length > 0 && (
          <div className="relative overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            <div
              className={
                photos.length === 1
                  ? "grid grid-cols-1"
                  : photos.length === 2
                    ? "grid grid-cols-2 gap-1"
                    : "grid grid-cols-2 gap-1"
              }
            >
              {photos.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  aria-label={`Open full screen view of ${post.title} (${idx + 1} of ${photos.length})`}
                  onClick={() => {
                    setSlideIdx(idx);
                    setLightboxOpen(true);
                  }}
                  className={`relative block overflow-hidden cursor-zoom-in ${
                    photos.length === 3 && idx === 0 ? "col-span-2 h-64 sm:h-72" : "h-52 sm:h-60"
                  } w-full`}
                >
                  <img src={src} alt={`${post.title} ${idx + 1}`} className="h-full w-full object-cover hover:scale-[1.01] transition" loading="lazy" />
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Expand gallery"
              onClick={() => setLightboxOpen(true)}
              className="absolute right-2.5 top-2.5 rounded-full bg-black/65 p-1.5 text-white opacity-85 hover:opacity-100 cursor-pointer"
            >
              <Expand className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Embedded Live Store Product Card */}
      {linked && (
        <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] p-3.5 flex flex-wrap sm:flex-nowrap items-center gap-3.5">
          {linked.image_url && (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="shrink-0 cursor-zoom-in rounded-xl overflow-hidden border border-[var(--border-subtle)]"
            >
              <img src={linked.image_url} alt={linked.title} className="w-20 h-20 object-cover" />
            </button>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5">
              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--gold-ink)]">
                Store Product · {linked.trade_mode}
              </span>
              {linked.delivery_time && <span className="text-[11px] text-[var(--ink-muted)]">{linked.delivery_time}</span>}
            </div>
            <div className="font-heading text-sm font-bold text-[var(--ink-primary)] truncate">{linked.title}</div>
            <div className="text-xs font-mono-tabular font-bold text-[var(--gold-ink)]">
              {linked.price_amount != null
                ? `${linked.currency} ${linked.price_amount.toLocaleString()} / ${linked.unit}`
                : "Request Direct Quote"}
              <span className="text-[11px] font-normal text-[var(--ink-muted)] ml-2">MOQ: {linked.moq} {linked.unit}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                toggleCompare({
                  id: linked.id,
                  title: linked.title,
                  profile_slug: post.profile_slug,
                  trade_name: post.trade_name,
                  city: post.city,
                  country: post.country,
                  whatsapp: post.whatsapp,
                  price_amount: linked.price_amount,
                  currency: linked.currency,
                  unit: linked.unit,
                  moq: linked.moq,
                  trade_mode: linked.trade_mode,
                  image_url: linked.image_url,
                  delivery_time: linked.delivery_time,
                })
              }
              className={`min-h-9 inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                isCompared(linked.id)
                  ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
              }`}
            >
              <Columns3 className="h-3 w-3" /> {isCompared(linked.id) ? "Comparing" : "Compare"}
            </button>
            <button
              type="button"
              onClick={() =>
                addToCart({
                  id: linked.id,
                  title: linked.title,
                  profile_slug: post.profile_slug,
                  trade_name: post.trade_name,
                  city: post.city,
                  country: post.country,
                  whatsapp: post.whatsapp,
                  price_amount: linked.price_amount,
                  currency: linked.currency,
                  unit: linked.unit,
                  moq: linked.moq,
                  trade_mode: linked.trade_mode,
                  image_url: linked.image_url,
                  delivery_time: linked.delivery_time,
                })
              }
              className="min-h-9 inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1.5 text-[11px] font-bold text-[var(--gold-ink)] cursor-pointer"
            >
              <ShoppingBag className="h-3 w-3" /> + Quote
            </button>
            <button
              type="button"
              onClick={() => onNavigate(`/b/${post.profile_slug}?item=${encodeURIComponent(linked.id)}`)}
              className="min-h-9 rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-[var(--accent-ink)] shrink-0 cursor-pointer"
            >
              Open Product →
            </button>
          </div>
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
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-semibold transition cursor-pointer ${
            isLiked
              ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--gold-ink)]"
              : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--ink-secondary)] hover:border-[var(--border-gold)]"
          }`}
        >
          <ThumbsUp className={`h-3.5 w-3.5 ${isLiked ? "fill-current" : ""}`} />
          <span className="font-mono-tabular">{isLiked ? "Liked" : "Like"} · {likeTotal}</span>
        </button>
        <button
          type="button"
          onClick={() => onShare(post.id, post.title)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 font-semibold hover:bg-[var(--bg-hover)] cursor-pointer"
        >
          <Share2 aria-hidden="true" className="h-3.5 w-3.5" /> Share
        </button>
        <button
          type="button"
          onClick={() => setShareKitOpen(true)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3 py-1.5 font-semibold text-[var(--ink-secondary)] hover:border-[var(--border-gold)] cursor-pointer"
        >
          <ExternalLink className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Embed &amp; Card
        </button>
        {showDiscussionButton && (
          <button
            type="button"
            onClick={() => onNavigate("/feed?post=" + encodeURIComponent(post.id))}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 font-semibold hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <MessageCircle aria-hidden="true" className="h-3.5 w-3.5" /> Comments
          </button>
        )}
        <button
          type="button"
          onClick={() => onStartVideoCall(post)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-1.5 font-semibold text-[var(--gold-ink)] cursor-pointer"
        >
          <Video className="h-3.5 w-3.5" /> Video Call
        </button>
        {waHref && (
          <a href={waHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--ok)] px-3.5 py-1.5 font-semibold text-white">
            <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
          </a>
        )}
        <button
          type="button"
          onClick={() => onNavigate(`/b/${post.profile_slug}`)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] px-3.5 py-1.5 font-semibold text-[var(--ink-primary)] hover:border-[var(--border-gold)] cursor-pointer ml-auto"
        >
          <Store className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Store
        </button>
      </div>

      {lightboxOpen && (photos.length > 0 || linked?.image_url) && (
        <Lightbox
          open={lightboxOpen}
          close={() => setLightboxOpen(false)}
          index={slideIdx}
          slides={(photos.length > 0 ? photos : [linked?.image_url || ""]).filter(Boolean).map((src) => ({ src }))}
        />
      )}

      {shareKitOpen && <SabhaShareKitModal post={post} onClose={() => setShareKitOpen(false)} />}
    </article>
  );
}
