import { api } from "../api.js";
import { errorBlock, esc, loading, mount } from "../ui.js";

const PRESET_KEY = "chanikya.preset";

export async function renderBlocking() {
  mount(`<div class="stack">${loading("Loading blocking policy…")}</div>`);

  let preset = localStorage.getItem(PRESET_KEY) || "family";
  let status;
  try {
    status = await fetch(`/blocking/status?preset=${encodeURIComponent(preset)}`).then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    });
  } catch (error) {
    mount(`<div class="stack"><h1>Blocking</h1>${errorBlock(error.message)}</div>`);
    return;
  }

  const presets = [
    ["off", "Off", "No filtering. Ads, trackers and adult domains load."],
    ["family", "Family", "Ads, trackers, adult, gambling and malware. SafeSearch enforced."],
    ["strict", "Strict", "Family, plus newly registered and unclassified domains."],
  ];

  mount(`
    <div class="stack">
      <div>
        <h1>Blocking &amp; privacy</h1>
        <p class="muted small" style="margin:6px 0 0">
          Policy is applied to every webview request. Blocked requests are never made.
        </p>
      </div>

      <div class="cards" id="presets">
        ${presets
          .map(
            ([id, label, detail]) => `<button class="card" data-preset="${id}" aria-pressed="${id === preset}" style="text-align:left">
              <span class="tag ${id === preset ? "ok" : ""}">${id === preset ? "ACTIVE" : "PRESET"}</span>
              <span class="name">${esc(label)}</span>
              <span class="meta">${esc(detail)}</span>
            </button>`,
          )
          .join("")}
      </div>

      <section class="panel">
        <h2>Test a URL</h2>
        <form class="row" id="check-form" style="gap:8px">
          <input id="check-url" placeholder="example.com or https://example.com/path" style="flex:1" />
          <button class="primary" type="submit">Check</button>
        </form>
        <div id="check-result" style="margin-top:10px"></div>
      </section>

      <section class="panel">
        <h2>Categories <span class="tag">${esc(status.bundled_domains)} bundled domains</span></h2>
        <div class="stack" style="gap:6px">
          ${status.categories
            .map(
              (category) => `<div class="row" style="justify-content:space-between">
                <span class="small">${esc(category.label)}</span>
                <span class="row" style="gap:6px">
                  <span class="tag">${esc(category.domains)}</span>
                  <span class="tag ${category.active ? "ok" : ""}">${category.active ? "blocked" : "allowed"}</span>
                </span>
              </div>`,
            )
            .join("")}
        </div>
      </section>

      <section class="panel">
        <h2>Honest limits</h2>
        <ul class="small" style="margin:0; padding-left:18px">
          <li>${esc(status.coverage)}. No list blocks every adult site, and a determined user can reach unlisted domains.</li>
          <li>YouTube ads are served from the video stream and cannot be removed inside a browser without breaking playback.</li>
          <li>${esc(status.dns_sinkhole.detail)}</li>
          <li>If the resolver fails, browsing continues unfiltered and the UI says so.</li>
        </ul>
        <p class="small muted" style="margin:10px 0 0">${esc(status.list_policy)}</p>
      </section>
    </div>
  `);

  for (const button of document.querySelectorAll("[data-preset]")) {
    button.addEventListener("click", () => {
      preset = button.dataset.preset;
      localStorage.setItem(PRESET_KEY, preset);
      renderBlocking();
    });
  }

  document.getElementById("check-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const target = document.getElementById("check-result");
    const url = document.getElementById("check-url").value.trim();
    if (!url) return;
    target.innerHTML = loading("Checking…");
    try {
      const decision = await fetch("/blocking/check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, preset }),
      }).then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.detail || `HTTP ${response.status}`);
        return body;
      });
      target.innerHTML = decision.blocked
        ? `<div class="notice ok"><strong>Blocked</strong> · ${esc(decision.category)} · rule <code>${esc(decision.matched_rule)}</code> · host ${esc(decision.host)}</div>`
        : `<div class="notice"><strong>Allowed</strong>${decision.host ? ` · host ${esc(decision.host)}` : ` · ${esc(decision.reason || "not a public URL")}`}</div>`;
    } catch (error) {
      target.innerHTML = errorBlock(error.message);
    }
  });
}
