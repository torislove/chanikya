import { useEffect, useState } from "react";
import { ArrowRight, Plus, Rocket, Sparkles, X } from "lucide-react";
import { api } from "../../api/client";
import type { OpenBounty } from "../../types";

export function OpenBountiesPanel({ onNavigate }: { onNavigate: (route: string) => void }) {
  const [bounties, setBounties] = useState<OpenBounty[]>([]);
  const [skillFilter, setSkillFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [handleInput, setHandleInput] = useState("meera-ui-studio");
  const [pitchText, setPitchText] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  const load = () => {
    api.listBounties({ skill: skillFilter.trim() || undefined }).then((res) => setBounties(res.bounties)).catch(() => undefined);
  };

  useEffect(() => {
    load();
  }, [skillFilter]);

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedback(null);
    const fd = new FormData(e.currentTarget);
    try {
      await api.createBounty({
        title: String(fd.get("title") || "").trim(),
        org_name: String(fd.get("org_name") || "").trim(),
        country: String(fd.get("country") || "IN").trim().toUpperCase(),
        city: String(fd.get("city") || "").trim() || null,
        bounty_type: String(fd.get("bounty_type") || "sprint"),
        budget_band: String(fd.get("budget_band") || "").trim() || null,
        required_skills: String(fd.get("skills") || "").split(",").map((s) => s.trim()).filter(Boolean),
        summary: String(fd.get("summary") || "").trim(),
      });
      setShowForm(false);
      setFeedback("Open Bounty published organically and routed to matching creators.");
      load();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not publish bounty.");
    }
  };

  const submitPitch = async (bountyId: string) => {
    setFeedback(null);
    try {
      const res = await api.applyBounty(bountyId, {
        applicant_handle: handleInput.trim().toLowerCase(),
        pitch: pitchText.trim(),
      });
      setApplyingId(null);
      setPitchText("");
      setFeedback(res.detail);
      load();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Pitch failed.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <input
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
            placeholder="Filter bounties by skill (e.g. React, GST Billing, AgriTech)…"
            className="flex-1 min-w-[220px] rounded-full border border-[var(--border-subtle)] bg-[var(--bg-input)] px-4 py-2 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showForm ? "Close" : "Post Sprint / Vendor Bounty"}
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--gold-ink)]">
          {feedback}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <input name="title" required minLength={4} placeholder="Bounty Title (e.g. 48h Packaging Redesign)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="org_name" required placeholder="Company / Team Name" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <select name="bounty_type" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
              <option value="sprint">Fixed Sprint</option>
              <option value="vendor_rfp">Enterprise Vendor RFP</option>
              <option value="audit">Security / UX Audit</option>
              <option value="prototype">Rapid Prototype</option>
            </select>
            <input name="skills" placeholder="Matched skills (comma separated)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="budget_band" placeholder="Budget (e.g. INR 30,000 fixed)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
            <input name="city" placeholder="City (optional)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
          </div>
          <textarea name="summary" required minLength={15} rows={2} placeholder="Clear deliverable scope & expected timeline…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
          <button type="submit" className="rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer">
            Publish Open Bounty
          </button>
        </form>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {bounties.map((b) => (
          <article key={b.id} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3 hover:border-[var(--border-gold)] transition">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-[var(--gold-ink)]">
                  <Rocket className="h-3.5 w-3.5" /> {b.bounty_type.replaceAll("_", " ")} · {b.budget_band || "Direct milestone"}
                </div>
                <h3 className="font-heading text-base font-bold text-[var(--ink-primary)] mt-0.5">{b.title}</h3>
                <p className="text-xs text-[var(--ink-muted)]">{b.org_name} · {[b.city, b.country].filter(Boolean).join(", ")}</p>
              </div>
              <span className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono-tabular text-[11px] font-bold text-[var(--gold-ink)]">
                {b.application_count ?? 0} pitches
              </span>
            </div>

            <p className="text-xs text-[var(--ink-secondary)]">{b.summary}</p>

            {b.required_skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {b.required_skills.map((skill) => (
                  <span key={skill} className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                    {skill}
                  </span>
                ))}
              </div>
            )}

            {b.matched_pros && b.matched_pros.length > 0 && (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 p-2.5 space-y-1">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--gold-ink)]">
                  <Sparkles className="h-3 w-3" /> Auto-Matched Verified Makers (Zero Cold-Applying)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {b.matched_pros.map((pro) => (
                    <button
                      key={pro.handle}
                      type="button"
                      onClick={() => onNavigate(`/u/${pro.handle}`)}
                      className="rounded-full border border-[var(--border-gold)] bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--gold-ink)] cursor-pointer hover:opacity-90"
                    >
                      @{pro.handle}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {applyingId === b.id ? (
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <input
                  value={handleInput}
                  onChange={(e) => setHandleInput(e.target.value)}
                  placeholder="Your showcase @handle"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
                />
                <textarea
                  value={pitchText}
                  onChange={(e) => setPitchText(e.target.value)}
                  rows={2}
                  placeholder="Direct proof-of-work pitch (min 10 chars)…"
                  className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void submitPitch(b.id)}
                    className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
                  >
                    Send Direct Pitch
                  </button>
                  <button type="button" onClick={() => setApplyingId(null)} className="text-xs text-[var(--ink-muted)] cursor-pointer">
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setApplyingId(b.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--accent)] px-4 py-1.5 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
                >
                  Pitch Direct <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
