import { useState } from "react";
import { ExternalLink, MessageCircle, Play, Sparkles, Tag, Video, X } from "lucide-react";
import type { BusinessStory } from "../../types";

interface StoriesStripProps {
  stories: BusinessStory[];
  onNavigate: (route: string) => void;
}

export function StoriesStrip({ stories, onNavigate }: StoriesStripProps) {
  const [active, setActive] = useState<BusinessStory | null>(null);

  if (stories.length === 0) return null;

  return (
    <>
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--brand-gold)]">
            <Sparkles className="w-3.5 h-3.5" /> Live Business Stories &amp; Promotions
          </div>
          <span className="text-[11px] text-[var(--ink-muted)]">{stories.length} active spotlights</span>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {stories.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setActive(st)}
              className="flex flex-col items-center gap-1.5 w-24 shrink-0 group cursor-pointer"
            >
              <div className="p-0.5 rounded-full bg-gradient-to-tr from-[#8E630F] via-[#E4B844] to-[#FFF4C2] shadow-sm group-hover:scale-105 transition">
                <div className="w-14 h-14 rounded-full bg-[var(--bg-canvas)] border-2 border-[var(--bg-canvas)] overflow-hidden flex items-center justify-center">
                  {st.logo_url || st.media_url ? (
                    <img src={st.media_url || st.logo_url || ""} alt={st.trade_name} className="w-full h-full object-cover" />
                  ) : st.story_kind === "video" ? (
                    <Video className="w-6 h-6 text-[var(--brand-gold)]" />
                  ) : (
                    <Tag className="w-5 h-5 text-[var(--brand-gold)]" />
                  )}
                </div>
              </div>
              <div className="text-[11px] font-semibold text-[var(--ink-primary)] truncate w-full text-center">
                {st.trade_name}
              </div>
              <div className="text-[9px] font-medium text-[var(--brand-gold)] uppercase truncate w-full text-center">
                {st.story_kind === "video" ? "Video Reel" : st.story_kind}
              </div>
            </button>
          ))}
        </div>
      </section>

      {active && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4" onClick={() => setActive(null)}>
          <div
            className="w-full max-w-md rounded-3xl border border-gold/50 bg-[var(--bg-panel)] p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-[var(--brand-gold)]">
                  {active.story_kind === "video" ? <Play className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                  {active.trade_name} · {active.city}
                </div>
                <h3 className="font-heading text-lg font-bold text-[var(--ink-primary)] mt-1">{active.headline}</h3>
              </div>
              <button type="button" onClick={() => setActive(null)} className="p-1.5 rounded-lg hover:bg-[var(--bg-hover)] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {active.video_url && (
              <video src={active.video_url} controls autoPlay muted playsInline className="w-full max-h-72 rounded-2xl bg-black" />
            )}
            {active.media_url && !active.video_url && (
              <img src={active.media_url} alt={active.headline} className="w-full max-h-72 object-cover rounded-2xl" />
            )}
            {active.caption && <p className="text-sm text-[var(--ink-secondary)] leading-relaxed">{active.caption}</p>}
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const route = active.cta_route || `/b/${active.profile_slug}`;
                  setActive(null);
                  onNavigate(route);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--accent)] text-[var(--accent-ink)] text-xs font-bold cursor-pointer"
              >
                Open Website &amp; Store <ExternalLink className="w-3.5 h-3.5" />
              </button>
              {active.whatsapp && (
                <a
                  href={`https://wa.me/${active.whatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(`Hi ${active.trade_name}, saw your Chanikya Story: ${active.headline}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--ok)] text-white text-xs font-bold"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
