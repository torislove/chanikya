import { useEffect, useState } from "react";
import { Briefcase, CheckCircle2, ExternalLink, IndianRupee, Landmark, Plus, Rocket, ShieldCheck, Sparkles, Video } from "lucide-react";
import { pitchesApi } from "../../api/pitchesAndPrefill";
import { useAppState } from "../../context/AppStateContext";
import { ContactOtpVerifyBar } from "../auth/ContactOtpVerifyBar";
import type { AngelInvestor, StartupPitch } from "../../types/startupInvestors";

export function StartupInvestorTabs({
  mode,
  onStartVideoCall,
}: {
  mode: "pitches" | "investors";
  onStartVideoCall: (name: string, slug: string) => void;
}) {
  const { country, navigate } = useAppState();
  const [pitches, setPitches] = useState<StartupPitch[]>([]);
  const [investors, setInvestors] = useState<AngelInvestor[]>([]);
  const [showPitchForm, setShowPitchForm] = useState(false);
  const [showInvestorForm, setShowInvestorForm] = useState(false);

  // Rs 200 Startup Pitch state
  const [startupName, setStartupName] = useState("");
  const [handle, setHandle] = useState("");
  const [headline, setHeadline] = useState("");
  const [problem, setProblem] = useState("");
  const [traction, setTraction] = useState("");
  const [raising, setRaising] = useState("₹25 Lakhs");
  const [stage, setStage] = useState("mvp");
  const [city, setCity] = useState("Bengaluru");
  const [liveUrl, setLiveUrl] = useState("");
  const [deckUrl, setDeckUrl] = useState("");
  const [pitchEmail, setPitchEmail] = useState("");
  const [pitchPhone, setPitchPhone] = useState("");
  const [pitchEmailVer, setPitchEmailVer] = useState(false);
  const [pitchPhoneVer, setPitchPhoneVer] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [pitchMsg, setPitchMsg] = useState<string | null>(null);

  // Investor Enroll state
  const [invName, setInvName] = useState("");
  const [invType, setInvType] = useState("angel");
  const [firm, setFirm] = useState("");
  const [invCity, setInvCity] = useState("Hyderabad");
  const [ticketMin, setTicketMin] = useState("500000");
  const [ticketMax, setTicketMax] = useState("5000000");
  const [sectors, setSectors] = useState("saas, manufacturing, agritech, healthcare");
  const [thesis, setThesis] = useState("");
  const [invUrl, setInvUrl] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invPhone, setInvPhone] = useState("");
  const [invEmailVer, setInvEmailVer] = useState(false);
  const [invPhoneVer, setInvPhoneVer] = useState(false);
  const [invMsg, setInvMsg] = useState<string | null>(null);

  const refresh = () => {
    const cc = country !== "ALL" ? country : undefined;
    pitchesApi.listPitches({ country: cc }).then((r) => setPitches(r.pitches || [])).catch(() => undefined);
    pitchesApi.listInvestors({ country: cc }).then((r) => setInvestors(r.investors || [])).catch(() => undefined);
  };

  useEffect(() => {
    refresh();
  }, [country]);

  const handleCheckout200 = async () => {
    setPitchMsg(null);
    try {
      const res = await pitchesApi.checkout({
        startup_name: startupName.trim() || "My Startup",
        handle: handle.trim() || undefined,
      });
      setOrderId(res.order.id);
      setPitchMsg(`₹200 Pitch Pass active (${res.order.payment_reference}). Click Publish Pitch to go live!`);
    } catch (e) {
      setPitchMsg(e instanceof Error ? e.message : "Could not complete ₹200 checkout.");
    }
  };

  const handlePublishPitch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderId) return;
    setPitchMsg(null);
    try {
      const res = await pitchesApi.publish({
        pitch_order_id: orderId,
        handle: handle.trim().toLowerCase(),
        display_name: startupName.trim(),
        headline: headline.trim(),
        problem_statement: problem.trim(),
        traction_summary: traction.trim() || undefined,
        raising_amount_label: raising.trim(),
        startup_stage: stage,
        country: country === "ALL" ? "IN" : country,
        city: city.trim(),
        live_url: liveUrl.trim() || undefined,
        pitch_deck_url: deckUrl.trim() || undefined,
        public_email: pitchEmail.trim() || undefined,
        primary_phone: pitchPhone.trim() || undefined,
      });
      setPitchMsg(res.detail);
      setShowPitchForm(false);
      refresh();
    } catch (ex) {
      setPitchMsg(ex instanceof Error ? ex.message : "Could not publish pitch.");
    }
  };

  const handleEnrollInvestor = async (e: React.FormEvent) => {
    e.preventDefault();
    setInvMsg(null);
    try {
      const res = await pitchesApi.enrollInvestor({
        investor_name: invName.trim(),
        investor_type: invType,
        firm_or_fund: firm.trim() || undefined,
        city: invCity.trim(),
        country: country === "ALL" ? "IN" : country,
        ticket_min_inr: Number(ticketMin) || 200000,
        ticket_max_inr: Number(ticketMax) || 5000000,
        preferred_sectors: sectors.split(",").map((s) => s.trim()).filter(Boolean),
        preferred_stages: ["idea", "mvp", "revenue", "seed"],
        thesis_summary: thesis.trim(),
        linkedin_or_fund_url: invUrl.trim() || undefined,
        contact_email: invEmail.trim() || undefined,
        contact_whatsapp: invPhone.trim() || undefined,
      });
      setInvMsg(res.detail);
      setShowInvestorForm(false);
      refresh();
    } catch (ex) {
      setInvMsg(ex instanceof Error ? ex.message : "Enrollment failed.");
    }
  };

  if (mode === "pitches") {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--gold-ink)]">
              <IndianRupee className="h-3.5 w-3.5" /> ₹200 Verified Startup Pitch · 0% Brokerage · Auto-SEO
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              Launch your startup pitch with traction metrics, raising target &amp; pitch deck for just ₹200 (90 days featured + permanent SEO page) so verified Angel Investors &amp; VCs connect directly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowPitchForm(!showPitchForm)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> {showPitchForm ? "Close Startup Pitch" : "Post Startup Pitch (₹200)"}
          </button>
        </div>

        {showPitchForm && (
          <form onSubmit={handlePublishPitch} className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <input required value={startupName} onChange={(e) => setStartupName(e.target.value)} placeholder="Startup Name *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
              <input required value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="Unique handle (e.g. agri-pulse) *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
              <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
              <input required value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="1-line Pitch Headline *" className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
              <select value={stage} onChange={(e) => setStage(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2">
                <option value="idea">Idea / Prototype</option>
                <option value="mvp">Live MVP</option>
                <option value="revenue">Generating Revenue</option>
                <option value="seed">Seed Stage</option>
                <option value="series_a">Series A+</option>
              </select>
              <input required value={raising} onChange={(e) => setRaising(e.target.value)} placeholder="Raising Target (e.g. ₹25L)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
              <input value={traction} onChange={(e) => setTraction(e.target.value)} placeholder="Traction (e.g. 42 paying shops, ₹1.8L MRR)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
              <input value={liveUrl} onChange={(e) => setLiveUrl(e.target.value)} placeholder="Live Demo URL (https://...)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
              <input value={deckUrl} onChange={(e) => setDeckUrl(e.target.value)} placeholder="Pitch Deck URL (optional)" className="sm:col-span-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
            </div>
            <textarea required minLength={10} rows={3} value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="Problem solved, business model & why investors should back you…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
            <ContactOtpVerifyBar
              country={country === "ALL" ? "IN" : country}
              email={pitchEmail}
              phone={pitchPhone}
              onChangeEmail={(v) => { setPitchEmail(v); setPitchEmailVer(false); }}
              onChangePhone={(v) => { setPitchPhone(v); setPitchPhoneVer(false); }}
              emailVerified={pitchEmailVer}
              phoneVerified={pitchPhoneVer}
              onVerified={(ch) => (ch === "email" ? setPitchEmailVer(true) : setPitchPhoneVer(true))}
            />
            <div className="flex flex-wrap items-center gap-3">
              {!orderId ? (
                <button type="button" onClick={handleCheckout200} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--accent-ink)] cursor-pointer">
                  <Sparkles className="h-3.5 w-3.5" /> Pay ₹200 Pitch Pass (UPI / Razorpay)
                </button>
              ) : (
                <button type="submit" className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 font-bold text-white cursor-pointer">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Publish Verified Startup Pitch
                </button>
              )}
              {pitchMsg && <span className="font-semibold text-[var(--gold-ink)]">{pitchMsg}</span>}
            </div>
          </form>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {pitches.map((p) => (
            <article key={p.handle} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-heading text-sm font-bold text-[var(--ink-primary)]">{p.display_name}</h3>
                    <div className="text-[11px] font-semibold text-[var(--brand-gold)] uppercase">
                      {p.startup_stage || "MVP"} · Raising {p.raising_amount_label || "Open"}
                    </div>
                  </div>
                  {p.is_pitch_paid && (
                    <span className="rounded-full bg-[var(--accent-soft)] border border-[var(--border-gold)] px-2 py-0.5 text-[10px] font-bold text-[var(--gold-ink)]">
                      ₹200 Verified
                    </span>
                  )}
                </div>
                {p.headline && <p className="text-xs font-medium text-[var(--ink-secondary)]">{p.headline}</p>}
                {p.traction_summary && <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">Traction: {p.traction_summary}</p>}
                {p.problem_statement && <p className="text-xs text-[var(--ink-muted)] line-clamp-2">{p.problem_statement}</p>}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs">
                <button type="button" onClick={() => navigate(`/u/${p.handle}`)} className="font-semibold text-[var(--brand-gold)] hover:underline inline-flex items-center gap-1 cursor-pointer">
                  Open Pitch <ExternalLink className="h-3 w-3" />
                </button>
                <button type="button" onClick={() => onStartVideoCall(p.display_name, p.handle)} className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-[11px] font-semibold cursor-pointer hover:border-[var(--border-gold)]">
                  <Video className="h-3 w-3 text-[var(--brand-gold)]" /> Pitch Call
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--gold-ink)]">
            <Landmark className="h-3.5 w-3.5" /> Free Angel Investor, Syndicate &amp; VC Enrollment
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            Angels, micro-VCs, incubators &amp; family offices enroll free to discover verified Indian &amp; global startups and connect with zero deal fees.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowInvestorForm(!showInvestorForm)}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 text-xs font-bold text-[var(--accent-ink)] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> {showInvestorForm ? "Close Enrollment" : "Enroll as Angel Investor / VC"}
        </button>
      </div>

      {invMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {invMsg}
        </div>
      )}

      {showInvestorForm && (
        <form onSubmit={handleEnrollInvestor} className="rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-5 space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-3">
            <input required value={invName} onChange={(e) => setInvName(e.target.value)} placeholder="Investor / Angel Name *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
            <select value={invType} onChange={(e) => setInvType(e.target.value)} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2">
              <option value="angel">Angel Investor</option>
              <option value="syndicate">Angel Syndicate</option>
              <option value="vc_fund">Micro-VC / VC Fund</option>
              <option value="incubator">Incubator / Accelerator</option>
              <option value="family_office">Family Office</option>
            </select>
            <input value={firm} onChange={(e) => setFirm(e.target.value)} placeholder="Fund / Network Name (optional)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
            <input required value={invCity} onChange={(e) => setInvCity(e.target.value)} placeholder="City *" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
            <input type="number" value={ticketMin} onChange={(e) => setTicketMin(e.target.value)} placeholder="Min Ticket INR (e.g. 500000)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
            <input type="number" value={ticketMax} onChange={(e) => setTicketMax(e.target.value)} placeholder="Max Ticket INR (e.g. 5000000)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
            <input value={sectors} onChange={(e) => setSectors(e.target.value)} placeholder="Preferred Sectors (saas, d2c, fintech)" className="sm:col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
            <input value={invUrl} onChange={(e) => setInvUrl(e.target.value)} placeholder="LinkedIn / Fund Website URL" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
          </div>
          <ContactOtpVerifyBar
            country={country === "ALL" ? "IN" : country}
            email={invEmail}
            phone={invPhone}
            onChangeEmail={(v) => { setInvEmail(v); setInvEmailVer(false); }}
            onChangePhone={(v) => { setInvPhone(v); setInvPhoneVer(false); }}
            emailVerified={invEmailVer}
            phoneVerified={invPhoneVer}
            onVerified={(ch) => (ch === "email" ? setInvEmailVer(true) : setInvPhoneVer(true))}
          />
          <textarea required minLength={10} rows={3} value={thesis} onChange={(e) => setThesis(e.target.value)} placeholder="Investment thesis, sectors & founder criteria…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2" />
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-5 py-2 font-bold text-[var(--accent-ink)] cursor-pointer">
            <Rocket className="h-3.5 w-3.5" /> Submit Investor Profile (Free)
          </button>
        </form>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {investors.map((inv) => (
          <article key={inv.id} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-2.5 flex flex-col justify-between">
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-heading text-sm font-bold text-[var(--ink-primary)]">{inv.investor_name}</h3>
                  <p className="text-[11px] font-semibold text-[var(--brand-gold)] uppercase">
                    {inv.investor_type.replace("_", " ")} {inv.firm_or_fund ? `· ${inv.firm_or_fund}` : ""}
                  </p>
                </div>
                {inv.verification_status === "verified" && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" /> Verified
                  </span>
                )}
              </div>
              <div className="text-[11px] text-[var(--ink-secondary)] font-mono">
                Ticket: ₹{(inv.ticket_min_inr / 100000).toFixed(1)}L – ₹{(inv.ticket_max_inr / 100000).toFixed(1)}L · {inv.city}, {inv.country}
              </div>
              <p className="text-xs text-[var(--ink-muted)] line-clamp-3">{inv.thesis_summary}</p>
              {inv.preferred_sectors?.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {inv.preferred_sectors.slice(0, 5).map((s) => (
                    <span key={s} className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] uppercase">
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-2.5 text-xs">
              <span className="inline-flex items-center gap-1 text-[var(--ink-muted)]">
                <Briefcase className="h-3 w-3 text-[var(--brand-gold)]" /> Direct Deal Flow
              </span>
              {inv.linkedin_or_fund_url && (
                <a href={inv.linkedin_or_fund_url} target="_blank" rel="noreferrer" className="font-semibold text-[var(--brand-gold)] hover:underline inline-flex items-center gap-1">
                  Profile <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
