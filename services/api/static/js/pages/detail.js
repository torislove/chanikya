import { api } from "../api.js";
import {
  country,
  distance,
  errorBlock,
  esc,
  loading,
  mount,
  relativeDays,
  trustTag,
  verificationTag,
} from "../ui.js";

const LADDER = [
  ["indexed", "Indexed"],
  ["self_listed", "Self-listed"],
  ["contact_verified", "Contact verified"],
  ["document_checked", "Document checked"],
  ["registry_matched", "Registry matched"],
];

function ladder(level) {
  const index = LADDER.findIndex(([key]) => key === level);
  return `<div class="ladder">${LADDER.map(
    ([key, label], position) =>
      `<span class="step ${position <= index ? "on" : ""}">${esc(label)}</span>`,
  ).join("")}</div>`;
}

function contactLine(card) {
  if (!card.primary_contact) return `<span class="muted">No contact channel on record.</span>`;
  const type = card.primary_contact_type;
  let href = null;
  if (type === "phone") href = `tel:${card.primary_contact}`;
  if (type === "whatsapp") href = `https://wa.me/${card.primary_contact.replace(/[^0-9]/g, "")}`;
  if (type === "email") href = `mailto:${card.primary_contact}`;
  if (type === "website") href = card.primary_contact;

  return href
    ? `<a href="${esc(href)}" rel="noopener noreferrer">${esc(card.primary_contact)}</a> ${trustTag(card.primary_contact_trust)}`
    : `${esc(card.primary_contact)} ${trustTag(card.primary_contact_trust)}`;
}

export async function renderDetail([id]) {
  mount(`<div class="stack">${loading("Loading business…")}</div>`);

  let card;
  try {
    card = await api.business(id);
  } catch (error) {
    mount(`<div class="stack"><h1>Business</h1>${errorBlock(error.message)}</div>`);
    return;
  }

  const place = [card.suburb, card.city, card.postcode, country(card.country)]
    .filter(Boolean)
    .join(", ");

  mount(`
    <div class="stack detail">
      <div class="row">
        <a class="button" href="#/search">← Back to search</a>
      </div>

      <section class="panel">
        <div class="row" style="justify-content:space-between">
          <h1>${esc(card.name)}</h1>
          ${verificationTag(card.verification_level)}
        </div>
        <p class="muted small" style="margin:6px 0 0">${esc(place || "Location unknown")}</p>
        ${ladder(card.verification_level)}
        <p class="small muted" style="margin:10px 0 0">
          Each badge names its evidence class. Chanikya is not a law firm and not a KYC provider.
        </p>
      </section>

      <div class="split">
        <section class="panel">
          <h2>Contact</h2>
          <dl>
            <dt>Channel</dt><dd>${contactLine(card)}</dd>
            <dt>Type</dt><dd>${esc(card.primary_contact_type || "—")}</dd>
            <dt>Freshness</dt><dd>${esc(relativeDays(card.freshness_days))}</dd>
            ${card.distance_m != null ? `<dt>Distance</dt><dd>${esc(distance(card.distance_m))}</dd>` : ""}
          </dl>
        </section>

        <section class="panel">
          <h2>Facts on record</h2>
          <dl>
            <dt>Category</dt><dd>${esc(card.category_id || "—")}</dd>
            <dt>Entity kind</dt><dd>${esc(card.kind || "business")}</dd>
            <dt>Registry status</dt><dd>${esc(card.registry_status || "not checked")}</dd>
            <dt>Country</dt><dd>${esc(country(card.country))}</dd>
          </dl>
          <p class="small muted" style="margin:10px 0 0">
            Registry facts are shown with a source and a date. They are not a guarantee of legality or creditworthiness.
          </p>
        </section>
      </div>

      <section class="panel">
        <h2>Is this your business?</h2>
        <p class="small muted" style="margin:0 0 10px">
          Claim it to correct details and add proof. Verification is manual and time-ordered; no badge is granted automatically.
        </p>
        <div class="row">
          <a class="button primary" href="#/add?name=${encodeURIComponent(card.name)}&country=${encodeURIComponent(card.country || "")}">Claim this listing</a>
          <a class="button" href="mailto:corrections@chanikya.example?subject=${encodeURIComponent(`Correction: ${card.name}`)}">Report a problem</a>
        </div>
      </section>
    </div>
  `);
}
