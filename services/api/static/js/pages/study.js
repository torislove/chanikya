import { api } from "../api.js";
import { errorBlock, esc, loading, mount } from "../ui.js";

const PILLARS = [
  ["research", "Papers & research"],
  ["study", "Study & textbooks"],
  ["reference", "Reference"],
  ["code", "Code & documentation"],
];

const POLICY_TONE = {
  metadata: "ok",
  link_out: "warn",
  public_domain: "ok",
};

export async function renderStudy() {
  mount(`<div class="stack">${loading("Loading the source catalogue…")}</div>`);

  let catalogue;
  let gurukul = null;
  try {
    [catalogue, gurukul] = await Promise.all([api.sources(), api.gurukulSources().catch(() => null)]);
  } catch (error) {
    mount(`<div class="stack"><h1>Study</h1>${errorBlock(error.message)}</div>`);
    return;
  }

  const groups = PILLARS.map(([key, label]) => {
    const items = catalogue.sources.filter((source) => source.pillar === key);
    if (!items.length) return "";
    return `<section class="panel">
      <h2>${esc(label)} <span class="tag">${items.length} sources</span></h2>
      ${items
        .map(
          (source) => `<div class="source-item">
            <div class="head">
              <a class="name" href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.name)}</a>
              <span class="tag ${POLICY_TONE[source.policy] || ""}">${esc(source.policy.replaceAll("_", " "))}</span>
              <span class="tag">${esc(source.license)}</span>
            </div>
            <span class="small muted">${esc(source.note)}</span>
          </div>`,
        )
        .join("")}
    </section>`;
  }).join("");

  const gurukulBlock = gurukul
    ? `<section class="panel stack" id="gurukul">
        <div class="row" style="justify-content:space-between;align-items:center">
          <h2>Search free papers &amp; textbooks</h2>
          <span class="tag">${gurukul.sources.length} sources</span>
        </div>
        <form class="row" id="gurukul-form" style="gap:8px">
          <input id="gurukul-q" placeholder="e.g. retrieval augmented generation" style="flex:1" />
          <button class="primary" type="submit">Search</button>
        </form>
        <div class="row small muted" style="gap:14px;flex-wrap:wrap">
          ${gurukul.sources
            .map(
              (source) => `<label class="row" style="gap:6px;align-items:center">
                <input type="checkbox" value="${esc(source.id)}" ${source.default ? "checked" : ""} style="width:auto" />
                <span title="${esc(source.licence)}">${esc(source.label)}</span>
              </label>`,
            )
            .join("")}
        </div>
        <div id="gurukul-result" class="stack" style="gap:10px"></div>
        <p class="small muted" style="margin:0">${esc(gurukul.detail)}</p>
      </section>`
    : "";

  mount(`
    <div class="stack">
      <div>
        <h1>Study &amp; research</h1>
        <p class="muted small" style="margin:6px 0 0">${esc(Object.values(catalogue.policies).join(" "))}</p>
      </div>

      <div class="notice">
        <strong>Dhyāna reader scope.</strong> Extraction works only on pages you can already open.
        It never bypasses a paywall or a login, and clippings stay in your own local vault.
      </div>

      ${gurukulBlock}

      ${groups}

      <section class="panel">
        <h2>What we refuse</h2>
        <p class="small muted" style="margin:0">
          No rehosting of non-commercial textbooks, no ad-stripped video embeds, no bulk copying of
          share-alike text, and no full-text caching where the source license does not allow it.
        </p>
      </section>
    </div>
  `);

  if (!gurukul) return;

  const form = document.getElementById("gurukul-form");
  const result = document.getElementById("gurukul-result");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const query = document.getElementById("gurukul-q").value.trim();
    if (query.length < 2) return;
    const chosen = [...form.querySelectorAll('input[type="checkbox"]:checked')].map((box) => box.value);
    if (!chosen.length) {
      result.innerHTML = errorBlock("Pick at least one source.");
      return;
    }
    result.innerHTML = loading("Searching open sources…");
    try {
      const payload = await api.gurukul({ q: query, sources: chosen.join(","), limit: 8 });
      const errors = payload.errors
        .map((error) => `<span class="tag warn">${esc(error.source)} unavailable</span>`)
        .join(" ");
      result.innerHTML = `
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <span class="small muted">${payload.count} results${payload.cached ? " · cached" : ""}</span>
          ${errors}
        </div>
        ${payload.items
          .map(
            (item) => `<div class="source-item">
              <div class="head">
                <a class="name" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a>
                <span class="tag">${esc(item.source_label)}</span>
                ${item.year ? `<span class="tag">${esc(item.year)}</span>` : ""}
                ${item.open_access ? `<span class="tag ok">open access</span>` : ""}
              </div>
              ${item.authors ? `<span class="small muted">${esc(item.authors)}</span>` : ""}
              ${item.summary ? `<span class="small">${esc(item.summary)}</span>` : ""}
              <span class="small muted">${esc(item.licence)}</span>
            </div>`,
          )
          .join("") || errorBlock("No open results for that query.")}
      `;
    } catch (error) {
      result.innerHTML = errorBlock(error.message);
    }
  });
}
