import { apiFetch } from "./origin";
import type { AngelInvestor, PrefillMatchItem, StartupPitch } from "../types/startupInvestors";

async function jsonReq<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(path, init);
  const data = await res.json();
  if (!res.ok) throw new Error(String(data?.detail || `Request failed (${res.status})`));
  return data as T;
}

export const pitchesApi = {
  pricing: () =>
    jsonReq<{ fee_inr: number; currency: string; featured_days: number; zero_commission: boolean }>(
      "/api/v1/pitches/pricing",
    ),
  checkout: (payload: { startup_name: string; handle?: string; payment_channel?: string }) =>
    jsonReq<{ order: { id: string; payment_reference: string; amount_paise: number }; fee_inr: number; detail: string }>(
      "/api/v1/pitches/checkout",
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) },
    ),
  publish: (payload: Record<string, unknown>) =>
    jsonReq<{ pitch: StartupPitch; detail: string }>("/api/v1/pitches/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  listPitches: (params?: { stage?: string; country?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.stage) qs.set("stage", params.stage);
    if (params?.country && params.country !== "ALL") qs.set("country", params.country);
    if (params?.q) qs.set("q", params.q);
    return jsonReq<{ pitches: StartupPitch[] }>(`/api/v1/pitches${qs.toString() ? `?${qs}` : ""}`);
  },
  listInvestors: (params?: { investor_type?: string; country?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.investor_type) qs.set("investor_type", params.investor_type);
    if (params?.country && params.country !== "ALL") qs.set("country", params.country);
    if (params?.q) qs.set("q", params.q);
    return jsonReq<{ investors: AngelInvestor[] }>(`/api/v1/investors${qs.toString() ? `?${qs}` : ""}`);
  },
  enrollInvestor: (payload: Record<string, unknown>) =>
    jsonReq<{ investor: AngelInvestor; detail: string }>("/api/v1/investors/enroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  prefillMatch: (params: { name: string; city?: string; country?: string }) => {
    const qs = new URLSearchParams({ name: params.name });
    if (params.city) qs.set("city", params.city);
    if (params.country && params.country !== "ALL") qs.set("country", params.country);
    return jsonReq<{ query: string; country: string; matches: PrefillMatchItem[] }>(
      `/api/v1/discovery/prefill-match?${qs}`,
    );
  },
  trackSiteAction: (slug: string, action: "view" | "call" | "whatsapp") =>
    apiFetch(`/api/v1/sites/${encodeURIComponent(slug)}/track-action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    }).catch(() => undefined),
};
