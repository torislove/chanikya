import { api } from "../api.js";
import { errorBlock, esc, mount } from "../ui.js";

const COUNTRIES = ["IN", "US", "GB", "AU", "AE"];

function initial() {
  const params = new URLSearchParams(window.location.hash.split("?")[1] || "");
  return {
    name: params.get("name") || "",
    country: params.get("country") || "IN",
  };
}

export async function renderAdd() {
  const prefill = initial();

  mount(`
    <div class="stack">
      <div>
        <h1>Add your business</h1>
        <p class="muted small" style="margin:6px 0 0">About three minutes. Free, and no badge is granted automatically.</p>
      </div>

      <div class="notice">
        Never enter PAN, Aadhaar, SSN, TFN, Emirates ID, passport or bank details.
        They are refused by the API and are never stored.
      </div>

      <form class="stack panel" id="add-form">
        <div class="field-grid">
          <label>Business name
            <input name="name" required minlength="2" maxlength="200" value="${esc(prefill.name)}" />
          </label>
          <label>Country
            <select name="country">
              ${COUNTRIES.map(
                (code) => `<option value="${code}" ${code === prefill.country ? "selected" : ""}>${code}</option>`,
              ).join("")}
            </select>
          </label>
          <label>City
            <input name="city" maxlength="80" placeholder="Bengaluru" />
          </label>
          <label>Category
            <input name="category_id" maxlength="60" placeholder="health.diagnostics" />
          </label>
        </div>

        <label>What do you do?
          <textarea name="about" maxlength="2000" placeholder="Owner-written description. No copied directory text."></textarea>
        </label>

        <div class="field-grid">
          <label>Contact type
            <select name="contact_type">
              <option value="phone">Phone</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Email</option>
              <option value="website">Website</option>
            </select>
          </label>
          <label>Contact value
            <input name="contact_value" placeholder="+91 98800 11223" />
          </label>
        </div>

        <label class="row" style="align-items:flex-start; gap:8px; color:var(--ink)">
          <input name="owner_attested" type="checkbox" required style="width:auto; margin-top:3px" />
          <span class="small">I own or manage this business, and the details I entered are accurate.</span>
        </label>

        <div class="row">
          <button class="primary" type="submit">Submit for review</button>
          <span class="small muted">Manual review, in the order received.</span>
        </div>
      </form>

      <div id="result"></div>
    </div>
  `);

  const form = document.getElementById("add-form");
  const result = document.getElementById("result");
  const button = form.querySelector('button[type="submit"]');

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    result.innerHTML = "";
    button.disabled = true;
    button.textContent = "Submitting…";

    const data = new FormData(form);
    const contactValue = String(data.get("contact_value") || "").trim();
    const payload = {
      name: String(data.get("name") || "").trim(),
      country: String(data.get("country") || "").trim(),
      city: String(data.get("city") || "").trim() || null,
      category_id: String(data.get("category_id") || "").trim() || null,
      about: String(data.get("about") || "").trim() || null,
      owner_attested: data.get("owner_attested") === "on",
      contacts: contactValue
        ? [{ type: String(data.get("contact_type")), value: contactValue }]
        : [],
    };

    try {
      const response = await api.submit(payload);
      result.innerHTML = `<div class="notice ok">
        <strong>Submitted.</strong> Reference ${esc(response.id.slice(0, 8))} · state <code>${esc(response.state)}</code>.
        ${esc(response.detail)}
      </div>`;
      form.reset();
    } catch (error) {
      result.innerHTML = errorBlock(error.message);
    } finally {
      button.disabled = false;
      button.textContent = "Submit for review";
    }
  });
}
