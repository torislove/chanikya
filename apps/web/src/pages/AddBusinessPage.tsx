import React, { useEffect, useMemo, useState } from "react";
import { Building2, CheckCircle2, ShieldAlert } from "lucide-react";
import { api } from "../api/client";
import { useAppState } from "../context/AppStateContext";
import type { CategoryItem } from "../types";

export function AddBusinessPage() {
  const { activeTab, country: defaultCountry } = useAppState();
  const params = useMemo(() => new URLSearchParams(activeTab.route.split("?")[1] || ""), [activeTab.route]);

  const [name, setName] = useState(params.get("name") || "");
  const [kind, setKind] = useState<"business" | "practitioner" | "branch">("business");
  const [country, setCountry] = useState(params.get("country") || (defaultCountry === "ALL" ? "IN" : defaultCountry));
  const [city, setCity] = useState("");
  const [catQuery, setCatQuery] = useState("");
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [about, setAbout] = useState("");
  const [contactType, setContactType] = useState("phone");
  const [contactValue, setContactValue] = useState("");
  const [attested, setAttested] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ id: string; state: string; detail: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const businessId = params.get("business_id");

  useEffect(() => {
    api.categories({ q: catQuery || undefined, country }).then((res) => setCategories(res.categories)).catch(() => undefined);
  }, [catQuery, country]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        name: name.trim(),
        kind,
        country: country.trim().toUpperCase(),
        city: city.trim() || null,
        category_id: categoryId.trim() || catQuery.trim() || null,
        about: about.trim() || null,
        owner_attested: attested,
        contacts: contactValue.trim() ? [{ type: contactType, value: contactValue.trim() }] : [],
      };
      if (businessId) payload.business_id = businessId;
      const res = await api.submitBusiness(payload);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 space-y-5">
      <div>
        <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
          <Building2 className="h-4 w-4" /> Self-Serve Listing &amp; Claim
        </div>
        <h1 className="mt-1 text-xl font-semibold">
          {businessId ? "Claim & correct existing listing" : "Add your business or freelance practice"}
        </h1>
        <p className="mt-1 text-xs text-[var(--ink-secondary)]">
          Under 3 minutes, free forever. Works in every category worldwide.
        </p>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--border-gold)] bg-[var(--warn-soft)] p-3.5 text-xs text-[var(--ink-primary)]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[var(--warn)]" />
        <span>
          Never enter PAN, Aadhaar, SSN, TFN, Emirates ID, passport, or bank details. They are refused by the API and database triggers.
        </span>
      </div>

      <form onSubmit={submit} className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5 space-y-4">
        {/* Entity Kind */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["business", "Business / Shop"],
              ["practitioner", "Freelancer / Pro"],
              ["branch", "Branch"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setKind(id)}
              className={`rounded-xl border py-2 text-xs font-semibold cursor-pointer transition ${
                kind === id
                  ? "border-[var(--border-gold)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border-subtle)] text-[var(--ink-secondary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs text-[var(--ink-secondary)]">
            <span>Business or practitioner name *</span>
            <input
              required
              minLength={2}
              maxLength={200}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Precision CNC Works"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--ink-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs text-[var(--ink-secondary)]">
            <span>ISO Country (worldwide) *</span>
            <input
              required
              maxLength={2}
              value={country}
              onChange={(e) => setCountry(e.target.value.toUpperCase())}
              placeholder="IN, US, GB, AU, AE…"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs uppercase text-[var(--ink-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs text-[var(--ink-secondary)]">
            <span>{kind === "practitioner" ? "Service city / area" : "City"}</span>
            <input
              maxLength={80}
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Bengaluru"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--ink-primary)]"
            />
          </label>

          <label className="space-y-1 text-xs text-[var(--ink-secondary)]">
            <span>Filter or type any category</span>
            <input
              value={catQuery}
              onChange={(e) => setCatQuery(e.target.value)}
              placeholder="Search kirana, CNC, dentist, CA, or custom…"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--ink-primary)]"
            />
          </label>
        </div>

        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Matching canonical categories ({categories.length}) — or leave blank to keep your typed category</span>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--ink-primary)]"
          >
            <option value="">Use typed category ({catQuery || "custom"})</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.sector})
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Owner-written summary</span>
          <textarea
            rows={3}
            maxLength={2000}
            value={about}
            onChange={(e) => setAbout(e.target.value)}
            placeholder="What you supply, capabilities, MOQ, or service areas. Never copy third-party text."
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--ink-primary)]"
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs text-[var(--ink-secondary)]">
            <span>Primary contact type</span>
            <select
              value={contactType}
              onChange={(e) => setContactType(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--ink-primary)]"
            >
              <option value="phone">Phone</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Corporate Email</option>
              <option value="website">Website</option>
            </select>
          </label>

          <label className="space-y-1 text-xs text-[var(--ink-secondary)]">
            <span>Contact value</span>
            <input
              value={contactValue}
              onChange={(e) => setContactValue(e.target.value)}
              placeholder="+91 98800 11223"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--ink-primary)]"
            />
          </label>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[var(--ink-primary)] cursor-pointer">
          <input
            type="checkbox"
            required
            checked={attested}
            onChange={(e) => setAttested(e.target.checked)}
            className="mt-0.5 accent-[var(--accent)]"
          />
          <span>I own or manage this business/practice, and these facts are accurate.</span>
        </label>

        {error && <div className="rounded-xl border border-[var(--bad)] bg-[var(--bad-soft)] p-3 text-xs text-[var(--bad)]">{error}</div>}
        {result && (
          <div className="flex items-start gap-2 rounded-xl border border-[var(--ok)] bg-[var(--ok-soft)] p-3 text-xs text-[var(--ok)]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Submitted.</strong> Ref <code className="font-mono-tabular">{result.id.slice(0, 8)}</code> · state{" "}
              <code className="font-mono-tabular">{result.state}</code>. {result.detail}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-ink)] disabled:opacity-50 cursor-pointer"
        >
          {submitting ? "Submitting…" : "Submit for Review"}
        </button>
      </form>
    </div>
  );
}
