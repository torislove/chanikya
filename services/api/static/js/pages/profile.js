import { api } from "../api.js";
import { errorBlock, esc, loading, mount } from "../ui.js";

const AVAILABILITY = {
  open_for_projects: "Open for projects",
  consulting: "Consulting",
  hiring: "Hiring",
  closed: "Not available",
  unknown: "Availability unknown",
};

export async function renderProfile([handle]) {
  mount(`<div class="stack">${loading("Loading profile…")}</div>`);

  let profile;
  try {
    profile = await api.showcase(handle);
  } catch (error) {
    mount(`<div class="stack"><h1>Profile</h1>${errorBlock(error.message)}</div>`);
    return;
  }

  const verifiedDomain = profile.domains.find((domain) => domain.verified_at);
  const images = profile.media.filter((item) => item.kind === "image");
  const files = profile.media.filter((item) => item.kind === "pdf");

  mount(`
    <div class="stack">
      <section class="panel">
        <div class="row" style="justify-content:space-between; align-items:flex-start">
          <div>
            <h1>${esc(profile.display_name)}</h1>
            <p class="muted small" style="margin:4px 0 0">
              ${esc([profile.headline, profile.city, profile.country === "GB" ? "UK" : profile.country].filter(Boolean).join(" · "))}
            </p>
          </div>
          <span class="tag ${profile.verification_level === "self_listed" ? "warn" : "ok"}">
            ${esc(profile.verification_level.replaceAll("_", " "))}
          </span>
        </div>
        <div class="row" style="margin-top:10px; gap:8px">
          <span class="tag">${esc(AVAILABILITY[profile.availability] || profile.availability)}</span>
          ${verifiedDomain ? `<span class="tag ok">${esc(verifiedDomain.domain)} · domain verified</span>` : ""}
          ${profile.registry_id_masked ? `<span class="tag">${esc(profile.registry_id_masked)}</span>` : ""}
          <span class="tag">${esc(profile.profile_type.replaceAll("_", " "))}</span>
        </div>
        ${profile.bio ? `<p class="small" style="margin:12px 0 0">${esc(profile.bio)}</p>` : ""}
        ${profile.skills.length ? `<p class="small muted" style="margin:8px 0 0">${esc(profile.skills.join(" · "))}</p>` : ""}
      </section>

      ${
        profile.links.length
          ? `<section class="panel">
              <h2>Links</h2>
              <div class="row" style="gap:12px">
                ${profile.links
                  .map(
                    (link) =>
                      `<a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(link.label || link.kind)}</a>`,
                  )
                  .join("")}
              </div>
            </section>`
          : ""
      }

      ${
        images.length
          ? `<section class="panel">
              <h2>Work <span class="tag">${images.length} images</span></h2>
              <div class="cards">
                ${images
                  .map(
                    (item) =>
                      `<figure class="card" style="padding:0; overflow:hidden">
                        <img src="${esc(item.url)}" alt="Portfolio image" style="width:100%; display:block" />
                        <figcaption class="meta" style="padding:8px 10px">${esc(item.width)}×${esc(item.height)} · ${esc(Math.round(item.bytes / 1024))} KB</figcaption>
                      </figure>`,
                  )
                  .join("")}
              </div>
            </section>`
          : ""
      }

      ${
        profile.case_studies.length
          ? `<section class="panel">
              <h2>Case studies</h2>
              <div class="stack">
                ${profile.case_studies
                  .map(
                    (study) => `<div class="source-item">
                      <div class="head"><span class="name">${esc(study.title)}</span></div>
                      <span class="small muted">${esc([study.client_label, study.metric].filter(Boolean).join(" · "))}</span>
                      ${study.outcome ? `<span class="small">${esc(study.outcome)}</span>` : ""}
                    </div>`,
                  )
                  .join("")}
              </div>
            </section>`
          : ""
      }

      <div class="split">
        <section class="panel">
          <h2>Proof of work</h2>
          ${
            profile.proofs.length
              ? `<ul class="small" style="margin:0; padding-left:18px">
                  ${profile.proofs
                    .map(
                      (proof) =>
                        `<li>${esc(proof.proof_class.replaceAll("_", " "))} · ${esc(proof.outcome)}</li>`,
                    )
                    .join("")}
                </ul>`
              : `<p class="small muted" style="margin:0">No proof recorded yet. The badge stays self-listed until one passes.</p>`
          }
          ${files.length ? `<p class="small muted" style="margin:10px 0 0">${files.length} PDF file(s) attached.</p>` : ""}
        </section>

        <section class="panel">
          <h2>Contact</h2>
          <div class="row" style="gap:8px">
            ${
              profile.primary_phone
                ? `<a class="button primary" href="tel:${esc(profile.primary_phone)}">Call</a>`
                : ""
            }
            ${
              profile.whatsapp_enabled && profile.primary_phone
                ? `<a class="button" href="https://wa.me/${esc(profile.primary_phone.replace(/[^0-9]/g, ""))}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`
                : ""
            }
            ${
              profile.public_email
                ? `<a class="button" href="mailto:${esc(profile.public_email)}">Email</a>`
                : ""
            }
          </div>
          <p class="small muted" style="margin:10px 0 0">
            Contact goes direct. Chanikya takes no commission and sells no leads.
          </p>
        </section>
      </div>
    </div>
  `);
}
