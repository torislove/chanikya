import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { MapPin, Plus, ShieldCheck, X } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { JobItem, JobLane } from "../types";
import { formatCountry } from "../components/Badges";
import { JobLaneSvg } from "../components/PillarIcons";
import { OpenBountiesPanel } from "../components/jobs/OpenBountiesPanel";
import { CategoryCascader } from "../components/listing/CategoryCascader";

const LANE_META: Array<{ id: "" | JobLane; title: string; subtitle: string }> = [
  { id: "", title: "All Business Jobs", subtitle: "Every open role" },
  { id: "trades", title: "Local & Skilled Trades", subtitle: "Workshops, clinics, stores" },
  { id: "pro", title: "Tech & Pro", subtitle: "Engineers, finance, remote" },
  { id: "student", title: "Entry-Level & Apprentices", subtitle: "Trainees & junior roles" },
];

const JOB_TYPES = [
  ["", "All types"],
  ["full_time", "Full time"],
  ["part_time", "Part time"],
  ["contract", "Contract"],
  ["internship", "Internship"],
  ["gig", "Gig / one-off"],
];

function salaryLabel(job: JobItem) {
  if (!job.salary_min) return "Pay not stated";
  const max = job.salary_max ? `–${Number(job.salary_max).toLocaleString()}` : "+";
  return `${job.salary_currency || ""} ${Number(job.salary_min).toLocaleString()}${max} / ${job.salary_period || ""}`;
}

export function JobsPage() {
  const { t } = useTranslation();
  const { activeTab, country, navigate } = useAppState();
  const initialQ = new URLSearchParams(activeTab.route.split("?")[1] || "").get("q") || "";
  const [boardTab, setBoardTab] = useState<"jobs" | "bounties">("jobs");
  const [lane, setLane] = useState<"" | JobLane>("");
  const [q, setQ] = useState(initialQ);
  const [filterCountry, setFilterCountry] = useState(country !== "ALL" ? country : "");
  const [city, setCity] = useState("");
  const [jobType, setJobType] = useState("");
  const [remote, setRemote] = useState(false);

  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<JobItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPostModal, setShowPostModal] = useState(false);
  const [jobCategory, setJobCategory] = useState("");
  const [postResult, setPostResult] = useState<string | null>(null);
  const [postError, setPostError] = useState<string | null>(null);
  const [applyStatus, setApplyStatus] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.listJobs({
        q: q.trim() || undefined,
        country: filterCountry.trim().toUpperCase() || undefined,
        city: city.trim() || undefined,
        job_type: jobType || undefined,
        lane: lane || undefined,
        remote: remote ? true : undefined,
        limit: 30,
      });
      setJobs(res.jobs);
      setTotal(res.total);
      setSelected((prev) => res.jobs.find((j) => j.id === prev?.id) || res.jobs[0] || null);
    } finally {
      setLoading(false);
    }
  }, [q, filterCountry, city, jobType, lane, remote]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const submitPost = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPostError(null);
    setPostResult(null);
    const fd = new FormData(e.currentTarget);
    const num = (v: FormDataEntryValue | null) => (String(v || "").trim() ? Number(v) : null);
    try {
      const res = await api.createJob({
        title: String(fd.get("title") || "").trim(),
        employer_name: String(fd.get("employer_name") || "").trim(),
        country: String(fd.get("country") || "").trim().toUpperCase(),
        city: String(fd.get("city") || "").trim() || null,
        category_id: String(fd.get("category_id") || "").trim() || null,
        job_type: String(fd.get("job_type") || "full_time"),
        is_remote: fd.get("is_remote") === "on",
        salary_min: num(fd.get("salary_min")),
        salary_max: num(fd.get("salary_max")),
        salary_currency: String(fd.get("salary_currency") || "").trim().toUpperCase() || null,
        salary_period: String(fd.get("salary_period") || "") || null,
        description: String(fd.get("description") || "").trim(),
        apply_channel: String(fd.get("apply_channel") || "in_app"),
        apply_value: String(fd.get("apply_value") || "").trim() || null,
      });
      setPostResult(res.detail);
      e.currentTarget.reset();
      loadJobs();
    } catch (err) {
      setPostError(err instanceof Error ? err.message : "Could not post job");
    }
  };

  const submitApply = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selected) return;
    setApplyStatus(null);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await api.applyJob(selected.id, {
        applicant_name: String(fd.get("applicant_name") || "").trim(),
        contact: String(fd.get("contact") || "").trim(),
        portfolio_url: String(fd.get("portfolio_url") || "").trim() || null,
        message: String(fd.get("message") || "").trim(),
      });
      setApplyStatus(res.detail);
      e.currentTarget.reset();
    } catch (err) {
      setApplyStatus(err instanceof Error ? err.message : "Failed to apply");
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-gold)]">
            Jobs &amp; Internships
          </div>
          <h1 className="mt-1 font-heading text-2xl font-bold">
            {t("jobs_hero_title", "Local Jobs & Skilled Openings (0% Fee)")}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[var(--border-gold)] bg-[var(--bg-panel)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setBoardTab("jobs")}
              className={`rounded-full px-3.5 py-1.5 font-semibold cursor-pointer ${boardTab === "jobs" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--ink-secondary)]"}`}
            >
              Direct Jobs
            </button>
            <button
              type="button"
              onClick={() => setBoardTab("bounties")}
              className={`rounded-full px-3.5 py-1.5 font-semibold cursor-pointer ${boardTab === "bounties" ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "text-[var(--ink-secondary)]"}`}
            >
              Open Bounties &amp; Vendor RFPs
            </button>
          </div>
          {boardTab === "jobs" && (
            <button
              type="button"
              onClick={() => setShowPostModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Post a Role (Free)
            </button>
          )}
        </div>
      </div>

      {boardTab === "bounties" ? (
        <OpenBountiesPanel onNavigate={navigate} />
      ) : (
        <>

      {/* 3 Unmistakable Career Lane Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {LANE_META.map((item) => {
          const active = lane === item.id;
          return (
            <button
              key={item.id || "all"}
              type="button"
              onClick={() => setLane(item.id)}
              className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                active
                  ? "border-[var(--border-gold)] bg-[var(--accent-soft)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)]"
              }`}
            >
              <span className="mt-0.5 text-[var(--brand-gold)]">
                {item.id ? <JobLaneSvg lane={item.id} className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
              </span>
              <div>
                <div className="text-xs font-semibold text-[var(--ink-primary)]">{item.title}</div>
                <div className="text-[11px] text-[var(--ink-muted)]">{item.subtitle}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadJobs();
        }}
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Role, skill or employer…"
          className="col-span-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
        />
        <input
          value={filterCountry}
          maxLength={2}
          onChange={(e) => setFilterCountry(e.target.value.toUpperCase())}
          placeholder="Country (IN)"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs uppercase"
        />
        <input
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="City"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs"
        />
        <select
          value={jobType}
          onChange={(e) => setJobType(e.target.value)}
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs"
        >
          {JOB_TYPES.map(([id, label]) => (
            <option key={id} value={id}>{label}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 px-2 text-xs text-[var(--ink-secondary)] cursor-pointer">
          <input type="checkbox" checked={remote} onChange={(e) => setRemote(e.target.checked)} className="accent-[var(--accent)]" />
          Remote only
        </label>
      </form>

      <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
        <ShieldCheck className="h-4 w-4 text-[var(--ok)]" />
        <span>{total} open roles · Fee-to-apply &amp; MLM schemes are rejected automatically.</span>
      </div>

      {/* 2-Pane Split List + Detail */}
      <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-2.5">
          {loading && !jobs.length && <p className="text-xs text-[var(--ink-muted)]">Loading jobs…</p>}
          {!loading && jobs.length === 0 && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-8 text-center text-xs text-[var(--ink-muted)]">
              No live jobs in this lane yet. Click <strong>Post a Role (Free)</strong> — takes 60 seconds.
            </div>
          )}
          {jobs.map((job) => {
            const active = selected?.id === job.id;
            const jobLane = (job.lane || "trades") as JobLane;
            const laneColor = "text-[var(--brand-gold)] border-[var(--border-gold)]";
            const laneLabel = jobLane === "student" ? "Entry / Apprentice" : jobLane === "pro" ? "Pro / Remote" : "Local & Trade";

            return (
              <button
                key={job.id}
                type="button"
                onClick={() => {
                  setSelected(job);
                  setApplyStatus(null);
                }}
                className={`w-full rounded-2xl border p-4 text-left transition cursor-pointer space-y-1.5 ${
                  active
                    ? "border-[var(--border-gold)] bg-[var(--bg-elevated)]/80"
                    : "border-[var(--border-subtle)] bg-[var(--bg-panel)] hover:border-[var(--border-strong)]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold text-[var(--ink-primary)]">{job.title}</div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${laneColor}`}>
                      <JobLaneSvg lane={jobLane} className="h-3 w-3" /> {laneLabel}
                    </span>
                    <span className="rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--ok)]">
                      {job.verification_state.replaceAll("_", " ")}
                    </span>
                  </div>
                </div>
                <div className="text-xs text-[var(--ink-secondary)]">
                  {job.employer_name} · {job.is_remote ? "Remote" : [job.city, formatCountry(job.country)].filter(Boolean).join(", ")}
                </div>
                <div className="flex flex-wrap gap-2 pt-1 font-mono-tabular text-[11px] text-[var(--ink-muted)]">
                  <span>{salaryLabel(job)}</span>
                  <span>· {job.job_type.replaceAll("_", " ")}</span>
                </div>
              </button>
            );
          })}
        </div>

        {selected && (
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4 h-fit lg:sticky lg:top-4">
            <div>
              <h2 className="text-lg font-semibold">{selected.title}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--ink-secondary)]">
                <MapPin className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                {selected.employer_name} · {selected.is_remote ? "Remote" : [selected.city, formatCountry(selected.country)].filter(Boolean).join(", ")}
              </p>
              <div className="mt-2 font-mono-tabular text-xs text-[var(--accent)]">{salaryLabel(selected)}</div>
            </div>

            <p className="whitespace-pre-line text-xs text-[var(--ink-secondary)]">{selected.description}</p>

            {selected.apply_channel === "in_app" ? (
              <form onSubmit={submitApply} className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="text-xs font-semibold">Apply directly (no account needed)</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input name="applicant_name" required minLength={2} placeholder="Your name" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs" />
                  <input name="contact" required minLength={5} placeholder="Phone or email" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs" />
                </div>
                <input name="portfolio_url" placeholder="Showcase / Portfolio URL (https://… optional)" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs" />
                <textarea name="message" required minLength={10} rows={3} placeholder="Relevant skills or projects…" className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-xs" />
                <button type="submit" className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
                  Send Application
                </button>
                {applyStatus && <div className="rounded-xl border border-[var(--border-gold)] bg-[var(--accent-soft)] p-2.5 text-xs">{applyStatus}</div>}
              </form>
            ) : (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
                Apply via <strong className="uppercase">{selected.apply_channel}</strong>: <span className="font-mono-tabular">{selected.apply_value}</span>
              </div>
            )}
          </section>
        )}
      </div>

      {showPostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onClick={() => setShowPostModal(false)}>
          <div onClick={(e) => e.stopPropagation()} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--border-gold)] bg-[var(--bg-panel)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Post a Free Role (Expires in 30 days)</h2>
              <button type="button" onClick={() => setShowPostModal(false)} className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--bg-hover)] cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={submitPost} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input name="title" required minLength={3} placeholder="Role title (e.g. Summer Intern / CNC Operator)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
                <input name="employer_name" required minLength={2} placeholder="Employer name" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
                <input name="country" required maxLength={2} defaultValue={filterCountry || "IN"} placeholder="Country (IN)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs uppercase" />
                <input name="city" placeholder="City" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
                <select name="job_type" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                  {JOB_TYPES.slice(1).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
                <div className="sm:col-span-2 space-y-1">
                  <input type="hidden" name="category_id" value={jobCategory} />
                  <CategoryCascader
                    compact
                    country={filterCountry || "IN"}
                    value={jobCategory}
                    onChange={(val) => setJobCategory(val)}
                    placeholder="Role category / trade (e.g. CNC Operator, Nursing Staff, React Dev)…"
                  />
                </div>
                <input name="salary_min" type="number" min={0} placeholder="Salary min" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
                <input name="salary_max" type="number" min={0} placeholder="Salary max" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
                <input name="salary_currency" maxLength={3} placeholder="Currency (INR, USD)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs uppercase" />
                <select name="salary_period" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                  <option value="month">per month</option>
                  <option value="year">per year</option>
                  <option value="day">per day</option>
                  <option value="hour">per hour</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-[var(--ink-secondary)]">
                <input type="checkbox" name="is_remote" className="accent-[var(--accent)]" /> Remote role
              </label>
              <textarea name="description" required minLength={20} rows={4} placeholder="Actual duties, hours, experience needed. Never ask for application fees or PAN/Aadhaar/SSN." className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              <div className="grid gap-3 sm:grid-cols-2">
                <select name="apply_channel" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs">
                  <option value="in_app">In-app (recommended)</option>
                  <option value="email">Email</option>
                  <option value="whatsapp">WhatsApp (+91…)</option>
                  <option value="link">External HTTPS link</option>
                </select>
                <input name="apply_value" placeholder="Destination (if not in-app)" className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs" />
              </div>
              {postError && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-2.5 text-xs text-[var(--bad)]">{postError}</div>}
              {postResult && <div className="rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] p-2.5 text-xs text-[var(--ok)]">{postResult}</div>}
              <button type="submit" className="rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] cursor-pointer">
                Publish Role
              </button>
            </form>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
