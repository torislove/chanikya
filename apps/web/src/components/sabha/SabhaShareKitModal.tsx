import { useState } from "react";
import { Check, Code2, Copy, Download, FileImage, Share2, Sparkles, X } from "lucide-react";
import type { BusinessPost } from "../../types";

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
): number {
  const words = text.split(/\s+/);
  let line = "";
  let curY = y;
  let lines = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines += 1;
      ctx.fillText(lines >= maxLines ? `${line.slice(0, -1)}…` : line, x, curY);
      curY += lineHeight;
      if (lines >= maxLines) return curY;
      line = w;
    } else {
      line = test;
    }
  }
  if (line && lines < maxLines) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

export function SabhaShareKitModal({ post, onClose }: { post: BusinessPost; onClose: () => void }) {
  const [copiedKind, setCopiedKind] = useState<"link" | "badge" | null>(null);
  const [rendering, setRendering] = useState(false);

  const photos = (post.media_urls && post.media_urls.length > 0
    ? post.media_urls
    : post.photo_url
      ? [post.photo_url]
      : []
  ).slice(0, 3);

  const slug = post.article_slug || post.id;
  const permalink = `${window.location.origin}/sabha/${encodeURIComponent(slug)}`;
  const badgeHtml = `<a href="${permalink}" target="_blank" rel="noopener" style="display:inline-block;padding:8px 14px;border-radius:999px;background:#0f172a;color:#fbbf24;font-family:sans-serif;font-size:13px;font-weight:700;text-decoration:none;border:1px solid #f59e0b;">Live Offer on Chanikya →</a>`;

  const copyTxt = async (txt: string, kind: "link" | "badge") => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind(null), 2000);
    } catch {
      // ignore clipboard refusal cleanly
    }
  };

  const download1080OfferCard = async () => {
    setRendering(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.fillStyle = "#0b0e14";
      ctx.fillRect(0, 0, 1080, 1080);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(0, 0, 1080, 10);

      if (photos[0]) {
        try {
          const img = new Image();
          img.crossOrigin = "anonymous";
          await new Promise<void>((res, rej) => {
            img.onload = () => res();
            img.onerror = () => rej();
            img.src = photos[0];
          });
          ctx.drawImage(img, 54, 48, 972, 520);
        } catch {
          ctx.fillStyle = "#161b26";
          ctx.fillRect(54, 48, 972, 520);
        }
      } else {
        ctx.fillStyle = "#161b26";
        ctx.fillRect(54, 48, 972, 520);
      }

      ctx.fillStyle = "#34d399";
      ctx.font = "bold 24px system-ui, sans-serif";
      const badgeLine = post.price_hint
        ? `0% COMMISSION · PRICE: ${post.price_hint}`
        : `0% COMMISSION · DIRECT CONTACT`;
      ctx.fillText(badgeLine.slice(0, 48), 54, 616);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 46px system-ui, sans-serif";
      const nextY = wrapCanvasText(ctx, post.title, 54, 678, 972, 58, 3);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "500 28px system-ui, sans-serif";
      wrapCanvasText(
        ctx,
        `${post.trade_name} · ${post.city || post.country}${post.moq_hint ? ` · MOQ: ${post.moq_hint}` : ""}`,
        54,
        nextY + 14,
        972,
        36,
        2,
      );

      ctx.fillStyle = "#141923";
      ctx.fillRect(0, 972, 1080, 108);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(0, 970, 1080, 2);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.fillText("CHANIKYA SABHA · VERIFIED OFFER", 54, 1030);
      ctx.fillStyle = "#fbbf24";
      ctx.font = "600 20px monospace";
      ctx.fillText(permalink.replace(/^https?:\/\//, "").slice(0, 48), 540, 1030);

      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `${slug}-offer-1080x1080.png`;
      a.click();
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-lg rounded-3xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 sm:p-6 space-y-4 shadow-2xl text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--brand-gold)]">
              <Share2 className="h-3.5 w-3.5" /> Free SEO Permalink, Embed &amp; Share Card
            </div>
            <h3 className="font-heading text-base font-bold mt-0.5 line-clamp-1">{post.title}</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 hover:bg-[var(--bg-hover)] cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono text-[11px] break-all text-[var(--ink-secondary)]">
          {permalink}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copyTxt(permalink, "link")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 font-semibold hover:border-[var(--border-gold)] cursor-pointer"
          >
            {copiedKind === "link" ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Copy className="h-3.5 w-3.5 text-[var(--brand-gold)]" />}
            {copiedKind === "link" ? "Permalink Copied!" : "Copy Offer Permalink"}
          </button>

          <button
            type="button"
            onClick={() => void copyTxt(badgeHtml, "badge")}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 font-semibold hover:border-[var(--border-gold)] cursor-pointer"
          >
            {copiedKind === "badge" ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Code2 className="h-3.5 w-3.5 text-[var(--brand-gold)]" />}
            {copiedKind === "badge" ? "HTML Badge Copied!" : 'Copy "Live Offer" HTML Badge'}
          </button>

          <button
            type="button"
            onClick={() => void download1080OfferCard()}
            disabled={rendering}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 font-bold text-[var(--accent-ink)] cursor-pointer disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {rendering ? "Creating 1080×1080…" : "Download 1080×1080 Offer Card"}
          </button>
        </div>

        {photos.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-muted)]">
              <FileImage className="h-3.5 w-3.5" /> Download Photos:
            </span>
            {photos.map((p, i) => (
              <a
                key={p}
                href={p}
                download={`sabha-offer-${i + 1}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] hover:border-[var(--border-gold)]"
              >
                <Download className="h-3 w-3 text-[var(--brand-gold)]" /> Photo {i + 1}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
