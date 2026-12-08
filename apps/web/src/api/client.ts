import type {
  AllCategoriesResponse,
  BlockingStatus,
  BusinessDetail,
  BusinessGroup,
  BusinessPhoto,
  BusinessPost,
  SabhaComment,
  BusinessProof,
  BusinessSiteProfile,
  BusinessStory,
  CategoryItem,
  ChanikyaAccount,
  ChanikyaCircle,
  ContactInquiryResponse,
  DomainCheckResponse,
  DownloadAsset,
  GroupMember,
  GroupThread,
  JobItem,
  LinkedBusinessSummary,
  OmniResponse,
  OsmAddress,
  PhotoQuota,
  PillarItem,
  PulseData,
  SearchResponse,
  ShieldPreset,
  ShowcaseProfile,
  ShowcaseSummary,
  StoreItem,
  StoreInquiry,
  SuggestResponse,
  XRayResult,
  HelpSignal,
  OpenBounty,
  SabhaPod,
} from "../types";
import { compressImageForUpload } from "../utils/compressImage";
import { apiFetch, clearSessionToken, resolveApiUrl, setSessionToken } from "./origin";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, opts?: { params?: Record<string, unknown>; init?: RequestInit; signal?: AbortSignal }): Promise<T> {
  const url = new URL(resolveApiUrl(path));
  if (opts?.params) {
    for (const [key, value] of Object.entries(opts.params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 14000);
  const signal = opts?.signal ? AbortSignal.any([controller.signal, opts.signal]) : controller.signal;
  let res: Response;
  try {
    res = await apiFetch(url.toString(), { ...opts?.init, signal });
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

function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return request<T>(path, {
    signal,
    init: {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    },
  });
}

export const api = {
  suggest: (params: { q: string; country?: string; limit?: number }, signal?: AbortSignal) =>
    request<SuggestResponse>("/api/v1/suggest", { params, signal }),
  omni: (params: { q: string; country?: string; scope?: string; exact?: boolean; lat?: number; lon?: number; radius_m?: number }, signal?: AbortSignal) =>
    request<OmniResponse>("/api/v1/omni", { params, signal }),
  search: (params: Record<string, unknown>) => request<SearchResponse>("/search", { params }),
  businessDetail: (id: string) => request<BusinessDetail>(`/businesses/${encodeURIComponent(id)}/detail`),
  xray: (host: string) => request<XRayResult>("/xray", { params: { host } }),
  categories: (params?: { q?: string; pillar?: string; country?: string }) =>
    request<{ count: number; pillars: PillarItem[]; categories: CategoryItem[] }>("/categories", { params }),
  resolveCategory: (q: string, country?: string) =>
    request<{ query: string; category_id: string | null; detail: string }>("/categories/resolve", {
      params: { q, country },
    }),
  pulse: () => request<PulseData>("/pulse"),
  systemStatus: () => request<{ api: string; meilisearch: string; redis: string }>("/system/status"),
  submitBusiness: (payload: Record<string, unknown>) =>
    post<{ id: string; state: string; detail: string }>("/submissions", payload),
  // Hosted Business & Professional Websites + Online Storefronts
  listSites: (params?: { q?: string; country?: string; city?: string; business_type?: string }, signal?: AbortSignal) =>
    request<{ total: number; sites: BusinessSiteProfile[] }>("/api/v1/sites", { params, signal }),
  createSite: (payload: Record<string, unknown>) =>
    post<{ site: BusinessSiteProfile; website_route: string; embed_script: string; detail: string }>("/api/v1/sites", payload),
  claimListing: (slug: string, code: string) =>
    post<{ slug: string; detail: string }>(`/api/v1/sites/${encodeURIComponent(slug)}/claim`, { code }),
  getSite: (slug: string, signal?: AbortSignal) =>
    request<{
      profile: BusinessSiteProfile;
      items: StoreItem[];
      photos?: BusinessPhoto[];
      photo_quota?: PhotoQuota;
      proofs?: BusinessProof[];
      posts: BusinessPost[];
      groups: Array<{ slug: string; name: string; industry: string; city: string; country: string; role: string }>;
      inquiries_count: number;
      can_manage: boolean;
      embed_script: string;
    }>(`/api/v1/sites/${encodeURIComponent(slug)}`, { signal }),
  listSitePhotos: (slug: string) =>
    request<{ photos: BusinessPhoto[]; count: number; max_allowed: number; remaining: number }>(
      `/api/v1/sites/${encodeURIComponent(slug)}/photos`,
    ),
  uploadSitePhoto: async (
    slug: string,
    params: { file?: File; image_url?: string; category: string; caption?: string; is_cover?: boolean },
  ) => {
    const body = new FormData();
    if (params.file) body.append("file", await compressImageForUpload(params.file));
    if (params.image_url) body.append("image_url", params.image_url);
    body.append("category", params.category);
    if (params.caption) body.append("caption", params.caption);
    body.append("is_cover", String(Boolean(params.is_cover)));
    const res = await apiFetch(`/api/v1/sites/${encodeURIComponent(slug)}/photos`, { method: "POST", body });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Photo upload failed (${res.status})`, res.status);
    return data as { photo: BusinessPhoto; count: number; max_allowed: number; remaining: number; detail: string };
  },
  updateSitePhoto: async (
    slug: string,
    photoId: string,
    payload: { category?: string; caption?: string; is_cover?: boolean },
  ) => {
    const res = await apiFetch(`/api/v1/sites/${encodeURIComponent(slug)}/photos/${encodeURIComponent(photoId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Update failed (${res.status})`, res.status);
    return data as { photo: BusinessPhoto };
  },
  deleteSitePhoto: async (slug: string, photoId: string) => {
    const res = await apiFetch(`/api/v1/sites/${encodeURIComponent(slug)}/photos/${encodeURIComponent(photoId)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Delete failed (${res.status})`, res.status);
    return data as { deleted: boolean; count: number; max_allowed: number; remaining: number };
  },
  listSiteProofs: (slug: string) =>
    request<{ proofs: BusinessProof[]; total: number }>(`/api/v1/sites/${encodeURIComponent(slug)}/proofs`),
  uploadSiteProof: async (
    slug: string,
    params: {
      proof_type: string;
      title: string;
      issuing_authority?: string;
      reference_number?: string;
      notes?: string;
      external_url?: string;
      is_public_on_site?: boolean;
      file?: File;
    },
  ) => {
    const body = new FormData();
    body.append("proof_type", params.proof_type);
    body.append("title", params.title);
    if (params.issuing_authority) body.append("issuing_authority", params.issuing_authority);
    if (params.reference_number) body.append("reference_number", params.reference_number);
    if (params.notes) body.append("notes", params.notes);
    if (params.external_url) body.append("external_url", params.external_url);
    body.append("is_public_on_site", String(params.is_public_on_site ?? true));
    if (params.file) body.append("file", params.file);
    const res = await apiFetch(`/api/v1/sites/${encodeURIComponent(slug)}/proofs`, { method: "POST", body });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Proof upload failed (${res.status})`, res.status);
    return data as { proof: BusinessProof; detail: string };
  },
  deleteSiteProof: async (slug: string, proofId: string) => {
    const res = await apiFetch(`/api/v1/sites/${encodeURIComponent(slug)}/proofs/${encodeURIComponent(proofId)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Delete failed (${res.status})`, res.status);
    return data as { deleted: boolean };
  },
  addStoreItem: (slug: string, payload: Record<string, unknown>) =>
    post<{ item: StoreItem; detail: string }>(`/api/v1/sites/${encodeURIComponent(slug)}/items`, payload),
  uploadStoreItemPhoto: async (slug: string, itemId: string, file: File) => {
    const body = new FormData();
    body.append("file", file);
    const res = await apiFetch(
      `/api/v1/sites/${encodeURIComponent(slug)}/items/${encodeURIComponent(itemId)}/photos`,
      { method: "POST", body },
    );
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Product photo upload failed (${res.status})`, res.status);
    return data as { image_url: string; gallery_urls: string[]; detail: string };
  },
  // Mobile & Email OTP Verification
  sendOtp: (payload: { channel: "phone" | "email"; target: string; country?: string; site_slug?: string }) =>
    post<{
      sent: boolean;
      channel: string;
      target: string;
      expires_in_seconds: number;
      delivery_mode: string;
      dev_preview_code?: string;
      detail: string;
    }>("/api/v1/verify/send-otp", payload),
  confirmOtp: (payload: { channel: "phone" | "email"; target: string; code: string; country?: string; site_slug?: string }) =>
    post<{ verified: boolean; channel: string; target: string; verification_token: string; detail: string }>(
      "/api/v1/verify/confirm-otp",
      payload,
    ),
  // Automatic OpenStreetMap (Nominatim) Geocoding & Reverse Address Lookup
  osmReverse: (lat: number, lon: number) =>
    request<OsmAddress>("/api/v1/geo/reverse", { params: { lat, lon } }),
  osmSearch: (q: string, country?: string) =>
    request<{ query: string; results: OsmAddress[] }>("/api/v1/geo/search", { params: { q, country } }),
  listPublishingProfiles: (signal?: AbortSignal) =>
    request<{ sites: Pick<BusinessSiteProfile, "slug" | "trade_name" | "city">[] }>(
      "/api/v1/feed/publishing-profiles", { signal },
    ),
  uploadSabhaPhoto: async (profileSlug: string, file: File) => {
    const body = new FormData();
    body.append("file", await compressImageForUpload(file));
    body.append("profile_slug", profileSlug);
    const res = await apiFetch("/api/v1/feed/upload-photo", { method: "POST", body });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Photo upload failed (${res.status})`, res.status);
    return data as { photo_url: string };
  },
  uploadSabhaVideo: async (profileSlug: string, file: File) => {
    const body = new FormData();
    body.append("file", file);
    body.append("profile_slug", profileSlug);
    const res = await apiFetch("/api/v1/feed/upload-video", { method: "POST", body });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Video upload failed (${res.status})`, res.status);
    return data as { video_url: string };
  },
  listSiteInquiries: (slug: string, signal?: AbortSignal) =>
    request<{ inquiries: StoreInquiry[] }>(`/api/v1/sites/${encodeURIComponent(slug)}/inquiries`, { signal }),
  updateInquiryStatus: async (slug: string, inquiryId: string, status: "new" | "contacted" | "quoted" | "won") => {
    const res = await apiFetch(`/api/v1/sites/${encodeURIComponent(slug)}/inquiries/${encodeURIComponent(inquiryId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Status update failed (${res.status})`, res.status);
    return data as { id: string; status: string; detail: string };
  },
  sendInquiry: (slug: string, payload: Record<string, unknown>) =>
    post<{ id: string; created_at: string; detail: string }>(`/api/v1/sites/${encodeURIComponent(slug)}/inquiries`, payload),
  // Chanikya Sabha Business Social Feed (B2B & B2C + Personalized For You)
  listFeed: (
    params?: {
      post_type?: string;
      post_id?: string;
      country?: string;
      city?: string;
      category?: string;
      mode?: "all" | "for_you" | "products" | "videos" | "promotions" | "circle";
      circle_id?: string;
      subscriber_id?: string;
      q?: string;
    },
    signal?: AbortSignal,
  ) => request<{ total: number; posts: BusinessPost[] }>("/api/v1/feed", { params, signal }),
  listPostComments: (postId: string, signal?: AbortSignal) =>
    request<{ comments: SabhaComment[] }>("/api/v1/feed/" + encodeURIComponent(postId) + "/comments", { signal }),
  addPostComment: (postId: string, payload: { profile_slug: string; body: string; parent_id?: string }) =>
    post<{ comment: SabhaComment }>("/api/v1/feed/" + encodeURIComponent(postId) + "/comments", payload),
  createPost: (payload: Record<string, unknown>) =>
    post<{ post: BusinessPost; detail: string }>("/api/v1/feed", payload),
  importExternalUrl: (url: string) =>
    post<{ title: string; description: string; price_hint?: string | null; external_url: string; photo_urls: string[] }>(
      "/api/v1/feed/import-url",
      { url },
    ),
  // Seamless OTP Account, Visual Icon Interests, Circles, Business Stories & WebRTC Video Calls
  authProviders: () =>
    request<{ google_enabled: boolean; google_client_id: string | null; otp_enabled: boolean }>(
      "/api/v1/auth/providers",
    ),
  googleLogin: async (payload: {
    credential: string;
    role_type?: "buyer" | "business" | "professional" | "startup" | "investor";
  }) => {
    const res = await post<{
      signed_in: boolean;
      session_token?: string;
      account: ChanikyaAccount;
      linked_businesses: LinkedBusinessSummary[];
      detail: string;
    }>("/api/v1/auth/google", payload);
    if (res.session_token) setSessionToken(res.session_token);
    return res;
  },
  authMe: () =>
    request<{
      signed_in: boolean;
      account: ChanikyaAccount | null;
      linked_businesses: LinkedBusinessSummary[];
    }>("/api/v1/auth/me"),
  otpLogin: async (payload: {
    channel: "phone" | "email";
    target: string;
    country?: string;
    verification_token: string;
    display_name: string;
    role_type: "buyer" | "business" | "professional" | "startup" | "investor";
    interests?: string[];
  }) => {
    const res = await post<{
      signed_in: boolean;
      session_token?: string;
      account: ChanikyaAccount;
      linked_businesses: LinkedBusinessSummary[];
      detail: string;
    }>("/api/v1/auth/otp-login", payload);
    if (res.session_token) setSessionToken(res.session_token);
    return res;
  },
  saveInterests: async (interests: string[], subscriber_id?: string) => {
    const res = await apiFetch("/api/v1/auth/interests", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ interests, subscriber_id }),
    });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || "Could not save interests", res.status);
    return data as { interests: string[]; saved: boolean };
  },
  logoutAccount: async () => {
    clearSessionToken();
    return post<{ signed_in: boolean }>("/api/v1/auth/logout", {});
  },
  listCircles: (subscriber_id: string) =>
    request<{ circles: ChanikyaCircle[] }>("/api/v1/circles", { params: { subscriber_id } }),
  createCircle: (payload: { subscriber_id: string; name: string; circle_kind: string; description?: string }) =>
    post<{ circle: ChanikyaCircle; detail: string }>("/api/v1/circles", payload),
  addCircleMember: (circleId: string, payload: { subscriber_id: string; profile_slug: string; note?: string }) =>
    post<{ added: boolean; circle_name: string; profile_slug: string; detail: string }>(
      `/api/v1/circles/${encodeURIComponent(circleId)}/members`,
      payload,
    ),
  removeCircleMember: async (circleId: string, slug: string, subscriber_id: string) => {
    const res = await apiFetch(
      `/api/v1/circles/${encodeURIComponent(circleId)}/members/${encodeURIComponent(slug)}?subscriber_id=${encodeURIComponent(subscriber_id)}`,
      { method: "DELETE" },
    );
    return res.json() as Promise<{ removed: boolean }>;
  },
  listStories: () => request<{ stories: BusinessStory[] }>("/api/v1/stories"),
  createStory: (payload: {
    profile_slug: string;
    story_kind: "promo" | "product" | "video" | "update";
    headline: string;
    caption?: string;
    media_url?: string;
    video_url?: string;
  }) => post<{ story: BusinessStory; detail: string }>("/api/v1/stories", payload),
  createRtcRoom: (payload: { title: string; host_name: string; profile_slug?: string; call_mode: "video" | "audio" | "screen" }) =>
    post<{ room_id: string; title: string; host_name: string; call_mode: string; join_url: string; active_peers: number }>(
      "/api/v1/rtc/rooms",
      payload,
    ),
  getRtcRoom: (roomId: string) =>
    request<{ id: string; title: string; host_name?: string; call_mode: string; active_peers: number }>(
      `/api/v1/rtc/rooms/${encodeURIComponent(roomId)}`,
    ),
  // Website Studio + Chanikya Sabha Follows, Category Subscriptions, Likes & Product Sharing
  updateSiteStudio: async (slug: string, payload: Record<string, unknown>) => {
    const res = await apiFetch(`/api/v1/sites/${encodeURIComponent(slug)}/studio`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Studio update failed (${res.status})`, res.status);
    return data as { profile: BusinessSiteProfile; detail: string };
  },
  toggleFollowBusiness: (slug: string, subscriber_id: string) =>
    post<{ following: boolean; slug: string; follower_count: number; detail?: string }>(
      `/api/v1/sabha/follow/${encodeURIComponent(slug)}`,
      { subscriber_id },
    ),
  getSabhaSubscriptions: (subscriber_id: string) =>
    request<{
      followed_slugs: string[];
      categories: Array<{ category_id: string; category_name: string }>;
      liked_post_ids: string[];
    }>("/api/v1/sabha/subscriptions", { params: { subscriber_id } }),
  toggleCategorySubscription: (payload: { subscriber_id: string; category_id: string; category_name: string }) =>
    post<{
      subscribed: boolean;
      category_id: string;
      category_name: string;
      categories: Array<{ category_id: string; category_name: string }>;
    }>("/api/v1/sabha/categories/subscribe", payload),
  toggleLikePost: (postId: string, subscriber_id: string) =>
    post<{ liked: boolean; post_id: string; like_count: number }>(
      `/api/v1/sabha/posts/${encodeURIComponent(postId)}/like`,
      { subscriber_id },
    ),
  shareProductToSabha: (payload: {
    profile_slug: string;
    item_id: string;
    commentary?: string;
    post_type?: "b2b_trade" | "b2c_offer" | "company_news";
    shared_by_label?: string;
    genuineness_confirmed: boolean;
  }) => post<{ post: BusinessPost; detail: string }>("/api/v1/sabha/share-product", payload),
  // Custom Domain Search, Cloudflare for SaaS Connect & Verification
  checkDomains: (name: string, country: string = "IN") =>
    request<DomainCheckResponse>("/api/v1/domains/check", { params: { name, country } }),
  connectCustomDomain: (slug: string, domain: string) =>
    post<{
      custom_domain: string;
      custom_domain_status: "none" | "pending_dns" | "ssl_provisioning" | "active";
      verification_token: string;
      dns_records: Array<{ type: string; host: string; value: string }>;
      detail: string;
    }>(`/api/v1/sites/${encodeURIComponent(slug)}/custom-domain`, { domain }),
  verifyCustomDomain: (slug: string) =>
    post<{
      verified: boolean;
      custom_domain: string;
      custom_domain_status: "none" | "pending_dns" | "ssl_provisioning" | "active";
      verification_level: string;
      detail: string;
    }>(`/api/v1/sites/${encodeURIComponent(slug)}/custom-domain/verify`, {}),
  disconnectCustomDomain: async (slug: string) => {
    const res = await apiFetch(`/api/v1/sites/${encodeURIComponent(slug)}/custom-domain`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Disconnect failed (${res.status})`, res.status);
    return data as { disconnected: boolean; detail: string };
  },
  // City & Industry Business Community Groups
  listGroups: (params?: { q?: string; country?: string; city?: string; industry?: string }) =>
    request<{ total: number; groups: BusinessGroup[] }>("/api/v1/groups", { params }),
  createGroup: (payload: Record<string, unknown>) =>
    post<{ group: BusinessGroup; detail: string }>("/api/v1/groups", payload),
  getGroup: (slug: string) =>
    request<{ group: BusinessGroup; members: GroupMember[]; threads: GroupThread[] }>(
      `/api/v1/groups/${encodeURIComponent(slug)}`,
    ),
  joinGroup: (slug: string, profile_slug: string) =>
    post<{ state: string; detail: string }>(`/api/v1/groups/${encodeURIComponent(slug)}/join`, { profile_slug }),
  createGroupThread: (slug: string, payload: Record<string, unknown>) =>
    post<{ thread: GroupThread; detail: string }>(`/api/v1/groups/${encodeURIComponent(slug)}/threads`, payload),
  // Verified Showcase Profiles, Sabha Pods, Live Help Signal & Open Bounties
  listShowcase: (params?: {
    q?: string;
    profile_type?: string;
    category_tag?: string;
    help_signal?: string;
    country?: string;
  }) => request<{ total: number; count: number; profiles: ShowcaseSummary[] }>("/showcase", { params }),
  getShowcase: (handle: string) => request<ShowcaseProfile>(`/showcase/${encodeURIComponent(handle)}`),
  createShowcase: (payload: Record<string, unknown>) =>
    post<{ id: string; handle: string; verification_level: string; detail: string; pod?: { slug: string; name: string } | null }>(
      "/showcase",
      payload,
    ),
  upvoteShowcase: (handle: string) =>
    post<{ handle: string; upvotes: number }>(`/showcase/${encodeURIComponent(handle)}/upvote`, {}),
  updateHelpSignal: async (handle: string, help_signal: HelpSignal, help_topic?: string) => {
    const res = await apiFetch(`/showcase/${encodeURIComponent(handle)}/signal`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ help_signal, help_topic }),
    });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Signal update failed (${res.status})`, res.status);
    return data as { handle: string; help_signal: HelpSignal; help_topic?: string | null };
  },
  listPods: (handle?: string) =>
    request<{ pods: SabhaPod[] }>("/api/v1/pods", { params: handle ? { handle } : undefined }),
  joinPod: (slug: string, handle: string) =>
    post<{ slug: string; name: string; handle: string; state: string }>(
      `/api/v1/pods/${encodeURIComponent(slug)}/join`,
      { handle },
    ),
  listBounties: (params?: { skill?: string; country?: string }) =>
    request<{ bounties: OpenBounty[] }>("/api/v1/bounties", { params }),
  createBounty: (payload: Record<string, unknown>) =>
    post<{ id: string; title: string; placement: string; status: string; created_at: string }>(
      "/api/v1/bounties",
      payload,
    ),
  applyBounty: (bountyId: string, payload: { applicant_handle: string; pitch: string }) =>
    post<{ id: string; state: string; detail: string }>(
      `/api/v1/bounties/${encodeURIComponent(bountyId)}/apply`,
      payload,
    ),
  addShowcaseLink: (handle: string, payload: { kind: string; url: string; label?: string }) =>
    post<{ state: string; url: string }>(`/showcase/${encodeURIComponent(handle)}/links`, payload),
  claimDomain: (handle: string, payload: { domain: string; method: "dns_txt" | "file" }) =>
    post<{ domain: string; verification_token: string; instructions: string }>(
      `/showcase/${encodeURIComponent(handle)}/domains`,
      payload,
    ),
  uploadShowcaseMedia: async (handle: string, file: File) => {
    const body = new FormData();
    body.append("file", await compressImageForUpload(file));
    const res = await apiFetch(`/showcase/${encodeURIComponent(handle)}/media`, { method: "POST", body });
    const data = await res.json();
    if (!res.ok) throw new ApiError(data.detail || `Upload failed (${res.status})`, res.status);
    return data as { id: string; kind: string; url: string; bytes: number; exif_stripped: boolean; state: string };
  },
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
  allCategories: (params?: { country?: string; q?: string }) =>
    request<AllCategoriesResponse>("/api/v1/categories/all", { params }),
  vartaPricing: () =>
    request<{ brand: string; sanskrit: string; fee_inr: number; currency: string; sabha_free: boolean }>(
      "/api/v1/varta/pricing",
    ),
  vartaCheckout: (payload: {
    profile_slug: string;
    article_kind?: "news" | "event" | "press_release" | "product_launch";
    payment_channel?: "upi_qr" | "razorpay" | "stripe" | "card" | "sandbox_upi";
    payment_reference?: string;
    event_date?: string;
    event_venue?: string;
  }) =>
    post<{ order_id: string; status: string; amount_inr: number; payment_reference: string; detail: string }>(
      "/api/v1/varta/checkout",
      payload,
    ),
  vartaFeed: (params?: { country?: string; q?: string; limit?: number; include_expired?: boolean; profile_slug?: string }) =>
    request<{ total: number; articles: BusinessPost[] }>("/api/v1/varta/feed", { params }),
  vartaArticle: (slugOrId: string) =>
    request<{ article: BusinessPost }>(`/api/v1/varta/article/${encodeURIComponent(slugOrId)}`),
  vartaPublish: (payload: Record<string, unknown>) =>
    post<{ post: BusinessPost; article: BusinessPost; expiry_days: number; expires_at?: string; detail: string }>(
      "/api/v1/varta/publish",
      payload,
    ),
  vartaRenew: (postId: string, payload: { profile_slug: string; varta_order_id: string }) =>
    post<{ ok: boolean; expires_at: string; renewed_count: number; detail: string }>(
      `/api/v1/varta/article/${encodeURIComponent(postId)}/renew`,
      payload,
    ),
  listDownloads: (platform?: string) => {
    const qs = platform ? `?platform=${encodeURIComponent(platform)}` : "";
    return request<{ downloads: DownloadAsset[] }>(`/api/v1/downloads${qs}`);
  },
  trackDownload: (slug: string) =>
    post<{ asset: DownloadAsset }>(`/api/v1/downloads/${encodeURIComponent(slug)}/track`, {}),
  submitContactInquiry: (payload: {
    sender_name: string;
    sender_email?: string;
    sender_phone?: string;
    subject_category: string;
    city?: string;
    country: string;
    related_slug?: string;
    message: string;
  }) => post<ContactInquiryResponse>("/api/v1/contact", payload),
};
