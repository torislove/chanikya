import { useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, RefreshCw, Share2, Trash2, Video } from "lucide-react";
import { adminFetch } from "../api/adminClient";

interface SocialChannelRow {
  id: string;
  platform: "youtube" | "linkedin" | "facebook" | "instagram" | "x";
  channel_label: string;
  handle_or_url: string;
  rss_feed_url?: string | null;
  default_country: string;
  default_city: string;
  auto_publish_varta: boolean;
  auto_publish_sabha: boolean;
  is_active: boolean;
  last_synced_at?: string | null;
}

export function AdminSocialStudioPanel({ serverUrl }: { serverUrl: string }) {
  const [channels, setChannels] = useState<SocialChannelRow[]>([]);
  const [postUrl, setPostUrl] = useState("");
  const [platform, setPlatform] = useState<"youtube" | "linkedin" | "facebook" | "instagram" | "x">("youtube");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [country, setCountry] = useState("IN");
  const [city, setCity] = useState("Hyderabad");
  const [categoryName, setCategoryName] = useState("Business News & Media");
  const [thumbUrl, setThumbUrl] = useState("");
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [publishVarta, setPublishVarta] = useState(true);
  const [publishSabha, setPublishSabha] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [chPlatform, setChPlatform] = useState<"youtube" | "linkedin" | "facebook" | "instagram" | "x">("youtube");
  const [chLabel, setChLabel] = useState("");
  const [chHandle, setChHandle] = useState("");
  const [chCity, setChCity] = useState("Hyderabad");

  const loadChannels = async () => {
    try {
      const res = await adminFetch<{ channels: SocialChannelRow[] }>(serverUrl, "/api/v1/admin/social/channels");
      setChannels(res.channels || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load social channels.");
    }
  };

  useEffect(() => {
    void loadChannels();
  }, [serverUrl]);

  const inspectUrl = async () => {
    if (!postUrl.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch<{
        platform: "youtube" | "linkedin" | "facebook" | "instagram" | "x";
        embed_url: string | null;
        title: string;
        description: string;
        thumbnail_url: string | null;
      }>(serverUrl, "/api/v1/admin/social/inspect", {
        method: "POST",
        body: JSON.stringify({ url: postUrl.trim() }),
      });
      setPlatform(res.platform);
      setEmbedUrl(res.embed_url);
      if (res.title && !title) setTitle(res.title);
      if (res.description && !body) setBody(res.description);
      if (res.thumbnail_url && !thumbUrl) setThumbUrl(res.thumbnail_url);
      setNotice(`Detected ${res.platform.toUpperCase()} link cleanly.${res.embed_url ? " Video embed preview ready!" : ""}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not inspect social URL.");
    } finally {
      setBusy(false);
    }
  };

  const publishBoth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminFetch<{ detail: string; varta_slug?: string | null; sabha_post_id?: string | null }>(
        serverUrl,
        "/api/v1/admin/social/publish",
        {
          method: "POST",
          body: JSON.stringify({
            external_post_url: postUrl.trim(),
            platform,
            title: title.trim(),
            body: body.trim(),
            country: country.trim().toUpperCase() || "IN",
            city: city.trim() || "Hyderabad",
            category_name: categoryName.trim() || "Business News & Media",
            thumbnail_url: thumbUrl.trim() || null,
            publish_to_varta: publishVarta,
            publish_to_sabha: publishSabha,
          }),
        },
      );
      setNotice(`${res.detail}${res.varta_slug ? ` Vārtā: /varta/${res.varta_slug}` : ""}`);
      setPostUrl("");
      setTitle("");
      setBody("");
      setThumbUrl("");
      setEmbedUrl(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dual publish failed.");
    } finally {
      setBusy(false);
    }
  };

  const addChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await adminFetch(serverUrl, "/api/v1/admin/social/channels", {
        method: "POST",
        body: JSON.stringify({
          platform: chPlatform,
          channel_label: chLabel.trim(),
          handle_or_url: chHandle.trim(),
          default_country: country.trim().toUpperCase() || "IN",
          default_city: chCity.trim() || "Hyderabad",
          auto_publish_varta: true,
          auto_publish_sabha: true,
        }),
      });
      setChLabel("");
      setChHandle("");
      setNotice("Official Social Channel saved!");
      await loadChannels();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save social channel.");
    } finally {
      setBusy(false);
    }
  };

  const syncYoutubeNow = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await adminFetch<{ published: number }>(serverUrl, "/api/v1/admin/social/sync-youtube", { method: "POST" });
      setNotice(`Synced YouTube channels cleanly: published ${res.published} new video(s) into BOTH Vārtā & Sabha.`);
      await loadChannels();
    } catch (err) {
      setError(err instanceof Error ? err.message : "YouTube sync failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Share2 className="h-4 w-4 text-amber-500" /> Admin Social Studio (LinkedIn, YouTube, FB, IG → Vārtā &amp; Sabha)
          </h2>
          <p className="text-xs text-slate-500">
            Connect official social pages/channels and dual-publish videos &amp; posts simultaneously into Vārtā News &amp; location-aware Sabha.
          </p>
        </div>
        <button
          type="button"
          onClick={syncYoutubeNow}
          disabled={busy}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Sync Saved YouTube Channels Now
        </button>
      </div>

      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">{notice}</div>}
      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">{error}</div>}

      <form onSubmit={publishBoth} className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
          <Video className="h-4 w-4 text-amber-500" /> 1-Click Publish Video / Post → Vārtā &amp; Sabha
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            required
            value={postUrl}
            onChange={(e) => setPostUrl(e.target.value)}
            placeholder="Paste YouTube, LinkedIn, Instagram, or Facebook post/video URL *"
            className="flex-1 min-w-[260px] rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <button
            type="button"
            onClick={inspectUrl}
            disabled={busy}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
          >
            Auto-Fetch Preview
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-4 text-xs">
          <select value={platform} onChange={(e) => setPlatform(e.target.value as typeof platform)} className="rounded-xl border border-slate-200 px-3 py-2">
            <option value="youtube">YouTube Video / Short</option>
            <option value="linkedin">LinkedIn Post</option>
            <option value="instagram">Instagram Reel / Post</option>
            <option value="facebook">Facebook Video / Post</option>
            <option value="x">X / Thread</option>
          </select>
          <input value={country} onChange={(e) => setCountry(e.target.value)} maxLength={2} placeholder="Country (IN)" className="rounded-xl border border-slate-200 px-3 py-2" />
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Target City (Hyderabad)" className="rounded-xl border border-slate-200 px-3 py-2" />
          <input value={categoryName} onChange={(e) => setCategoryName(e.target.value)} placeholder="Sector / Category" className="rounded-xl border border-slate-200 px-3 py-2" />
        </div>

        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <input required minLength={4} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Headline / Video Title *" className="rounded-xl border border-slate-200 px-3 py-2" />
          <input value={thumbUrl} onChange={(e) => setThumbUrl(e.target.value)} placeholder="Hero Thumbnail URL (1200px WebP/JPG for Google Discover)" className="rounded-xl border border-slate-200 px-3 py-2" />
        </div>

        <textarea
          required
          minLength={12}
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Summary / commentary shown in Vārtā News & local Sabha feed *"
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />

        {embedUrl && (
          <div className="overflow-hidden rounded-xl border border-slate-200 aspect-video max-w-md bg-black">
            <iframe src={embedUrl} title="Preview" className="h-full w-full" allowFullScreen />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={publishVarta} onChange={(e) => setPublishVarta(e.target.checked)} />
              Publish to Vārtā News (Google News &amp; RSS)
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={publishSabha} onChange={(e) => setPublishSabha(e.target.checked)} />
              Publish to Location-Aware Sabha Feed
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5" /> Publish Now to Selected Feeds
          </button>
        </div>
      </form>

      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3 shadow-xs">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
          Saved Official Social Channels ({channels.length})
        </h3>
        <form onSubmit={addChannel} className="grid gap-2.5 sm:grid-cols-5 text-xs">
          <select value={chPlatform} onChange={(e) => setChPlatform(e.target.value as typeof chPlatform)} className="rounded-xl border border-slate-200 px-3 py-2">
            <option value="youtube">YouTube</option>
            <option value="linkedin">LinkedIn</option>
            <option value="instagram">Instagram</option>
            <option value="facebook">Facebook</option>
          </select>
          <input required value={chLabel} onChange={(e) => setChLabel(e.target.value)} placeholder="Label (Chanikya Official)" className="rounded-xl border border-slate-200 px-3 py-2" />
          <input required value={chHandle} onChange={(e) => setChHandle(e.target.value)} placeholder="Page URL or YouTube UC..." className="rounded-xl border border-slate-200 px-3 py-2 sm:col-span-2" />
          <div className="flex gap-2">
            <input value={chCity} onChange={(e) => setChCity(e.target.value)} placeholder="City" className="w-24 rounded-xl border border-slate-200 px-2.5 py-2" />
            <button type="submit" className="flex-1 rounded-xl bg-slate-900 px-3 py-2 font-semibold text-amber-300 cursor-pointer">Save</button>
          </div>
        </form>

        <div className="space-y-2 text-xs">
          {channels.map((ch) => (
            <div key={ch.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
              <div>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase mr-2">{ch.platform}</span>
                <strong className="text-slate-900">{ch.channel_label}</strong> · {ch.default_city}, {ch.default_country}
                <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                  <span>{ch.handle_or_url}</span>
                  {ch.handle_or_url.startsWith("http") && (
                    <a href={ch.handle_or_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-amber-500 hover:underline">
                      Open <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch(serverUrl, `/api/v1/admin/social/channels/${ch.id}`, { method: "DELETE" });
                  await loadChannels();
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" /> Remove
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
