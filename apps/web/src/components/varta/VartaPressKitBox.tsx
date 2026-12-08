import { useState } from "react";
import { Check, Code2, Copy, Download, FileImage, Newspaper, Sparkles } from "lucide-react";
import type { BusinessPost } from "../../types";

function drawWrappedText(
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
  let count = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      count += 1;
      ctx.fillText(count >= maxLines ? `${line.slice(0, -1)}…` : line, x, curY);
      curY += lineHeight;
      if (count >= maxLines) return curY;
      line = w;
    } else {
      line = test;
    }
  }
  if (line && count < maxLines) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

export function VartaPressKitBox({ article, permalink }: { article: BusinessPost; permalink: string }) {
  const [copiedMode, setCopiedMode] = useState<"cite" | "badge" | null>(null);
  const [generatingCard, setGeneratingCard] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);

  const photos = [
    ...(article.cover_image_url ? [article.cover_image_url] : []),
    ...(article.media_urls || []),
  ].filter((u, i, a) => Boolean(u) && a.indexOf(u) === i);

  const citationText = `Source: Chanikya Vārtā — ${article.title} (${permalink})`;
  const badgeHtml = `<a href="${permalink}" target="_blank" rel="noopener" style="display:inline-block;padding:8px 14px;border-radius:999px;background:#111827;color:#fbbf24;font-family:sans-serif;font-size:13px;font-weight:700;text-decoration:none;border:1px solid #f59e0b;">Featured on Chanikya Vārtā →</a>`;

  const copyText = async (txt: string, kind: "cite" | "badge") => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedMode(kind);
      window.setTimeout(() => setCopiedMode(null), 2200);
    } catch {
      // ignore clipboard denial cleanly
    }
  };

  const download1080Card = async () => {
    setGeneratingCard(true);
    setCardError(null);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable.");

      ctx.fillStyle = "#0b0e14";
      ctx.fillRect(0, 0, 1080, 1080);

      // Gold accent header bar
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(0, 0, 1080, 10);

      const coverSrc = photos[0];
      if (coverSrc) {
        try {
          const img = new Image();
          img.crossOrigin = "anonymous";
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error("Image load failed"));
            img.src = coverSrc;
          });
          ctx.drawImage(img, 54, 48, 972, 520);
          ctx.strokeStyle = "rgba(245, 158, 11, 0.5)";
          ctx.lineWidth = 3;
          ctx.strokeRect(54, 48, 972, 520);
        } catch {
          ctx.fillStyle = "#161b26";
          ctx.fillRect(54, 48, 972, 520);
        }
      } else {
        ctx.fillStyle = "#161b26";
        ctx.fillRect(54, 48, 972, 520);
      }

      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.fillText(`CHANIKYA VĀRTĀ · ${(article.article_kind || "NEWS").toUpperCase()}`, 54, 620);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 46px system-ui, sans-serif";
      const nextY = drawWrappedText(ctx, article.title, 54, 680, 972, 58, 3);

      if (article.subtitle || article.trade_name) {
        ctx.fillStyle = "#94a3b8";
        ctx.font = "500 28px system-ui, sans-serif";
        drawWrappedText(
          ctx,
          article.subtitle || `${article.trade_name} · ${article.city || ""}`,
          54,
          nextY + 12,
          972,
          38,
          2,
        );
      }

      // Bottom Attribution Footer
      ctx.fillStyle = "#141923";
      ctx.fillRect(0, 972, 1080, 108);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(0, 970, 1080, 2);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.fillText(article.trade_name || "Chanikya Vārtā", 54, 1030);
      ctx.fillStyle = "#fbbf24";
      ctx.font = "600 22px monospace";
      const displayUrl = permalink.replace(/^https?:\/\//, "").slice(0, 56);
      ctx.fillText(displayUrl, 520, 1030);

      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `${article.article_slug || "chanikya-varta"}-1080x1080.png`;
      a.click();
    } catch (ex) {
      setCardError(ex instanceof Error ? ex.message : "Could not generate image.");
    } finally {
      setGeneratingCard(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 font-bold text-[var(--brand-gold)]">
          <Newspaper className="h-4 w-4" /> Media Press Kit &amp; Backlink Syndication
        </div>
        <span className="text-[11px] text-[var(--ink-muted)]">Free tools for Journalists &amp; Founders</span>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void copyText(citationText, "cite")}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 font-semibold hover:border-[var(--border-gold)] cursor-pointer"
        >
          {copiedMode === "cite" ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Copy className="h-3.5 w-3.5 text-[var(--brand-gold)]" />}
          {copiedMode === "cite" ? "Citation Copied!" : "Copy Journalist Citation"}
        </button>

        <button
          type="button"
          onClick={() => void copyText(badgeHtml, "badge")}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-1.5 font-semibold hover:border-[var(--border-gold)] cursor-pointer"
        >
          {copiedMode === "badge" ? <Check className="h-3.5 w-3.5 text-[var(--ok)]" /> : <Code2 className="h-3.5 w-3.5 text-[var(--brand-gold)]" />}
          {copiedMode === "badge" ? "HTML Badge Copied!" : 'Copy "Featured on Vārtā" Badge HTML'}
        </button>

        <button
          type="button"
          onClick={() => void download1080Card()}
          disabled={generatingCard}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-1.5 font-bold text-[var(--accent-ink)] cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {generatingCard ? "Rendering 1080×1080…" : "Download 1080×1080 Social Card"}
        </button>
      </div>

      {photos.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
          <span className="inline-flex items-center gap-1 text-[var(--ink-muted)] font-semibold">
            <FileImage className="h-3.5 w-3.5" /> Press Photos:
          </span>
          {photos.slice(0, 6).map((p, idx) => (
            <a
              key={p}
              href={p}
              download={`varta-press-${idx + 1}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 hover:border-[var(--border-gold)]"
            >
              <Download className="h-3 w-3 text-[var(--brand-gold)]" /> {idx === 0 ? "Cover" : `Photo ${idx}`}
            </a>
          ))}
        </div>
      )}

      {cardError && <div className="text-[11px] text-[var(--bad)]">{cardError}</div>}
    </div>
  );
}
