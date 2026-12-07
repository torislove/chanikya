import { api } from "../api.js";
import { errorBlock, esc, loading, mount } from "../ui.js";

const REFUSED = [
  "PAN, Aadhaar, SSN, TFN",
  "Emirates ID and passport numbers",
  "Bank account and card details",
  "Raw identity documents",
];

const DHYANA = [
  "No ads and no paid placement, in the UI and in the ranking.",
  "No third-party trackers; the shell reports Zero trackers, and it is true.",
  "No algorithmic feed: headlines are chronological, not engagement-ranked.",
  "No autoplay anywhere.",
  "No ad-block toggle, because there is nothing to block.",
];

export async function renderSettings() {
  mount(`<div class="stack">${loading("Loading settings…")}</div>`);

  let health = "unreachable";
  let pulse = null;
  try {
    const [healthResponse, pulseResponse] = await Promise.all([
      fetch("/health", { headers: { accept: "application/json" } }),
      api.pulse(),
    ]);
    health = healthResponse.ok ? "ok" : `HTTP ${healthResponse.status}`;
    pulse = pulseResponse;
  } catch {
    health = "unreachable";
  }

  mount(`
    <div class="stack">
      <h1>Settings &amp; policy</h1>

      <div class="split">
        <section class="panel">
          <h2>Dhyāna mode <span class="sanskrit">ध्यान</span></h2>
          <ul class="small" style="margin:0; padding-left:18px; color:var(--ink)">
            ${DHYANA.map((line) => `<li>${esc(line)}</li>`).join("")}
          </ul>
        </section>

        <section class="panel">
          <h2>Status</h2>
          <dl class="detail">
            <dt>Local API</dt><dd>${health === "ok" ? `<span class="tag ok">connected</span>` : `<span class="tag bad">${esc(health)}</span>`}</dd>
            <dt>Indexed businesses</dt><dd>${esc(pulse?.businesses ?? "—")}</dd>
            <dt>Countries</dt><dd>${esc(pulse?.countries ?? "—")}</dd>
            <dt>Reachable</dt><dd>${esc(pulse ? `${pulse.reachable_pct}%` : "—")}</dd>
          </dl>
        </section>
      </div>

      <section class="panel">
        <h2>What the name means</h2>
        <table class="glossary">
          <thead>
            <tr><th>Sanskrit term</th><th>Literal meaning</th><th>In this browser</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>Dhyāna <span class="sanskrit">ध्यान</span></td>
              <td>Meditation; sustained, undivided attention</td>
              <td><strong>Dhyāna mode</strong> — the default: search only, no feeds, no ads, no autoplay, reader view, strictest blocking.</td>
            </tr>
          </tbody>
        </table>
        <p class="small muted" style="margin:10px 0 0">
          Work and Study keep their English names on purpose, so a first-time user never has to learn a vocabulary to browse.
          Dhyāna is the one word worth learning: it is the promise, and the mode is exactly it.
        </p>
      </section>

      <section class="panel">
        <h2>Never collected</h2>
        <ul class="small" style="margin:0; padding-left:18px">
          ${REFUSED.map((line) => `<li>${esc(line)}</li>`).join("")}
        </ul>
        <p class="small muted" style="margin:10px 0 0">
          The API refuses these field classes before any row is written, and uploaded documents are never displayed publicly.
        </p>
      </section>

      <section class="panel">
        <h2>About this build</h2>
        <dl class="detail">
          <dt>Product</dt><dd>Chanikya — business &amp; research browser</dd>
          <dt>License</dt><dd>Proprietary, closed source. All rights reserved.</dd>
          <dt>Data</dt><dd>Own index plus openly licensed sources; sample rows are labelled.</dd>
          <dt>Markets</dt><dd>Simulated and labelled; no licensed feed is connected.</dd>
        </dl>
      </section>
    </div>
  `);
}
