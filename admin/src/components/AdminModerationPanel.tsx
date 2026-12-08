import { useEffect, useState } from "react";
import { CalendarPlus, ExternalLink, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { adminFetch } from "../api/adminClient";

interface VartaRow {
  id: string;
  article_slug?: string | null;
  title: string;
  city?: string | null;
  country: string;
  is_varta_paid: boolean;
  expires_at?: string | null;
  trade_name: string;
}

interface ContentSummary {
  groups: Array<{ id: string; slug: string; name: string; industry: string; city: string; country: string }>;
  jobs: Array<{ id: string; title: string; employer_name: string; city?: string | null; country: string; job_type: string }>;
  showcase: Array<{ handle: string; display_name: string; category_tag: string; is_published: boolean; upvotes: number }>;
}

export function AdminModerationPanel({ serverUrl }: { serverUrl: string }) {
  const [tab, setTab] = useState<"varta" | "groups" | "jobs" | "showcase">("varta");
  const [articles, setArticles] = useState<VartaRow[]>([]);
  const [summary, setSummary] = useState<ContentSummary>({ groups: [], jobs: [], showcase: [] });
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [vRes, cRes] = await Promise.all([
        adminFetch<{ articles: VartaRow[] }>(serverUrl, "/api/v1/admin/varta/articles"),
        adminFetch<ContentSummary>(serverUrl, "/api/v1/admin/content/summary"),
      ]);
      setArticles(vRes.articles || []);
      setSummary(cRes);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [serverUrl]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            ["varta", `Vārtā Newsroom (${articles.length})`],
            ["groups", `Business Groups (${summary.groups.length})`],
            ["jobs", `Jobs (${summary.jobs.length})`],
            ["showcase", `Showcase (${summary.showcase.length})`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as typeof tab)}
              className={`rounded-full px-3.5 py-1.5 font-semibold cursor-pointer ${
                tab === id ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold cursor-pointer">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Refresh
        </button>
      </div>

      {tab === "varta" && (
        <div className="space-y-2.5">
          {articles.map((art) => (
            <div key={art.id} className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-bold text-slate-900">{art.title}</div>
                <div className="text-[11px] text-slate-500">
                  {art.trade_name} · {art.city || "National"}, {art.country} ·{" "}
                  {art.article_slug && (
                    <a href={`/varta/${art.article_slug}`} target="_blank" rel="noreferrer" className="text-amber-700 hover:underline inline-flex items-center gap-0.5">
                      /varta/{art.article_slug} <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await adminFetch(serverUrl, `/api/v1/admin/varta/articles/${art.id}`, {
                      method: "PATCH",
                      body: JSON.stringify({ extend_days: 30 }),
                    });
                    await load();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-800 cursor-pointer"
                >
                  <CalendarPlus className="h-3.5 w-3.5" /> +30d Visibility
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await adminFetch(serverUrl, `/api/v1/admin/varta/articles/${art.id}`, {
                      method: "PATCH",
                      body: JSON.stringify({ expire_now: true }),
                    });
                    await load();
                  }}
                  className="rounded-lg bg-amber-100 px-2.5 py-1 font-semibold text-amber-800 cursor-pointer"
                >
                  Archive Now
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "groups" && (
        <div className="space-y-2.5">
          {summary.groups.map((g) => (
            <div key={g.id} className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-bold text-slate-900">{g.name}</div>
                <div className="text-[11px] text-slate-500">{g.industry} · {g.city}, {g.country}</div>
              </div>
              <button
                type="button"
                onClick={async () => { await adminFetch(serverUrl, `/api/v1/admin/groups/${g.id}`, { method: "DELETE" }); await load(); }}
                className="inline-flex items-center gap-1 text-red-600 hover:underline cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "jobs" && (
        <div className="space-y-2.5">
          {summary.jobs.map((j) => (
            <div key={j.id} className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-bold text-slate-900">{j.title}</div>
                <div className="text-[11px] text-slate-500">{j.employer_name} · {j.job_type} · {j.city || "Remote"}, {j.country}</div>
              </div>
              <button
                type="button"
                onClick={async () => { await adminFetch(serverUrl, `/api/v1/admin/jobs/${j.id}`, { method: "DELETE" }); await load(); }}
                className="inline-flex items-center gap-1 text-red-600 hover:underline cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === "showcase" && (
        <div className="space-y-2.5">
          {summary.showcase.map((s) => (
            <div key={s.handle} className="rounded-2xl border border-slate-200 bg-white p-4 flex items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-bold text-slate-900">{s.display_name} (@{s.handle})</div>
                <div className="text-[11px] text-slate-500">{s.category_tag} · {s.upvotes} upvotes</div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch(serverUrl, `/api/v1/admin/showcase/${encodeURIComponent(s.handle)}`, {
                    method: "PATCH",
                    body: JSON.stringify({ is_published: !s.is_published }),
                  });
                  await load();
                }}
                className={`rounded-lg px-3 py-1 font-semibold cursor-pointer ${s.is_published ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}
              >
                {s.is_published ? "Published" : "Hidden"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
