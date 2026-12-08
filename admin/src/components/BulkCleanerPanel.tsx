import { useEffect, useState } from "react";
import { Check, Loader2, RefreshCw, ShieldAlert, Trash2 } from "lucide-react";
import { adminFetch } from "../api/adminClient";

interface CleanCandidate {
  id: string;
  record_table: string;
  name: string;
  category: string;
  city: string;
  country_code: string;
  description: string;
  suggested_clean: string;
}

interface SabhaPostRow {
  id: string;
  author_name: string;
  title?: string;
  body: string;
  city?: string;
  created_at: string;
}

export function BulkCleanerPanel({ serverUrl }: { serverUrl: string }) {
  const [tab, setTab] = useState<"cleaner" | "moderation">("cleaner");
  const [records, setRecords] = useState<CleanCandidate[]>([]);
  const [drafts, setDrafts] = useState<Record<string, { after: string; selected: boolean }>>({});
  const [posts, setPosts] = useState<SabhaPostRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [recRes, postRes] = await Promise.all([
        adminFetch<{ records: CleanCandidate[] }>(serverUrl, "/api/v1/admin/records?limit=40"),
        adminFetch<{ posts: SabhaPostRow[] }>(serverUrl, "/api/v1/admin/sabha/posts?limit=40"),
      ]);
      setRecords(recRes.records || []);
      setPosts(postRes.posts || []);
      const next: Record<string, { after: string; selected: boolean }> = {};
      for (const r of recRes.records || []) {
        next[r.id] = { after: r.suggested_clean, selected: r.description.trim() !== r.suggested_clean.trim() };
      }
      setDrafts(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load queues.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [serverUrl]);

  const applyHygiene = async () => {
    setError(null);
    setNotice(null);
    const updates = Object.entries(drafts)
      .filter(([, d]) => d.selected && d.after.trim())
      .map(([id, d]) => ({ id, description: d.after.trim() }));
    if (!updates.length) return;
    try {
      const res = await adminFetch<{ updated: number }>(serverUrl, "/api/v1/admin/records/clean", {
        method: "POST",
        body: JSON.stringify({ updates }),
      });
      setNotice(`Applied deterministic hygiene to ${res.updated} records (0 LLM/AI tokens used).`);
      void loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to apply cleanups.");
    }
  };

  const deletePost = async (id: string) => {
    setError(null);
    try {
      await adminFetch<{ deleted: boolean }>(serverUrl, `/api/v1/admin/sabha/posts/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      setPosts((prev) => prev.filter((p) => p.id !== id));
      setNotice("Removed flagged Sabha post.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete post.");
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab("cleaner")}
            className={`rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer ${
              tab === "cleaner" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            Deterministic Record Hygiene ({records.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("moderation")}
            className={`rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer ${
              tab === "moderation" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            Sabha Moderation Queue ({posts.length})
          </button>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Reload
        </button>
      </div>

      {notice && <div className="rounded-lg bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700">{notice}</div>}
      {error && <div className="rounded-lg bg-red-50 px-4 py-2 text-xs text-red-700">{error}</div>}

      {tab === "cleaner" ? (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void applyHygiene()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" /> Apply Selected Deterministic Cleanups
            </button>
          </div>
          {records.map((r) => {
            const draft = drafts[r.id] || { after: r.suggested_clean, selected: false };
            return (
              <div key={r.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.selected}
                      onChange={(e) =>
                        setDrafts((prev) => ({ ...prev, [r.id]: { ...draft, selected: e.target.checked } }))
                      }
                    />
                    {r.name} · <span className="font-normal text-slate-500">{r.city}, {r.country_code}</span>
                  </label>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg bg-slate-50 p-2.5 text-slate-600">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Current</div>
                    {r.description || "Empty description"}
                  </div>
                  <textarea
                    value={draft.after}
                    onChange={(e) =>
                      setDrafts((prev) => ({ ...prev, [r.id]: { after: e.target.value, selected: true } }))
                    }
                    rows={2}
                    className="rounded-lg border border-amber-300 bg-amber-50/40 p-2.5 text-slate-900"
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {posts.map((p) => (
            <div key={p.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-slate-900">
                  <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                  {p.author_name} {p.city ? `· ${p.city}` : ""}
                </div>
                {p.title && <div className="font-semibold text-slate-800">{p.title}</div>}
                <p className="text-slate-600">{p.body}</p>
              </div>
              <button
                type="button"
                onClick={() => void deletePost(p.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
