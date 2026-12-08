import { useEffect, useState } from "react";
import { Bot, CheckCircle2, Clock, ExternalLink, FileCheck2, Globe2, Loader2, RefreshCw, ShieldAlert, ShieldCheck, Sparkles, UserCheck } from "lucide-react";
import { adminFetch } from "../api/adminClient";

interface ProofItem {
  id: string;
  proof_type: string;
  title: string;
  issuing_authority?: string | null;
  reference_number?: string | null;
  file_url?: string | null;
  verification_status: string;
  notes?: string | null;
}

interface VerificationItem {
  id: string;
  slug: string;
  trade_name: string;
  legal_name?: string | null;
  entity_archetype: string;
  category: string;
  country: string;
  city: string;
  phone?: string | null;
  email?: string | null;
  external_website?: string | null;
  registry_authority?: string | null;
  registry_id?: string | null;
  phone_verified: boolean;
  email_verified: boolean;
  verification_level: string;
  sabha_membership_status?: "pending" | "approved" | "rejected";
  membership_applied_at?: string | null;
  membership_review_note?: string | null;
  country_verification: Record<string, string>;
  extended_details: Record<string, unknown>;
  auto_verified_summary?: {
    score?: number;
    recommended_level?: string;
    audit_summary?: string;
    issues?: string[];
    website?: { checked?: boolean; reachable?: boolean; status_code?: number; https?: boolean; name_match?: boolean; extracted_legal_ids?: Array<{ label: string; value: string }> };
    legal_checks?: Array<{ authority: string; value: string; valid: boolean; detail: string }>;
    proof_checks?: Array<{ title: string; valid: boolean; detail: string }>;
    ai_audit?: {
      ai_engine?: string;
      genuineness_score?: number;
      government_record_match?: string;
      recommended_decision?: string;
      reasoning_bullets?: string[];
      flags?: string[];
    };
  };
  proofs: ProofItem[];
}

export function VerificationLegalPanel({ serverUrl }: { serverUrl: string }) {
  const [items, setItems] = useState<VerificationItem[]>([]);
  const [countryFilter, setCountryFilter] = useState("");
  const [archetypeFilter, setArchetypeFilter] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [membershipFilter, setMembershipFilter] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ limit: "40" });
    if (countryFilter) params.set("country", countryFilter);
    if (archetypeFilter) params.set("archetype", archetypeFilter);
    if (levelFilter) params.set("level", levelFilter);
    if (membershipFilter) params.set("membership_status", membershipFilter);
    if (q.trim()) params.set("q", q.trim());
    try {
      const res = await adminFetch<{ items: VerificationItem[] }>(serverUrl, `/api/v1/admin/verifications?${params.toString()}`);
      setItems(res.items || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load verification queue.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadQueue();
  }, [serverUrl, countryFilter, archetypeFilter, levelFilter, membershipFilter]);

  const applyMembershipDecision = async (profileId: string, decision: "approved" | "rejected") => {
    setBusyId(profileId);
    setError(null);
    const note =
      decision === "rejected"
        ? "Please attach valid business registration or work proof to activate Chanikya Sabha posting."
        : "Welcome to Chanikya! Free Membership & Sabha posting approved.";
    try {
      await adminFetch(serverUrl, `/api/v1/admin/verifications/${encodeURIComponent(profileId)}/membership`, {
        method: "POST",
        body: JSON.stringify({ decision, note }),
      });
      setNotice(`Membership ${decision} (<2h SLA queue updated & Zoho email sent if configured).`);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update membership status.");
    } finally {
      setBusyId(null);
    }
  };

  const runAutoVerify = async (profileId: string) => {
    setBusyId(profileId);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch<{ applied: boolean; result: { trade_name: string; score: number; recommended_level: string; audit_summary: string } }>(
        serverUrl,
        `/api/v1/admin/verifications/${encodeURIComponent(profileId)}/auto-verify`,
        { method: "POST", body: JSON.stringify({ apply: true }) },
      );
      setNotice(`${res.result.trade_name}: ${res.result.audit_summary}`);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Auto-verification failed.");
    } finally {
      setBusyId(null);
    }
  };

  const runAiAudit = async (profileId: string) => {
    setBusyId(profileId);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch<{
        ai_audit: {
          ai_engine: string;
          genuineness_score: number;
          government_record_match: string;
          recommended_decision: string;
        };
      }>(serverUrl, `/api/v1/admin/verifications/${encodeURIComponent(profileId)}/ai-audit`, { method: "POST" });
      setNotice(
        `AI Audit (${res.ai_audit.ai_engine}): Genuineness ${res.ai_audit.genuineness_score}/100 · ${res.ai_audit.government_record_match} (${res.ai_audit.recommended_decision})`,
      );
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI genuineness audit failed.");
    } finally {
      setBusyId(null);
    }
  };

  const runBatchVerify = async () => {
    setBatchBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch<{ processed: number }>(serverUrl, "/api/v1/admin/verifications/batch-auto-verify?limit=15", {
        method: "POST",
      });
      setNotice(`Automated web & country registry verification completed across ${res.processed} listings.`);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Batch auto-verification failed.");
    } finally {
      setBatchBusy(false);
    }
  };

  const applyManual = async (profileId: string, verification_level: string, proof_status: string) => {
    setBusyId(profileId);
    setError(null);
    try {
      await adminFetch(serverUrl, `/api/v1/admin/verifications/${encodeURIComponent(profileId)}/decision`, {
        method: "POST",
        body: JSON.stringify({ verification_level, proof_status, note: `Admin decision: ${verification_level}` }),
      });
      setNotice(`Updated verification to ${verification_level} (${proof_status}).`);
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Manual update failed.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-amber-500" /> Global Legal, Website &amp; Individual Work-Proof Verifier
          </h2>
          <p className="text-xs text-slate-500">
            Automatically inspects live external websites, country registries (IN GSTIN/CIN/DCI, US NPPES NPI/EIN, UK CRN, AU ABN checksum, AE TRN, FR Luhn, GLEIF LEI), and individual work proofs across all countries.
          </p>
        </div>
        <button
          type="button"
          onClick={runBatchVerify}
          disabled={batchBusy}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-amber-400 hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
        >
          {batchBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
          Auto-Verify All Pending
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 text-xs">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && loadQueue()}
          placeholder="Search business, doctor, city…"
          className="flex-1 min-w-[200px] rounded-xl border border-slate-200 px-3 py-1.5"
        />
        <select value={countryFilter} onChange={(e) => setCountryFilter(e.target.value)} className="rounded-xl border border-slate-200 px-2.5 py-1.5">
          <option value="">All Countries</option>
          {["IN", "US", "GB", "AU", "AE", "CA", "DE", "FR", "SG", "NZ", "IE"].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select value={archetypeFilter} onChange={(e) => setArchetypeFilter(e.target.value)} className="rounded-xl border border-slate-200 px-2.5 py-1.5">
          <option value="">All Entities</option>
          <option value="freelancer_pro">Individuals / Doctors</option>
          <option value="business">Businesses / Clinics</option>
          <option value="branch">Branches</option>
        </select>
        <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} className="rounded-xl border border-slate-200 px-2.5 py-1.5">
          <option value="">All Trust Levels</option>
          <option value="self_listed">Pending (self_listed)</option>
          <option value="contact_verified">Contact Verified</option>
          <option value="registry_verified">Registry Verified</option>
        </select>
        <select value={membershipFilter} onChange={(e) => setMembershipFilter(e.target.value)} className="rounded-xl border border-amber-300 bg-amber-50/60 px-2.5 py-1.5 font-semibold text-amber-900">
          <option value="">All Memberships</option>
          <option value="pending">Pending Review (&lt;2h SLA)</option>
          <option value="approved">Approved Members</option>
          <option value="rejected">Changes Requested</option>
        </select>
        <button type="button" onClick={loadQueue} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold hover:bg-slate-50 cursor-pointer">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">{notice}</div>}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">{error}</div>}

      <div className="space-y-3">
        {items.map((item) => {
          const sum = item.auto_verified_summary;
          return (
            <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{item.trade_name}</span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700">{item.country}</span>
                    {item.entity_archetype === "freelancer_pro" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                        <UserCheck className="h-3 w-3" /> Individual Work Proof
                      </span>
                    )}
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${item.verification_level === "registry_verified" ? "bg-emerald-50 text-emerald-700" : item.verification_level === "contact_verified" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
                      {item.verification_level}
                    </span>
                    {(() => {
                      const st = item.sabha_membership_status || "approved";
                      const appliedMs = item.membership_applied_at ? Date.parse(item.membership_applied_at) : NaN;
                      const minsLeft = Number.isFinite(appliedMs)
                        ? Math.max(0, Math.round(120 - (Date.now() - appliedMs) / 60_000))
                        : 120;
                      if (st === "pending") {
                        return (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                            <Clock className="h-3 w-3" /> Pending Review · {minsLeft}m left in 2h SLA
                          </span>
                        );
                      }
                      if (st === "rejected") {
                        return (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                            Membership Rejected
                          </span>
                        );
                      }
                      return (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          Sabha Member Active
                        </span>
                      );
                    })()}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {item.category} · {item.city}, {item.country} · Slug: <code>/b/{item.slug}</code>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-600">
                    {item.registry_id && <span>Reg ({item.registry_authority || item.country}): <strong>{item.registry_id}</strong></span>}
                    {item.external_website && (
                      <a href={item.external_website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-amber-700 hover:underline">
                        <Globe2 className="h-3 w-3" /> {item.external_website} <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                    <span>{item.proofs.length} Proof(s)</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => runAutoVerify(item.id)}
                    disabled={busyId === item.id}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 cursor-pointer"
                  >
                    {busyId === item.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    Auto-Verify Websites &amp; Legal
                  </button>
                  <button
                    type="button"
                    onClick={() => runAiAudit(item.id)}
                    disabled={busyId === item.id}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                  >
                    <Bot className="h-3.5 w-3.5" /> AI Genuineness Audit (Govt &amp; Proofs)
                  </button>
                  {item.sabha_membership_status !== "approved" ? (
                    <button
                      type="button"
                      onClick={() => applyMembershipDecision(item.id, "approved")}
                      disabled={busyId === item.id}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve (&lt;2h SLA)
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => applyMembershipDecision(item.id, "rejected")}
                      disabled={busyId === item.id}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      Pause Sabha Post
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => applyManual(item.id, "registry_verified", "verified")}
                    className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve Legal
                  </button>
                  <button
                    type="button"
                    onClick={() => applyManual(item.id, "self_listed", "needs_update")}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" /> Flag Update
                  </button>
                </div>
              </div>

              {item.proofs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {item.proofs.map((pr) => (
                    <span key={pr.id} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700">
                      <FileCheck2 className="h-3 w-3 text-amber-600" />
                      <strong>{pr.title}</strong>
                      {pr.reference_number && <span>· {pr.reference_number}</span>}
                      <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">{pr.verification_status}</span>
                    </span>
                  ))}
                </div>
              )}

              {sum && sum.audit_summary && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs space-y-1.5">
                  <div className="font-semibold text-slate-900">
                    Audit Score: {sum.score ?? 0}/100 · Recommended: <code>{sum.recommended_level}</code> — {sum.audit_summary}
                  </div>
                  {sum.website && sum.website.checked && (
                    <div className="text-slate-700">
                      Website Check: {sum.website.reachable ? `HTTP ${sum.website.status_code} (${sum.website.https ? "HTTPS" : "HTTP"}) · Name Match: ${sum.website.name_match ? "Yes" : "No"}` : "Unreachable"}
                      {sum.website.extracted_legal_ids && sum.website.extracted_legal_ids.length > 0 && (
                        <span> · Found on site: {sum.website.extracted_legal_ids.map((x) => `${x.label}=${x.value}`).join(", ")}</span>
                      )}
                    </div>
                  )}
                  {sum.legal_checks && sum.legal_checks.length > 0 && (
                    <div className="text-slate-700">
                      Legal Registries: {sum.legal_checks.map((c) => `${c.authority}: ${c.valid ? "PASS" : "FAIL"} (${c.detail})`).join(" | ")}
                    </div>
                  )}
                  {sum.issues && sum.issues.length > 0 && (
                    <div className="text-red-700 font-medium">Issues: {sum.issues.join(" · ")}</div>
                  )}
                  {sum.ai_audit && (
                    <div className="mt-2 rounded-lg border border-slate-200 bg-white p-2.5 space-y-1 text-slate-700">
                      <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
                        <Bot className="h-3.5 w-3.5 text-amber-600" />
                        <span>Genuineness Score: {sum.ai_audit.genuineness_score ?? 0}/100</span>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono">{sum.ai_audit.ai_engine}</span>
                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">{sum.ai_audit.government_record_match}</span>
                      </div>
                      {sum.ai_audit.reasoning_bullets && sum.ai_audit.reasoning_bullets.length > 0 && (
                        <ul className="list-disc pl-5 text-[11px] space-y-0.5">
                          {sum.ai_audit.reasoning_bullets.map((b, idx) => (
                            <li key={idx}>{b}</li>
                          ))}
                        </ul>
                      )}
                      {sum.ai_audit.flags && sum.ai_audit.flags.length > 0 && (
                        <div className="text-[11px] font-medium text-red-700">Flags: {sum.ai_audit.flags.join(" · ")}</div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
