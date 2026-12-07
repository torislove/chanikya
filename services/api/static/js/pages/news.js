import { api } from "../api.js";
import { emptyBlock, errorBlock, esc, loading, mount } from "../ui.js";

const COUNTRIES = [
  ["", "All countries"],
  ["IN", "India"],
  ["US", "United States"],
  ["GB", "UK"],
  ["AU", "Australia"],
  ["AE", "UAE"],
];

const SECTORS = [
  ["", "All sectors"],
  ["finance", "Finance"],
  ["tech", "Tech"],
  ["manufacturing", "Manufacturing"],
  ["retail", "Retail"],
  ["real_estate", "Real estate"],
  ["logistics", "Logistics"],
  ["energy", "Energy"],
  ["policy", "Policy"],
];

export async function renderNews() {
  const params = new URLSearchParams(window.location.hash.split("?")[1] || "");
  const countryFilter = params.get("country") || "";
  const sector = params.get("sector") || "";

  mount(`
    <div class="stack">
      <h1>Business news</h1>
      <p class="muted small" style="margin:0">Headlines, source and timestamp only. No article bodies, no copied summaries.</p>

      <div class="filters">
        <label>Country
          <select id="country">
            ${COUNTRIES.map(
              ([value, label]) => `<option value="${value}" ${value === countryFilter ? "selected" : ""}>${label}</option>`,
            ).join("")}
          </select>
        </label>
        <label>Sector
          <select id="sector">
            ${SECTORS.map(
              ([value, label]) => `<option value="${value}" ${value === sector ? "selected" : ""}>${label}</option>`,
            ).join("")}
          </select>
        </label>
      </div>

      <div id="news">${loading("Loading headlines…")}</div>
    </div>
  `);

  async function load() {
    const target = document.getElementById("news");
    target.innerHTML = loading("Loading headlines…");
    try {
      const items = await api.news({
        country: document.getElementById("country").value || undefined,
        sector: document.getElementById("sector").value || undefined,
        limit: 50,
      });
      if (!items.length) {
        target.innerHTML = emptyBlock(
          "No stored headlines match that filter. Run the news worker to ingest live feeds.",
        );
        return;
      }
      target.innerHTML = `<ul class="newslist">${items
        .map(
          (item) => `<li>
            <a class="h" href="${esc(item.canonical_url)}" target="_blank" rel="noopener noreferrer">${esc(item.headline)}</a>
            <span class="m">${esc(
              [item.sector_tag || "unclassified", item.country_tag || "global", item.source_name, item.published_at ? new Date(item.published_at).toLocaleString() : "undated"].join(" · "),
            )}</span>
          </li>`,
        )
        .join("")}</ul>`;
    } catch (error) {
      target.innerHTML = errorBlock(error.message);
    }
  }

  for (const id of ["country", "sector"]) {
    document.getElementById(id).addEventListener("change", () => {
      const next = new URLSearchParams();
      const c = document.getElementById("country").value;
      const s = document.getElementById("sector").value;
      if (c) next.set("country", c);
      if (s) next.set("sector", s);
      window.location.hash = `#/news${next.toString() ? `?${next}` : ""}`;
    });
  }

  await load();
}
