import { useEffect, useState } from "react";
import { Download, Loader2, Plus, RefreshCw, Star, Trash2, Upload } from "lucide-react";
import { adminFetch } from "../api/adminClient";

interface AdminDownloadRow {
  id: string;
  slug: string;
  title: string;
  platform: string;
  version: string;
  min_supported_version?: string;
  force_update?: boolean;
  release_notes?: string | null;
  summary: string;
  file_url?: string | null;
  external_url?: string | null;
  file_size_label: string;
  sha256_checksum?: string | null;
  is_featured: boolean;
  is_active: boolean;
  download_count: number;
}

export function AdminDownloadsPanel({ serverUrl }: { serverUrl: string }) {
  const [items, setItems] = useState<AdminDownloadRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState("windows");
  const [version, setVersion] = useState("2.6.0");
  const [releaseNotes, setReleaseNotes] = useState("");
  const [forceUpdate, setForceUpdate] = useState(false);
  const [summary, setSummary] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ downloads: AdminDownloadRow[] }>(serverUrl, "/api/v1/admin/downloads");
      setItems(res.downloads || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [serverUrl]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await adminFetch(serverUrl, "/api/v1/admin/downloads", {
        method: "POST",
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          title: title.trim(),
          platform,
          version: version.trim() || "1.0.0",
          summary: summary.trim(),
          release_notes: releaseNotes.trim() || null,
          external_url: externalUrl.trim() || null,
          force_update: forceUpdate,
          is_featured: true,
          is_active: true,
        }),
      });
      if (uploadFile) {
        const fd = new FormData();
        fd.append("slug", slug.trim().toLowerCase());
        fd.append("file", uploadFile);
        await adminFetch(serverUrl, "/api/v1/admin/downloads/upload", { method: "POST", body: fd });
      }
      setMsg(`Saved release "${title}" cleanly — live on /downloads.`);
      setSlug("");
      setTitle("");
      setSummary("");
      setExternalUrl("");
      setUploadFile(null);
      await load();
    } catch (ex) {
      setMsg(ex instanceof Error ? ex.message : "Could not save download asset.");
    } finally {
      setBusy(false);
    }
  };

  const toggleAsset = async (
    row: AdminDownloadRow,
    patch: { is_featured?: boolean; is_active?: boolean; force_update?: boolean; version?: string },
  ) => {
    await adminFetch(serverUrl, `/api/v1/admin/downloads/${row.id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    await load();
  };

  const removeAsset = async (id: string) => {
    await adminFetch(serverUrl, `/api/v1/admin/downloads/${id}`, { method: "DELETE" });
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Publish New Release or Guide (/downloads)</h2>
            <p className="text-xs text-slate-500">Upload desktop installers, Android APKs, PDF compliance kits, or external HTTPS build URLs.</p>
          </div>
          <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold cursor-pointer">
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Refresh
          </button>
        </div>

        <form onSubmit={handleSave} className="grid gap-3 sm:grid-cols-3 text-xs">
          <input required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="Slug (e.g. chanikya-win-x64) *" className="rounded-xl border border-slate-200 px-3 py-2 font-mono" />
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Display Title *" className="rounded-xl border border-slate-200 px-3 py-2" />
          <select value={platform} onChange={(e) => setPlatform(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2">
            <option value="windows">Windows Desktop</option>
            <option value="macos">macOS Desktop</option>
            <option value="linux">Linux Desktop</option>
            <option value="android">Android APK / Bundle</option>
            <option value="ios">iOS TestFlight / App Store</option>
            <option value="pwa">Web App (PWA)</option>
            <option value="pdf_guide">Compliance Guide (PDF)</option>
            <option value="press_kit">Press &amp; Brand Kit</option>
            <option value="dataset">CSV / Directory Export</option>
          </select>
          <input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="Version (e.g. 2.6.0)" className="rounded-xl border border-slate-200 px-3 py-2" />
          <input value={externalUrl} onChange={(e) => setExternalUrl(e.target.value)} placeholder="Optional HTTPS URL / Route" className="rounded-xl border border-slate-200 px-3 py-2" />
          <label className="flex items-center gap-2 rounded-xl border border-dashed border-amber-400 bg-amber-50/60 px-3 py-2 cursor-pointer">
            <Upload className="h-3.5 w-3.5 text-amber-600 shrink-0" />
            <span className="truncate">{uploadFile ? uploadFile.name : "Upload Release File (.exe/.apk/.pdf/.zip)"}</span>
            <input type="file" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} className="hidden" />
          </label>
          <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Short release summary & checksum notes" className="rounded-xl border border-slate-200 px-3 py-2" />
          <input value={releaseNotes} onChange={(e) => setReleaseNotes(e.target.value)} placeholder="OTA Update Notes (shown in app update banner)" className="rounded-xl border border-slate-200 px-3 py-2" />
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
              <input type="checkbox" checked={forceUpdate} onChange={(e) => setForceUpdate(e.target.checked)} />
              Force Update
            </label>
            <button type="submit" disabled={busy} className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 font-bold text-white cursor-pointer disabled:opacity-50">
              <Plus className="h-3.5 w-3.5 text-amber-400" /> {busy ? "Publishing…" : "Publish / Push Update"}
            </button>
          </div>
        </form>
        {msg && <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">{msg}</div>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold text-slate-900">{item.title}</div>
                <div className="text-[11px] text-slate-500 font-mono">/{item.slug} · {item.platform} · v{item.version} · {item.file_size_label}</div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                <Download className="h-3 w-3" /> {item.download_count}
              </span>
            </div>
            <p className="text-slate-600">{item.summary}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleAsset(item, { is_featured: !item.is_featured })}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${item.is_featured ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}
                >
                  <Star className="h-3 w-3" /> {item.is_featured ? "Featured" : "Feature"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleAsset(item, { is_active: !item.is_active })}
                  className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${item.is_active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}
                >
                  {item.is_active ? "Live" : "Rolled Back"}
                </button>
                <button
                  type="button"
                  onClick={() => toggleAsset(item, { force_update: !item.force_update })}
                  className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${item.force_update ? "bg-purple-100 text-purple-800" : "bg-slate-100 text-slate-600"}`}
                >
                  {item.force_update ? "Mandatory OTA" : "Optional OTA"}
                </button>
              </div>
              <button type="button" onClick={() => removeAsset(item.id)} className="inline-flex items-center gap-1 text-red-600 hover:underline cursor-pointer">
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
