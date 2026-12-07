import { api } from "../api.js";
import { errorBlock, esc, loading, mount } from "../ui.js";

const LINK_KINDS = ["linkedin", "github", "behance", "dribbble", "x", "orcid", "website", "youtube"];

export async function renderShowcase() {
  mount(`
    <div class="stack">
      <div>
        <h1>Create a showcase profile</h1>
        <p class="muted small" style="margin:6px 0 0">
          A verified portfolio for a business, a professional or a student. Free, and ranked on merit.
        </p>
      </div>

      <form class="panel stack" id="profile-form">
        <div class="field-grid">
          <label>Handle
            <input name="handle" required minlength="3" maxlength="40" placeholder="adityarao" />
          </label>
          <label>Profile type
            <select name="profile_type">
              <option value="business">Business</option>
              <option value="professional">Working professional</option>
              <option value="student_researcher">Student / researcher</option>
            </select>
          </label>
          <label>Display name
            <input name="display_name" required maxlength="120" placeholder="Aditya Rao Photography" />
          </label>
          <label>Country
            <input name="country" maxlength="2" value="IN" />
          </label>
          <label>City
            <input name="city" maxlength="80" placeholder="Ahmedabad" />
          </label>
          <label>Phone (optional)
            <input name="primary_phone" placeholder="+91 98800 11223" />
          </label>
        </div>
        <label>Headline
          <input name="headline" maxlength="160" placeholder="Industrial & product photography" />
        </label>
        <label>About
          <textarea name="bio" maxlength="2000" placeholder="Owner-written. No copied directory text."></textarea>
        </label>
        <label>Skills (comma separated)
          <input name="skills" placeholder="Industrial photography, Retouching, Drone" />
        </label>
        <div class="row">
          <button class="primary" type="submit">Create profile</button>
          <span class="small muted">You can add links, a domain and proof files next.</span>
        </div>
      </form>

      <div id="result"></div>
    </div>
  `);

  const result = document.getElementById("result");
  const form = document.getElementById("profile-form");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    result.innerHTML = loading("Creating…");
    const payload = {
      handle: String(data.get("handle") || "").trim().toLowerCase(),
      profile_type: data.get("profile_type"),
      display_name: String(data.get("display_name") || "").trim(),
      headline: String(data.get("headline") || "").trim() || null,
      bio: String(data.get("bio") || "").trim() || null,
      country: String(data.get("country") || "").trim().toUpperCase(),
      city: String(data.get("city") || "").trim() || null,
      primary_phone: String(data.get("primary_phone") || "").trim() || null,
      skills: String(data.get("skills") || "")
        .split(",")
        .map((skill) => skill.trim())
        .filter(Boolean),
    };
    try {
      const created = await api.createShowcase(payload);
      result.innerHTML = `<div class="notice ok">Profile created · <a href="#/u/${esc(created.handle)}">open @${esc(created.handle)}</a></div>`;
      renderManage(created.handle, result);
    } catch (error) {
      result.innerHTML = errorBlock(error.message);
    }
  });
}

function renderManage(handle, container) {
  container.insertAdjacentHTML(
    "beforeend",
    `<div class="split" style="margin-top:16px">
      <section class="panel stack" id="link-panel">
        <h2>Links</h2>
        <div class="field-grid">
          <label>Kind
            <select id="link-kind">${LINK_KINDS.map((kind) => `<option>${kind}</option>`).join("")}</select>
          </label>
          <label>URL
            <input id="link-url" placeholder="https://linkedin.com/in/…" />
          </label>
        </div>
        <button type="button" id="add-link">Add link</button>
        <div id="link-result" class="small muted"></div>
      </section>

      <section class="panel stack" id="domain-panel">
        <h2>Custom domain</h2>
        <label>Domain
          <input id="domain" placeholder="adityarao.photo" />
        </label>
        <button type="button" id="add-domain">Claim domain</button>
        <div id="domain-result" class="small muted"></div>
      </section>
    </div>

    <section class="panel stack" style="margin-top:16px">
      <h2>Proof of work</h2>
      <p class="small muted" style="margin:0">
        JPG, PNG, WebP, GIF or PDF up to 20 MB. Images are re-encoded to WebP, which removes EXIF and GPS.
        Identity documents are refused.
      </p>
      <input type="file" id="media-file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf" />
      <button type="button" id="upload">Upload</button>
      <div id="media-result" class="small muted"></div>
    </section>`,
  );

  document.getElementById("add-link").addEventListener("click", async () => {
    const target = document.getElementById("link-result");
    try {
      await api.addLink(handle, {
        kind: document.getElementById("link-kind").value,
        url: document.getElementById("link-url").value.trim(),
      });
      target.textContent = "Link added.";
    } catch (error) {
      target.textContent = error.message;
    }
  });

  document.getElementById("add-domain").addEventListener("click", async () => {
    const target = document.getElementById("domain-result");
    try {
      const response = await api.claimDomain(handle, {
        domain: document.getElementById("domain").value.trim(),
        method: "dns_txt",
      });
      target.textContent = response.instructions;
    } catch (error) {
      target.textContent = error.message;
    }
  });

  document.getElementById("upload").addEventListener("click", async () => {
    const target = document.getElementById("media-result");
    const input = document.getElementById("media-file");
    if (!input.files.length) {
      target.textContent = "Choose a file first.";
      return;
    }
    const body = new FormData();
    body.append("file", input.files[0]);
    target.textContent = "Uploading…";
    try {
      const response = await fetch(`/showcase/${encodeURIComponent(handle)}/media`, {
        method: "POST",
        body,
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.detail || `HTTP ${response.status}`);
      target.textContent = `Uploaded · ${payload.kind} · ${Math.round(payload.bytes / 1024)} KB · EXIF stripped: ${payload.exif_stripped}`;
    } catch (error) {
      target.textContent = error.message;
    }
  });
}
