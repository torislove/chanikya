import { useEffect, useState } from "react";
import { ExternalLink, Loader2, RefreshCw, Search, Star } from "lucide-react";
import { adminFetch } from "../api/adminClient";

interface AdminSiteRow {
  id: string;
  slug: string;
  trade_name: string;
  category: string;
  business_type: string;
  country: string;
  city: string;
  verification_level: string;
  sabha_membership_status: string;
  is_active: boolean;
  is_featured: boolean;
  item_count: number;
  post_count: number;
}

export function AdminDirectorySitesPanel({ serverUrl }: { serverUrl: string }) {
  const [sites, setSites] = useState<AdminSiteRow[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
      const res = await adminFetch<{ sites: AdminSiteRow[] }>(serverUrl, `/api/v1/admin/sites${qs}`);
      setSites(res.sites || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [serverUrl]);

  const patchSite = async (id: string, patch: Record<string, unknown>) => {
    await adminFetch(serverUrl, `/api/v1/admin/sites/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    await load();
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => { e.preventDefault(); void load(); }}
        className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs"
      >
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search business websites by name, slug, city, or category…"
            className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2"
          />
        </div>
        <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 font-bold text-white cursor-pointer">
          Filter Sites
        </button>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 font-semibold cursor-pointer">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Refresh
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Business &amp; URL</th>
              <th className="px-4 py-3">Category &amp; City</th>
              <th className="px-4 py-3">Trust Level</th>
              <th className="px-4 py-3">Activity</th>
              <th className="px-4 py-3">Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sites.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3">
                  <div className="font-bold text-slate-900">{s.trade_name}</div>
                  <a href={`/#/b/${s.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-[11px] text-amber-700 hover:underline">
                    /b/{s.slug} <ExternalLink className="h-3 w-3" />
                  </a>
                </td>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-800">{s.category}</div>
                  <div className="text-[11px] text-slate-500">{s.city}, {s.country}</div>
                </td>
                <td className="px-4 py-3">
                  <select
                    value={s.verification_level}
                    onChange={(e) => patchSite(s.id, { verification_level: e.target.value })}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold"
                  >
                    <option value="self_listed">Self Listed</option>
                    <option value="contact_verified">Contact Verified</option>
                    <option value="domain_verified">Domain Verified</option>
                    <option value="registry_verified">Registry Verified</option>
                  </select>
                </td>
                <td className="px-4 py-3 text-[11px] text-slate-600">
                  {s.item_count} items · {s.post_count} posts
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => patchSite(s.id, { is_featured: !s.is_featured })}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${s.is_featured ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}
                    >
                      <Star className="h-3 w-3" /> {s.is_featured ? "Featured" : "Feature"}
                    </button>
                    <button
                      type="button"
                      onClick={() => patchSite(s.id, { is_active: !s.is_active })}
                      className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${s.is_active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}
                    >
                      {s.is_active ? "Live" : "Disabled"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
