// Thin fetch wrapper. Same origin, so no CORS and no token in the browser.

const TIMEOUT_MS = 12000;

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function request(path, { params, ...init } = {}) {
  const url = new URL(path, window.location.origin);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, value);
      }
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    throw new ApiError(
      error.name === "AbortError" ? "The request timed out." : "Cannot reach the local API.",
      0,
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (body && body.detail) {
        detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      /* keep the generic message */
    }
    throw new ApiError(detail, response.status);
  }
  return response;
}

export async function getJSON(path, params) {
  const response = await request(path, { params });
  return response.json();
}

export async function postJSON(path, body) {
  const response = await request(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.json();
}

export const api = {
  search: (params) => getJSON("/search", params),
  business: (id) => getJSON(`/businesses/${encodeURIComponent(id)}`),
  markets: () => getJSON("/markets"),
  news: (params) => getJSON("/news", params),
  pulse: () => getJSON("/pulse"),
  sources: () => getJSON("/sources"),
  submit: (payload) => postJSON("/submissions", payload),
  createShowcase: (payload) => postJSON("/showcase", payload),
  showcase: (handle) => getJSON(`/showcase/${encodeURIComponent(handle)}`),
  addLink: (handle, payload) =>
    postJSON(`/showcase/${encodeURIComponent(handle)}/links`, payload),
  claimDomain: (handle, payload) =>
    postJSON(`/showcase/${encodeURIComponent(handle)}/domains`, payload),
  blockingStatus: (preset) => getJSON("/blocking/status", { preset }),
  gurukulSources: () => getJSON("/gurukul/sources"),
  gurukul: (params) => getJSON("/gurukul/search", params),
  listJobs: (params) => getJSON("/jobs", params),
  createJob: (payload) => postJSON("/jobs", payload),
  applyJob: (id, payload) => postJSON(`/jobs/${encodeURIComponent(id)}/apply`, payload),
};
