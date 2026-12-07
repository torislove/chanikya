import { api } from "../api.js";
import {
  country,
  debounce,
  distance,
  emptyBlock,
  errorBlock,
  esc,
  loading,
  mount,
  relativeDays,
  trustTag,
  verificationTag,
} from "../ui.js";

const PAGE = 20;

function readQuery() {
  const hash = window.location.hash.replace(/^#/, "");
  const [, search = ""] = hash.split("?");
  return new URLSearchParams(search);
}

function cardHTML(card) {
  const place = [card.suburb, card.city, country(card.country)].filter(Boolean).join(", ");
  const contact = card.primary_contact
    ? `<div class="row"><span class="contact">${esc(card.primary_contact)}</span>${trustTag(card.primary_contact_trust)}</div>`
    : `<span class="meta">No contact channel on record</span>`;
  return `<article class="card">
    <a class="name" href="#/business/${encodeURIComponent(card.id)}">${esc(card.name)}</a>
    <span class="meta">${esc(place || "Location unknown")}</span>
    ${contact}
    <span class="meta">${esc(relativeDays(card.freshness_days))}${card.distance_m != null ? ` · ${esc(distance(card.distance_m))}` : ""}</span>
    <div class="foot">
      ${verificationTag(card.verification_level)}
      ${card.source === "demo" ? `<span class="tag warn">sample</span>` : ""}
      ${card.registry_status ? `<span class="tag">registry: ${esc(card.registry_status)}</span>` : ""}
    </div>
  </article>`;
}

export async function renderSearch() {
  const params = readQuery();
  const q = params.get("q") || "";
  const mode = params.get("mode") || "auto";
  const filterCountry = params.get("country") || "";
  const filterCity = params.get("city") || "";

  mount(`
    <div class="stack">
      <h1>Search</h1>
      <form id="search-form" role="search" class="stack">
        <div class="searchbar">
          <input id="q" name="q" type="search" value="${esc(q)}" placeholder="Business name, category or niche" aria-label="Search" />
          <button class="primary" type="submit">Search</button>
        </div>
        <div class="filters">
          <label>Country
            <input name="country" maxlength="2" placeholder="IN, US, GB…" value="${esc(filterCountry)}" />
          </label>
          <label>City
            <input name="city" placeholder="Bengaluru" value="${esc(filterCity)}" />
          </label>
          <label>Mode
            <select name="mode">
              ${[["auto", "Auto"], ["b2c", "B2C Local"], ["b2b", "B2B Commercial"]]
                .map(([value, label]) => `<option value="${value}" ${value === mode ? "selected" : ""}>${label}</option>`)
                .join("")}
            </select>
          </label>
          <button type="button" id="live">Live refresh</button>
        </div>
      </form>
      <div class="row" id="actions"></div>
      <div id="live-panel"></div>
      <div id="results">${loading("Searching the index…")}</div>
    </div>
  `);

  const results = document.getElementById("results");
  const actions = document.getElementById("actions");
  const livePanel = document.getElementById("live-panel");

  async function run(offset = 0) {
    results.innerHTML = loading("Searching the index…");
    try {
      const data = await api.search({
        q: q || undefined,
        country: filterCountry || undefined,
        city: filterCity || undefined,
        mode,
        limit: PAGE,
        offset,
      });

      actions.innerHTML = `<span class="small muted">${esc(data.total)} match${data.total === 1 ? "" : "es"}</span>
        ${data.total ? `<a class="button" href="/export/csv?q=${encodeURIComponent(q)}">Export CSV</a>
        <a class="button" href="/export/vcf?q=${encodeURIComponent(q)}">Export contacts</a>` : ""}`;

      if (!data.cards.length) {
        results.innerHTML = emptyBlock(
          "Nothing indexed for that query. Try a wider city, or use Live refresh to look for a business that is not indexed yet.",
        );
        return;
      }
      results.innerHTML = `<div class="cards">${data.cards.map(cardHTML).join("")}</div>`;
    } catch (error) {
      results.innerHTML = errorBlock(error.message);
    }
  }

  document.getElementById("search-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const [key, value] of form.entries()) {
      if (String(value).trim()) next.set(key, String(value).trim().toUpperCase() === String(value).trim() && key === "country" ? String(value).trim().toUpperCase() : String(value).trim());
    }
    window.location.hash = `#/search?${next.toString()}`;
  });

  const debouncedSubmit = debounce(() => {
    document.getElementById("search-form").requestSubmit();
  }, 400);
  document.getElementById("q").addEventListener("input", debouncedSubmit);

  document.getElementById("live").addEventListener("click", () => {
    const term = document.getElementById("q").value.trim();
    if (term.length < 2) {
      livePanel.innerHTML = emptyBlock("Type at least two characters to start a live refresh.");
      return;
    }
    startLive(term, livePanel);
  });

  await run();
}

function startLive(term, container) {
  container.innerHTML = `<div class="notice">Live refresh running… <span id="live-count">0</span> received.</div>
    <div class="cards" id="live-cards" style="margin-top:12px"></div>`;

  const source = new EventSource(
    `/stream?q=${encodeURIComponent(term)}${readQuery().get("country") ? `&country=${encodeURIComponent(readQuery().get("country"))}` : ""}`,
  );
  const cards = document.getElementById("live-cards");
  const counter = document.getElementById("live-count");
  let received = 0;

  source.addEventListener("card", (event) => {
    received += 1;
    counter.textContent = String(received);
    try {
      const card = JSON.parse(event.data);
      if (card.event === "notice") {
        container.prepend(Object.assign(document.createElement("div"), { className: "notice", textContent: card.detail }));
        return;
      }
      cards.insertAdjacentHTML("beforeend", cardHTML({ ...card, source: card.source || "demo" }));
    } catch {
      /* ignore a malformed frame */
    }
  });

  source.addEventListener("error", (event) => {
    if (event.data) {
      try {
        container.prepend(
          Object.assign(document.createElement("div"), {
            className: "notice bad",
            textContent: JSON.parse(event.data).detail,
          }),
        );
      } catch {
        /* ignore */
      }
    }
  });

  source.addEventListener("done", () => source.close());
  source.onerror = () => {
    source.close();
    if (!received) container.innerHTML = errorBlock("Live refresh ended without results.");
  };
}
