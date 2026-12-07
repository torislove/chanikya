import { api } from "../api.js";
import { errorBlock, esc, loading, money, mount } from "../ui.js";

const MODES = [
  ["auto", "Auto"],
  ["b2c", "B2C Local"],
  ["b2b", "B2B Commercial"],
];

function tickerRows(snapshot) {
  const rows = Object.entries(snapshot.tickers).map(([name, value]) => {
    const previous = snapshot.previous_close?.[name];
    const up = previous === undefined ? null : value >= previous;
    const tone = up === null ? "" : up ? "up" : "down";
    const arrow = up === null ? "" : up ? "▲" : "▼";
    return `<div class="ticker"><span class="n">${esc(name)}</span>
      <span class="v ${tone}">${esc(money(value))} ${arrow}</span></div>`;
  });
  return rows.join("");
}

function newsRows(items) {
  if (!items.length) {
    return `<li><span class="m">No stored headlines yet. The news worker has not run against live feeds.</span></li>`;
  }
  return items
    .slice(0, 5)
    .map(
      (item) => `<li>
        <a class="h" href="${esc(item.canonical_url)}" target="_blank" rel="noopener noreferrer">${esc(item.headline)}</a>
        <span class="m">${esc([item.sector_tag, item.country_tag, item.source_name].filter(Boolean).join(" · "))}</span>
      </li>`,
    )
    .join("");
}

export async function renderHome() {
  mount(`<div class="stack">${loading("Loading your dashboard…")}</div>`);

  const [markets, pulse, news] = await Promise.allSettled([
    api.markets(),
    api.pulse(),
    api.news({ limit: 5 }),
  ]);

  const marketPanel =
    markets.status === "fulfilled"
      ? `<section class="panel">
           <h2>Markets <span class="tag">${markets.value.simulated ? "sample data" : "live"}</span></h2>
           <div class="tickers">${tickerRows(markets.value)}</div>
           <p class="small muted" style="margin:12px 0 0">
             ${markets.value.simulated
               ? "Simulated prices, labelled as such. No licensed market feed is connected."
               : `As of ${esc(markets.value.as_of)}`}
           </p>
         </section>`
      : `<section class="panel"><h2>Markets</h2>${errorBlock(markets.reason.message)}</section>`;

  const pulsePanel =
    pulse.status === "fulfilled"
      ? `<section class="panel">
           <h2>Index pulse</h2>
           <div class="stats">
             <div class="stat"><div class="n">${esc(pulse.value.businesses)}</div><div class="l">Businesses</div></div>
             <div class="stat"><div class="n">${esc(pulse.value.countries)}</div><div class="l">Countries</div></div>
             <div class="stat"><div class="n">${esc(pulse.value.reachable_pct)}%</div><div class="l">Reachable</div></div>
             <div class="stat"><div class="n">${esc(pulse.value.fresh_pct)}%</div><div class="l">Fresh</div></div>
           </div>
           <p class="small muted" style="margin:12px 0 0">${esc(
             pulse.value.top_cities.map((city) => `${city.city} (${city.count})`).join(" · ") || "No cities indexed yet",
           )}</p>
         </section>`
      : `<section class="panel"><h2>Index pulse</h2>${errorBlock(pulse.reason.message)}</section>`;

  const newsPanel = `<section class="panel">
      <h2>Business news <span class="tag">metadata only</span></h2>
      <ul class="newslist">${news.status === "fulfilled" ? newsRows(news.value) : `<li>${errorBlock(news.reason.message)}</li>`}</ul>
    </section>`;

  mount(`
    <div class="stack">
      <section class="hero">
        <img src="/brand/chanikya-emblem.svg" alt="" width="92" height="92" />
        <h1>Chanikya</h1>
        <p>Business &amp; research, without the noise</p>
      </section>

      <form class="stack" id="home-search" role="search">
        <div class="searchbar">
          <input id="q" name="q" type="search" placeholder="Search businesses, papers, textbooks, materials…" aria-label="Search" autocomplete="off" />
          <button class="primary" type="submit">Search</button>
        </div>
        <div class="modes">
          ${MODES.map(
            ([value, label], index) =>
              `<button class="mode" type="button" data-mode="${value}" aria-pressed="${index === 0}">${label}</button>`,
          ).join("")}
        </div>
      </form>

      <div class="split">${marketPanel}${pulsePanel}</div>
      ${newsPanel}
    </div>
  `);

  let mode = "auto";
  for (const button of document.querySelectorAll("[data-mode]")) {
    button.addEventListener("click", () => {
      mode = button.dataset.mode;
      for (const other of document.querySelectorAll("[data-mode]")) {
        other.setAttribute("aria-pressed", String(other === button));
      }
    });
  }

  document.getElementById("home-search").addEventListener("submit", (event) => {
    event.preventDefault();
    const q = document.getElementById("q").value.trim();
    window.location.hash = `#/search?q=${encodeURIComponent(q)}&mode=${mode}`;
  });
}
