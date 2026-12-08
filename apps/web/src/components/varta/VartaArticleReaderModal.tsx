import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Calendar,
  Clock,
  Copy,
  Globe,
  Images,
  MapPin,
  Share2,
  Sparkles,
  User,
  X,
} from "lucide-react";
import type { BusinessPost } from "../../types";
import { VerificationBadge, formatCountry } from "../Badges";
import { VartaPressKitBox } from "./VartaPressKitBox";

interface VartaArticleReaderModalProps {
  article: BusinessPost;
  onClose: () => void;
  onNavigate: (route: string) => void;
  onRenew?: (article: BusinessPost) => void;
  canRenew?: boolean;
}

export function VartaArticleReaderModal({
  article,
  onClose,
  onNavigate,
  onRenew,
  canRenew = false,
}: VartaArticleReaderModalProps) {
  const gallery = [
    ...(article.cover_image_url ? [article.cover_image_url] : []),
    ...(article.media_urls || []),
  ].filter((url, idx, arr) => Boolean(url) && arr.indexOf(url) === idx);

  const [activePhoto, setActivePhoto] = useState<string | null>(gallery[0] || article.photo_url || null);
  const [copied, setCopied] = useState(false);

  const shareSlug = article.article_slug || article.meta_tags?.slug || article.id;
  const shareUrl = `${window.location.origin}/varta/${encodeURIComponent(shareSlug)}`;
  const metaTitle = article.meta_tags?.title || article.seo_title || article.title;
  const metaDesc = article.meta_tags?.description || article.seo_description || article.subtitle || article.body.slice(0, 155);
  const metaKeywords = (article.meta_tags?.keywords?.length ? article.meta_tags.keywords : article.seo_keywords || article.tags || []);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = `${metaTitle} — Chanikya Vārtā`;
    const setMeta = (attr: "name" | "property", key: string, val: string) => {
      let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute("content", val);
    };
    setMeta("name", "description", metaDesc);
    setMeta("property", "og:title", metaTitle);
    setMeta("property", "og:description", metaDesc);
    if (metaKeywords.length > 0) {
      setMeta("name", "keywords", metaKeywords.join(", "));
    }
    return () => {
      document.title = prevTitle;
    };
  }, [metaTitle, metaDesc, metaKeywords]);

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors cleanly
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 backdrop-blur-sm p-4 sm:p-6" onClick={onClose}>
      <article
        className="mx-auto max-w-3xl overflow-hidden rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {activePhoto && (
          <div className="relative bg-black">
            <img src={activePhoto} alt={article.title} className="max-h-[420px] w-full object-cover" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close article reader"
              className="absolute right-3 top-3 rounded-full bg-black/70 p-2 text-white hover:bg-black cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            {gallery.length > 1 && (
              <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/75 px-3 py-1 text-[11px] font-bold text-white">
                <Images className="h-3.5 w-3.5 text-amber-300" /> {gallery.length} Photos
              </span>
            )}
          </div>
        )}

        <div className="p-5 sm:p-7 space-y-5">
          {!activePhoto && (
            <div className="flex justify-end">
              <button type="button" onClick={onClose} className="rounded-lg p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* 5-Photo Interactive Lightbox Strip */}
          {gallery.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={imgUrl}
                  type="button"
                  onClick={() => setActivePhoto(imgUrl)}
                  className={`overflow-hidden rounded-xl border-2 transition cursor-pointer ${
                    activePhoto === imgUrl ? "border-[var(--border-gold)]" : "border-transparent opacity-75 hover:opacity-100"
                  }`}
                >
                  <img src={imgUrl} alt={`Photo ${idx + 1}`} className="h-14 w-20 object-cover" />
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-full bg-[var(--accent-soft)] border border-[var(--border-gold)] px-2.5 py-0.5 font-bold text-[var(--gold-ink)] uppercase">
              {article.article_kind || "news"}
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--ink-muted)]">
              <Clock className="h-3 w-3" /> {article.reading_time_min || 2} min read
            </span>
            {article.days_left !== null && article.days_left !== undefined && (
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                article.expired
                  ? "bg-[var(--bad-soft)] text-[var(--bad)]"
                  : "bg-[var(--ok-soft)] text-[var(--ok)]"
              }`}>
                {article.expired
                  ? "Expired after 30 days"
                  : `Active · ${article.days_left} day(s) left (1-month edition)`}
              </span>
            )}
          </div>

          <div className="space-y-1.5">
            <h1 className="font-heading text-2xl font-bold leading-tight text-[var(--ink-primary)] sm:text-3xl">
              {article.title}
            </h1>
            {article.subtitle && (
              <p className="text-sm font-medium text-[var(--ink-secondary)]">{article.subtitle}</p>
            )}
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> {article.author_name || article.trade_name}
              </span>
              <span>· {article.city ? `${article.city}, ` : ""}{formatCountry(article.country)}</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate(`/b/${encodeURIComponent(article.profile_slug)}`);
                }}
                className="inline-flex items-center gap-1 font-semibold text-[var(--brand-gold)] hover:underline cursor-pointer"
              >
                {article.trade_name} <VerificationBadge level={article.verification_level || "self_listed"} />
              </button>
            </div>
          </div>

          {article.summary_bullets && article.summary_bullets.length > 0 && (
            <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-4 space-y-1.5 text-xs">
              <div className="inline-flex items-center gap-1 font-bold text-[var(--gold-ink)]">
                <Sparkles className="h-3.5 w-3.5" /> Key Article Highlights
              </div>
              <ul className="list-disc pl-5 space-y-1 text-[var(--ink-primary)]">
                {article.summary_bullets.map((b, i) => (
                  <li key={i}>{b}</li>
                ))}
              </ul>
            </div>
          )}

          {(article.event_date || article.event_venue) && (
            <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-xs">
              {article.event_date && (
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Calendar className="h-4 w-4 text-[var(--brand-gold)]" /> {article.event_date}
                </span>
              )}
              {article.event_venue && (
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--ink-secondary)]">
                  <MapPin className="h-4 w-4 text-[var(--brand-gold)]" /> {article.event_venue}
                </span>
              )}
            </div>
          )}

          <div className="whitespace-pre-line text-sm leading-relaxed text-[var(--ink-primary)]">
            {article.body}
          </div>

          <VartaPressKitBox article={article} permalink={shareUrl} />

          {/* Meta Tags & Share Card */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 space-y-2 text-[11px]">
            <div className="flex items-center justify-between gap-2 font-bold text-[var(--ink-secondary)]">
              <span className="inline-flex items-center gap-1"><Globe className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> Google News &amp; Discover Meta Tags</span>
              <span className="font-mono text-[10px] text-[var(--ink-muted)]">/varta/{shareSlug}</span>
            </div>
            <div className="text-xs font-semibold text-blue-400 truncate">{metaTitle}</div>
            <p className="text-[var(--ink-muted)] line-clamp-2">{metaDesc}</p>
            {metaKeywords.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {metaKeywords.map((k) => (
                  <span key={k} className="rounded-full bg-[var(--bg-panel)] border border-[var(--border-subtle)] px-2 py-0.5 text-[10px]">
                    #{k}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyShare}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 font-semibold hover:border-[var(--border-gold)] cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> {copied ? "OpenGraph Link Copied!" : "Copy Meta Share Link"}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${metaTitle}\n${shareUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-1.5 font-semibold hover:border-[var(--ok)]"
              >
                <Share2 className="h-3.5 w-3.5 text-[var(--ok)]" /> WhatsApp Share
              </a>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate("/vault");
                }}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-semibold cursor-pointer"
              >
                <Bookmark className="h-3.5 w-3.5" /> Vault
              </button>
            </div>

            <div className="flex items-center gap-2">
              {canRenew && onRenew && (
                <button
                  type="button"
                  onClick={() => onRenew(article)}
                  className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-1.5 font-bold text-[var(--gold-ink)] cursor-pointer"
                >
                  Renew 30 Days (₹199)
                </button>
              )}
              {article.external_url && (
                <a
                  href={article.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-1.5 font-bold text-[var(--accent-ink)]"
                >
                  {article.cta_label || "Read Official Link"} <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
