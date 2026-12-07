import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUp, Bookmark, ExternalLink, Mail, MessageCircle, Phone, Video } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import { VerificationBadge, formatCountry } from "../components/Badges";
import { VideoCallModal } from "../components/sabha/VideoCallModal";
import type { ShowcaseProfile } from "../types";

export function ProfilePage({ handle }: { handle: string }) {
  const { navigate, addBookmark, vault } = useAppState();
  const [profile, setProfile] = useState<ShowcaseProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeCall, setActiveCall] = useState<{ roomId: string; title: string } | null>(null);
  const isSaved = vault.bookmarks.some((b) => b.route === `/u/${handle}`);

  useEffect(() => {
    api.getShowcase(handle).then(setProfile).catch((err) => setError(err instanceof Error ? err.message : "Not found"));
  }, [handle]);

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 space-y-3">
        <button type="button" onClick={() => navigate("/showcase")} className="inline-flex items-center gap-1.5 text-xs text-[var(--accent)] cursor-pointer">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Showcase
        </button>
        <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-4 text-xs text-[var(--bad)]">{error}</div>
      </div>
    );
  }

  if (!profile) {
    return <div className="mx-auto max-w-3xl px-4 py-8 text-xs text-[var(--ink-muted)]">Loading @{handle}…</div>;
  }

  const verifiedDomain = profile.domains.find((d) => d.verified_at);
  const images = profile.media.filter((m) => m.kind === "image");

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 space-y-5">
      <button type="button" onClick={() => navigate("/showcase")} className="inline-flex items-center gap-1.5 text-xs text-[var(--ink-secondary)] hover:text-[var(--accent)] cursor-pointer">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Showcase
      </button>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-heading text-2xl font-bold">{profile.display_name}</h1>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              @{profile.handle} · {[profile.headline, profile.city, formatCountry(profile.country)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => addBookmark(profile.display_name, `/u/${profile.handle}`, "Indie Makers")}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1 text-xs font-semibold hover:border-[var(--border-gold)] cursor-pointer"
            >
              <Bookmark className="h-3.5 w-3.5 text-[var(--brand-gold)]" /> {isSaved ? "Saved in Browser" : "Save"}
            </button>
            <button
              type="button"
              onClick={() => {
                api.upvoteShowcase(profile.handle).then((r) => setProfile((prev) => (prev ? { ...prev, upvotes: r.upvotes } : prev))).catch(() => undefined);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--gold-ink)] cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" /> Upvote · {profile.upvotes ?? 0}
            </button>
            <VerificationBadge level={profile.verification_level} />
          </div>
        </div>
        {profile.pitch_summary && (
          <p className="rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--ink-primary)]">
            {profile.pitch_summary}
          </p>
        )}
        {profile.help_signal && profile.help_signal !== "none" && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-gold)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs">
            <div>
              <span className="font-bold text-[var(--gold-ink)]">
                Live Signal · {profile.help_signal === "need_backup" ? "Need Backup" : profile.help_signal === "can_help" ? "Can Help Peers" : "Available for Sprint"}
              </span>
              {profile.help_topic && <span className="ml-1.5 text-[var(--ink-secondary)]">— {profile.help_topic}</span>}
            </div>
            {profile.pods && profile.pods[0] && (
              <button type="button" onClick={() => navigate("/groups")} className="font-semibold text-[var(--gold-ink)] hover:underline cursor-pointer">
                Pod: {profile.pods[0].name} ({profile.pods[0].member_count} peers) →
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2 text-[11px]">
          <span className="rounded-md border border-[var(--border-subtle)] px-2 py-0.5 uppercase">{profile.profile_type.replaceAll("_", " ")}</span>
          <span className="rounded-md border border-[var(--border-subtle)] px-2 py-0.5 uppercase">{profile.availability.replaceAll("_", " ")}</span>
          {verifiedDomain && <span className="rounded-md border border-[color:rgba(52,199,145,0.4)] bg-[var(--ok-soft)] px-2 py-0.5 text-[var(--ok)]">{verifiedDomain.domain} · domain verified</span>}
          {profile.registry_id_masked && <span className="rounded-md border border-[var(--border-subtle)] px-2 py-0.5 font-mono-tabular">{profile.registry_id_masked}</span>}
        </div>

        {profile.bio && <p className="text-sm text-[var(--ink-secondary)]">{profile.bio}</p>}
        {profile.skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {profile.skills.map((s) => (
              <span key={s} className="rounded-lg bg-[var(--bg-elevated)] px-2.5 py-1 text-xs text-[var(--ink-secondary)]">
                {s}
              </span>
            ))}
          </div>
        )}
      </section>

      {profile.links.length > 0 && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Links</h2>
          <div className="flex flex-wrap gap-3">
            {profile.links.map((l, i) => (
              <a key={i} href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs hover:border-[var(--border-gold)]">
                {l.label || l.kind} <ExternalLink className="h-3 w-3" />
              </a>
            ))}
          </div>
        </section>
      )}

      {images.length > 0 && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Verified Work ({images.length})</h2>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {images.map((img, i) => (
              <figure key={i} className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                <img src={img.url} alt="Portfolio item" className="w-full h-44 object-cover" />
                <figcaption className="px-3 py-1.5 font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                  {img.width}×{img.height} · {Math.round(img.bytes / 1024)} KB
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Proof of Work</h2>
          {profile.proofs.length ? (
            <ul className="list-disc pl-5 text-xs text-[var(--ink-secondary)] space-y-1">
              {profile.proofs.map((p, i) => <li key={i}>{p.proof_class.replaceAll("_", " ")} · {p.outcome}</li>)}
            </ul>
          ) : (
            <p className="text-xs text-[var(--ink-muted)]">No proofs passed yet; status remains self-listed.</p>
          )}
        </section>

        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">Direct Contact</h2>
          <div className="flex flex-wrap gap-2">
            {profile.primary_phone && (
              <a href={`tel:${profile.primary_phone}`} className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-ink)]">
                <Phone className="h-3.5 w-3.5" /> Call
              </a>
            )}
            {profile.whatsapp_enabled && profile.primary_phone && (
              <a href={`https://wa.me/${profile.primary_phone.replace(/[^0-9]/g, "")}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs">
                <MessageCircle className="h-3.5 w-3.5 text-[var(--ok)]" /> WhatsApp
              </a>
            )}
            {profile.public_email && (
              <a href={`mailto:${profile.public_email}`} className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs">
                <Mail className="h-3.5 w-3.5" /> Email
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                api.createRtcRoom({
                  title: `${profile.display_name} · Live Pitch Demo`,
                  host_name: "Visitor",
                  call_mode: "video",
                }).then((room) => setActiveCall({ roomId: room.room_id, title: room.title })).catch(() => undefined);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--gold-ink)] cursor-pointer"
            >
              <Video className="h-3.5 w-3.5" /> Live Demo Video Call
            </button>
            {profile.live_url && (
              <a href={profile.live_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] px-3.5 py-2 text-xs font-semibold">
                <ExternalLink className="h-3.5 w-3.5" /> Open Live App
              </a>
            )}
          </div>
          <p className="text-[11px] text-[var(--ink-muted)]">Zero lead commission. Direct contact only.</p>
        </section>
      </div>
      {activeCall && (
        <VideoCallModal
          roomId={activeCall.roomId}
          title={activeCall.title}
          displayName="Visitor"
          onClose={() => setActiveCall(null)}
        />
      )}
    </div>
  );
}
