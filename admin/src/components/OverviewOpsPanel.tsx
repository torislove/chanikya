import { useEffect, useState } from "react";
import { Activity, Globe, Loader2, Radio, RefreshCw, Send } from "lucide-react";
import { adminFetch } from "../api/adminClient";

interface AdminOverview {
  records: {
    verified_records: number;
    directory_listed: number;
    seeded_records: number;
    total_directory: number;
  };
  search: { indexedDocuments: number; meilisearchConfigured: boolean };
  cache: { backend: string };
  sabha: { totalPosts: number; totalGroups: number; totalBounties: number };
  subdomains: { reservedCount: number; reservedSlugs: string[]; claimedSubdomains: number };
  backup: { r2BackupConfigured: boolean; schedule: string };
  platform?: {
    accountsTotal: number;
    vartaTotal: number;
    pendingMemberships: number;
    openInquiries: number;
    downloadsTotal: number;
    downloadHitsTotal: number;
    jobsTotal: number;
    showcaseTotal: number;
    categoriesTotal: number;
    umbrellasTotal: number;
  };
  auditLogs?: Array<{
    id: string;
    admin_email: string;
    action: string;
    target_type: string;
    target_id?: string | null;
    created_at: string;
  }>;
}

export function OverviewOpsPanel({ serverUrl }: { serverUrl: string }) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ingestJson, setIngestJson] = useState(
    JSON.stringify(
      {
        name: "Deccan Precision Roasters",
        category: "Specialty Coffee",
        city: "Bengaluru",
        country_code: "IN",
        address: "100 Feet Road, Indiranagar",
        phone: "+919845012345",
        source_channel: "admin_import",
      },
      null,
      2,
    ),
  );
  const [ingestResult, setIngestResult] = useState<string | null>(null);
  const [warmQuery, setWarmQuery] = useState("paint shops in chilakaluripet");
  const [warmCountry, setWarmCountry] = useState("IN");
  const [warming, setWarming] = useState(false);
  const [warmResult, setWarmResult] = useState<string | null>(null);
  const [r2Busy, setR2Busy] = useState(false);
  const [r2Msg, setR2Msg] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminFetch<AdminOverview>(serverUrl, "/api/v1/admin/overview");
      setOverview(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load overview.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, [serverUrl]);

  const submitIngest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIngestResult(null);
    setError(null);
    try {
      const payload = JSON.parse(ingestJson) as Record<string, unknown>;
      const res = await adminFetch<{ id: string; state: string; country: string }>(serverUrl, "/api/v1/admin/ingest", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setIngestResult(`Queued record ${res.id} (${res.country}) -> ${res.state}`);
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ingest failed.");
    }
  };

  const submitWarmup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!warmQuery.trim()) return;
    setWarming(true);
    setWarmResult(null);
    setError(null);
    try {
      const res = await adminFetch<{ query: string; country: string; fetched: number; saved: number }>(
        serverUrl,
        "/api/v1/admin/discovery/warm",
        {
          method: "POST",
          body: JSON.stringify({ query: warmQuery.trim(), country: warmCountry.trim().toUpperCase() || "IN" }),
        },
      );
      setWarmResult(`Server warmed "${res.query}" (${res.country}): fetched ${res.fetched} cards, persisted ${res.saved} to Postgres.`);
      void loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Discovery warmup failed.");
    } finally {
      setWarming(false);
    }
  };

  const triggerR2LeadsBackup = async () => {
    setR2Busy(true);
    setR2Msg(null);
    setError(null);
    try {
      const res = await adminFetch<{
        destination: string;
        object_key: string;
        bytes_compressed: number;
        counts?: { store_inquiries: number; contact_inquiries: number; startup_pitch_orders: number };
        detail?: string;
      }>(serverUrl, "/api/v1/admin/ops/backup-leads-r2", { method: "POST" });
      setR2Msg(
        `Snapshot (${res.destination}): ${res.object_key} · ${res.bytes_compressed}B · Leads=${res.counts?.store_inquiries ?? 0}, Contacts=${res.counts?.contact_inquiries ?? 0}, Pitches=${res.counts?.startup_pitch_orders ?? 0}${res.detail ? ` — ${res.detail}` : ""}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "R2 backup failed.");
    } finally {
      setR2Busy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">System, Search &amp; Subdomain Operations</h2>
          <p className="text-xs text-slate-500">Zero-AI FastAPI + PostGIS + Meilisearch telemetry and deterministic record ingestion.</p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Refresh
        </button>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700">{error}</div>}

      {overview && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold uppercase text-slate-500">Verified Storefronts</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{overview.records.verified_records}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold uppercase text-slate-500">Indexed Businesses</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{overview.records.total_directory}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold uppercase text-slate-500">Sabha Posts / Bounties</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">{overview.sabha.totalPosts} / {overview.sabha.totalBounties}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-[11px] font-bold uppercase text-slate-500">Cache &amp; Search</div>
              <div className="mt-1 text-sm font-bold text-emerald-700">
                <Activity className="mr-1 inline h-4 w-4" />
                {overview.cache.backend.toUpperCase()} · {overview.search.meilisearchConfigured ? "Meilisearch ON" : "Postgres FTS"}
              </div>
            </div>
            {overview.platform && (
              <>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Registered Accounts</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{overview.platform.accountsTotal}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-500">&lt;2h Reviews / Inquiries</div>
                  <div className="mt-1 text-2xl font-bold text-amber-700">{overview.platform.pendingMemberships} / {overview.platform.openInquiries}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Vārtā / Downloads Hits</div>
                  <div className="mt-1 text-2xl font-bold text-slate-900">{overview.platform.vartaTotal} / {overview.platform.downloadHitsTotal}</div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="text-[11px] font-bold uppercase text-slate-500">Synced Taxonomy</div>
                  <div className="mt-1 text-sm font-bold text-slate-900">
                    {overview.platform.umbrellasTotal} Umbrellas · {overview.platform.categoriesTotal} Categories
                  </div>
                </div>
              </>
            )}
          </div>

          {overview.auditLogs && overview.auditLogs.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="text-xs font-bold text-slate-800">Recent Admin Audit Trail</div>
              <div className="divide-y divide-slate-100 text-[11px]">
                {overview.auditLogs.slice(0, 6).map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                    <span className="font-semibold text-slate-800">{log.action} · <span className="font-mono text-amber-700">{log.target_type}</span> {log.target_id ? `(${log.target_id})` : ""}</span>
                    <span className="text-slate-500">{log.admin_email} · {new Date(log.created_at).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Globe className="h-4 w-4 text-amber-600" /> Reserved System Subdomains ({overview.subdomains.reservedCount})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {overview.subdomains.reservedSlugs.map((slug) => (
                <span key={slug} className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                  {slug}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="text-[11px] text-slate-500">
                Nightly Backup Schedule: {overview.backup.schedule} · Cloudflare R2 Free Tier (10 GB / $0 Egress)
              </div>
              <button
                type="button"
                onClick={triggerR2LeadsBackup}
                disabled={r2Busy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-slate-800 cursor-pointer disabled:opacity-60"
              >
                {r2Busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Export Leads &amp; Orders to Cloudflare R2
              </button>
            </div>
            {r2Msg && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{r2Msg}</div>}
          </div>
        </>
      )}

      <form onSubmit={submitWarmup} className="rounded-xl border border-amber-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
          <Radio className="h-4 w-4 text-amber-600" /> Live Town &amp; Category Server Warmup
        </div>
        <p className="text-xs text-slate-500">
          Pre-populate any city, Indian town/mandal, or shop category directly into Chanikya’s Postgres database (PII-screened automatically).
        </p>
        <div className="grid gap-2.5 sm:grid-cols-[1fr_110px_auto]">
          <input
            value={warmQuery}
            onChange={(e) => setWarmQuery(e.target.value)}
            placeholder="e.g., jc paints in chilakaluripet or dentists in guntur"
            aria-label="Warmup city or category query"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
          />
          <input
            value={warmCountry}
            maxLength={2}
            onChange={(e) => setWarmCountry(e.target.value.toUpperCase())}
            placeholder="IN"
            aria-label="Warmup country code"
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs uppercase text-slate-800"
          />
          <button
            type="submit"
            disabled={warming}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer disabled:opacity-60"
          >
            {warming ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Radio className="h-3.5 w-3.5" />}
            Warm Town Server
          </button>
        </div>
        {warmResult && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{warmResult}</div>}
      </form>

      <form onSubmit={submitIngest} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="text-sm font-bold text-slate-900">Manual Seeded Record Ingest (Strict PII Refusal Enforced)</div>
        <textarea
          value={ingestJson}
          onChange={(e) => setIngestJson(e.target.value)}
          rows={8}
          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800"
        />
        {ingestResult && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">{ingestResult}</div>}
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          <Send className="h-3.5 w-3.5" /> Ingest Record
        </button>
      </form>
    </div>
  );
}
