import type {
  BlockingStatus,
  BuddhiResponse,
  BusinessDetail,
  CategoryItem,
  ExploreDomain,
  ExploreGraphResponse,
  GurukulItem,
  GurukulSource,
  JobItem,
  MarketsSnapshot,
  NewsItem,
  OmniResponse,
  PillarItem,
  PulseData,
  SearchResponse,
  ShieldPreset,
  ShowcaseProfile,
  ShowcaseSummary,
  XRayResult,
} from "../types";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, opts?: { params?: Record<string, unknown>; init?: RequestInit }): Promise<T> {
  const url = new URL(path, window.location.origin);
  if (opts?.params) {
    for (const [key, value] of Object.entries(opts.params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 14000);
  let res: Response;
  try {
    res = await fetch(url.toString(), { ...opts?.init, signal: controller.signal });
  } catch (err) {
    throw new ApiError(
      err instanceof Error && err.name === "AbortError" ? "Request timed out." : "Cannot reach the Chanikya API.",
      0,
    );
  } finally {
    window.clearTimeout(timer);
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { detail?: unknown };
      if (body?.detail) {
        detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // keep generic error
    }
    throw new ApiError(detail, res.status);
  }
  return (await res.json()) as T;
}

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    init: {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    },
  });
}

export const api = {
  omni: (params: { q: string; country?: string; scope?: string }) =>
    request<OmniResponse>("/api/v1/omni", { params }),
  exploreGraph: (params: { domain?: ExploreDomain; country?: string; limit?: number }) =>
    request<ExploreGraphResponse>("/api/v1/explore/graph", { params }),
  buddhiStatus: () => request<Record<string, string | boolean>>("/api/v1/buddhi/status"),
  buddhiAsk: (payload: {
    q: string;
    country?: string;
    scope?: string;
    active_mode?: string;
    theme?: string;
    history?: Array<{ role: "user" | "assistant"; content: string }>;
    active_host?: string;
  }) => post<BuddhiResponse>("/api/v1/buddhi/ask", payload),
  search: (params: Record<string, unknown>) => request<SearchResponse>("/search", { params }),
  businessDetail: (id: string) => request<BusinessDetail>(`/businesses/${encodeURIComponent(id)}/detail`),
  xray: (host: string) => request<XRayResult>("/xray", { params: { host } }),
  categories: (params?: { q?: string; pillar?: string; country?: string }) =>
    request<{ count: number; pillars: PillarItem[]; categories: CategoryItem[] }>("/categories", { params }),
  resolveCategory: (q: string, country?: string) =>
    request<{ query: string; category_id: string | null; detail: string }>("/categories/resolve", {
      params: { q, country },
    }),
  markets: () => request<MarketsSnapshot>("/markets"),
  news: (params?: { country?: string; sector?: string; limit?: number }) =>
    request<NewsItem[]>("/news", { params }),
  newsFeeds: () => request<{ count: number; feeds: Array<Record<string, unknown>> }>("/news/feeds"),
  pulse: () => request<PulseData>("/pulse"),
  systemStatus: () => request<{ api: string; meilisearch: string; redis: string }>("/system/status"),
  submitBusiness: (payload: Record<string, unknown>) =>
    post<{ id: string; state: string; detail: string }>("/submissions", payload),
  listShowcase: (params?: { q?: string; profile_type?: string; country?: string }) =>
    request<{ total: number; count: number; profiles: ShowcaseSummary[] }>("/showcase", { params }),
  getShowcase: (handle: string) => request<ShowcaseProfile>(`/showcase/${encodeURIComponent(handle)}`),
  createShowcase: (payload: Record<string, unknown>) =>
    post<{ id: string; handle: string; verification_level: string; detail: string }>("/showcase", payload),
  addShowcaseLink: (handle: string, payload: { kind: string; url: string; label?: string }) =>
    post<{ state: string; url: string }>(`/showcase/${encodeURIComponent(handle)}/links`, payload),
  claimDomain: (handle: string, payload: { domain: string; method: "dns_txt" | "file" }) =>
    post<{ domain: string; verification_token: string; instructions: string }>(
      `/showcase/${encodeURIComponent(handle)}/domains`,
      payload,
    ),
  uploadShowcaseMedia: async (handle: string, file: File) => {
    const body = new FormData();
    body.append("file", file);
    const res = await fetch(`/showcase/${encodeURIComponent(handle)}/media`, { method: "POST", body });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Upload failed (${res.status})`, res.status);
    return data as { id: string; kind: string; url: string; bytes: number; exif_stripped: boolean; state: string };
  },
  sources: () =>
    request<{
      policies: Record<string, string>;
      sources: Array<{ id: string; name: string; pillar: string; license: string; policy: string; url: string; note: string }>;
    }>("/sources"),
  gurukulSources: () => request<{ sources: GurukulSource[]; detail: string }>("/gurukul/sources"),
  gurukulSearch: (params: { q: string; sources?: string; limit?: number }) =>
    request<{
      query: string;
      count: number;
      cached?: boolean;
      per_source: Record<string, number>;
      errors: Array<{ source: string; detail: string }>;
      items: GurukulItem[];
    }>("/gurukul/search", { params }),
  listJobs: (params?: Record<string, unknown>) =>
    request<{ total: number; count: number; jobs: JobItem[]; detail: string }>("/jobs", { params }),
  createJob: (payload: Record<string, unknown>) =>
    post<{ id: string; state: string; detail: string }>("/jobs", payload),
  applyJob: (id: string, payload: Record<string, unknown>) =>
    post<{ id: string; state: string; detail: string }>(`/jobs/${encodeURIComponent(id)}/apply`, payload),
  blockingStatus: (preset: ShieldPreset) =>
    request<BlockingStatus>("/blocking/status", { params: { preset } }),
  checkUrl: (url: string, preset: ShieldPreset) =>
    post<{ blocked: boolean; category: string | null; matched_rule: string | null; host: string | null; reason: string | null }>(
      "/blocking/check",
      { url, preset },
    ),
};
