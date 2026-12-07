import { api } from "../api.js";
import { errorBlock, esc, loading, mount } from "../ui.js";

const TYPES = [
  ["", "Any type"],
  ["full_time", "Full time"],
  ["part_time", "Part time"],
  ["contract", "Contract"],
  ["internship", "Internship"],
  ["gig", "Gig / one-off"],
];

const VERIFICATION = {
  unverified: ["New poster", ""],
  contact_verified: ["Contact verified", "ok"],
  employer_verified: ["Employer verified", "ok"],
};

function relative(iso) {
  if (!iso) return "";
  const days = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86400000));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
}

function salaryLabel(job) {
  if (!job.salary_min) return "Pay not stated";
  const amount = Number(job.salary_min).toLocaleString();
  const max = job.salary_max ? `–${Number(job.salary_max).toLocaleString()}` : "+";
  return `${job.salary_currency} ${amount}${max} / ${job.salary_period}`;
}

export async function renderJobs() {
  mount(`
    <div class="stack">
      <div>
        <h1>Karma — jobs</h1>
        <p class="muted small" style="margin:6px 0 0">
          Anyone can post, anyone can apply. A job that charges a fee to apply cannot be listed.
        </p>
      </div>

      <form class="panel row" id="job-filters" style="gap:8px; flex-wrap:wrap; align-items:flex-end">
        <label style="flex:1; min-width:200px">Role or employer
          <input id="f-q" placeholder="welder, designer, delivery" />
        </label>
        <label>Country
          <input id="f-country" maxlength="2" placeholder="IN" style="width:80px" />
        </label>
        <label>City
          <input id="f-city" placeholder="Bengaluru" style="width:150px" />
        </label>
        <label>Type
          <select id="f-type">${TYPES.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select>
        </label>
        <label class="row" style="gap:6px; align-items:center">
          <input type="checkbox" id="f-remote" style="width:auto" /> Remote only
        </label>
        <button class="primary" type="submit">Search</button>
      </form>

      <div id="jobs-list" class="stack">${loading("Loading jobs…")}</div>

      <details class="panel" id="post-job">
        <summary><strong>Post a job</strong> — free, live immediately, expires in 30 days</summary>
        <form class="stack" id="job-form" style="margin-top:14px">
          <div class="field-grid">
            <label>Role title <input name="title" required minlength="3" maxlength="140" /></label>
            <label>Employer <input name="employer_name" required minlength="2" maxlength="120" /></label>
            <label>Country <input name="country" required maxlength="2" value="IN" /></label>
            <label>City <input name="city" maxlength="80" /></label>
            <label>Type
              <select name="job_type">${TYPES.slice(1).map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select>
            </label>
            <label>Category <input name="category_id" maxlength="120" placeholder="any category, your words" /></label>
            <label>Salary from <input name="salary_min" type="number" min="0" /></label>
            <label>Salary to <input name="salary_max" type="number" min="0" /></label>
            <label>Currency <input name="salary_currency" maxlength="3" placeholder="INR" /></label>
            <label>Period
              <select name="salary_period"><option value="month">month</option><option value="year">year</option><option value="day">day</option><option value="hour">hour</option></select>
            </label>
          </div>
          <label class="row" style="gap:6px; align-items:center">
            <input name="is_remote" type="checkbox" style="width:auto" /> This role is remote
          </label>
          <label>Description
            <textarea name="description" required minlength="20" maxlength="4000" placeholder="The actual work, the shift, the requirements. No fees, ever."></textarea>
          </label>
          <div class="field-grid">
            <label>Applications go to
              <select name="apply_channel">
                <option value="in_app">In-app (recommended)</option>
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="link">External link</option>
              </select>
            </label>
            <label>Destination <input name="apply_value" placeholder="hr@company.com or +9198…" /></label>
          </div>
          <div class="row">
            <button class="primary" type="submit">Publish job</button>
            <span class="small muted">No PAN, Aadhaar, SSN or bank details, anywhere.</span>
          </div>
          <div id="job-result"></div>
        </form>
      </details>
    </div>
  `);

  const list = document.getElementById("jobs-list");
  const filters = document.getElementById("job-filters");

  const load = async () => {
    list.innerHTML = loading("Loading jobs…");
    const params = {
      q: document.getElementById("f-q").value.trim() || undefined,
      country: document.getElementById("f-country").value.trim().toUpperCase() || undefined,
      city: document.getElementById("f-city").value.trim() || undefined,
      job_type: document.getElementById("f-type").value || undefined,
      remote: document.getElementById("f-remote").checked ? true : undefined,
      limit: 20,
    };
    try {
      const payload = await api.listJobs(params);
      if (!payload.jobs.length) {
        list.innerHTML = `<div class="notice">No jobs match yet. <strong>Post the first one</strong> — it takes a minute.</div>`;
        return;
      }
      list.innerHTML = `
        <div class="row" style="justify-content:space-between">
          <span class="small muted">${payload.total} open ${payload.total === 1 ? "role" : "roles"}</span>
          <span class="small muted">Newest first · verification orders ties, never money</span>
        </div>
        ${payload.jobs
          .map((job) => {
            const [label, tone] = VERIFICATION[job.verification_state] || ["New poster", ""];
            return `<article class="panel" data-job="${esc(job.id)}">
              <div class="row" style="justify-content:space-between; align-items:flex-start">
                <div>
                  <h3 style="margin:0">${esc(job.title)}</h3>
                  <p class="small muted" style="margin:4px 0 0">
                    ${esc(job.employer_name)} · ${job.is_remote ? "Remote" : esc(job.city || job.country)}
                    · ${esc(job.job_type.replaceAll("_", " "))} · posted ${esc(relative(job.created_at))}
                  </p>
                </div>
                <span class="tag ${tone}">${esc(label)}</span>
              </div>
              <p class="small" style="margin:10px 0 0">${esc(job.description.slice(0, 280))}${job.description.length > 280 ? "…" : ""}</p>
              <div class="row" style="margin-top:10px; gap:10px; flex-wrap:wrap">
                <span class="tag">${esc(salaryLabel(job))}</span>
                ${job.category_id ? `<span class="tag">${esc(job.category_id)}</span>` : ""}
                <span class="tag ${job.expired ? "bad" : ""}">${job.expired ? "closed" : `open until ${esc((job.expires_at || "").slice(0, 10))}`}</span>
                <button type="button" data-apply="${esc(job.id)}">Apply</button>
              </div>
              <div class="apply-slot" data-slot="${esc(job.id)}"></div>
            </article>`;
          })
          .join("")}`;
    } catch (error) {
      list.innerHTML = errorBlock(error.message);
    }
  };

  filters.addEventListener("submit", (event) => {
    event.preventDefault();
    load();
  });

  list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-apply]");
    if (!button) return;
    const id = button.dataset.apply;
    const slot = list.querySelector(`[data-slot="${id}"]`);
    if (!slot || slot.innerHTML) return;
    slot.innerHTML = `
      <form class="stack" style="margin-top:12px" data-apply-form="${esc(id)}">
        <div class="field-grid">
          <label>Your name <input name="applicant_name" required minlength="2" maxlength="120" /></label>
          <label>Contact <input name="contact" required minlength="5" maxlength="200" placeholder="phone or email" /></label>
          <label>Portfolio (optional) <input name="portfolio_url" placeholder="https://…" /></label>
        </div>
        <label>Message
          <textarea name="message" required minlength="10" maxlength="3000" placeholder="What you have done that fits this role."></textarea>
        </label>
        <div class="row"><button class="primary" type="submit">Send application</button><span class="small muted">No account needed.</span></div>
        <div class="apply-result"></div>
      </form>`;
  });

  list.addEventListener("submit", async (event) => {
    const form = event.target.closest("[data-apply-form]");
    if (!form) return;
    event.preventDefault();
    const id = form.dataset.applyForm;
    const target = form.querySelector(".apply-result");
    const data = new FormData(form);
    target.innerHTML = loading("Sending…");
    try {
      await api.applyJob(id, {
        applicant_name: String(data.get("applicant_name") || "").trim(),
        contact: String(data.get("contact") || "").trim(),
        message: String(data.get("message") || "").trim(),
        portfolio_url: String(data.get("portfolio_url") || "").trim() || null,
      });
      form.innerHTML = `<div class="notice ok">Application sent to the employer.</div>`;
    } catch (error) {
      target.innerHTML = errorBlock(error.message);
    }
  });

  const postForm = document.getElementById("job-form");
  postForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(postForm);
    const result = document.getElementById("job-result");
    result.innerHTML = loading("Publishing…");
    const number = (value) => (String(value || "").trim() ? Number(value) : null);
    try {
      const response = await api.createJob({
        title: String(data.get("title") || "").trim(),
        employer_name: String(data.get("employer_name") || "").trim(),
        description: String(data.get("description") || "").trim(),
        country: String(data.get("country") || "").trim().toUpperCase(),
        city: String(data.get("city") || "").trim() || null,
        category_id: String(data.get("category_id") || "").trim() || null,
        is_remote: data.get("is_remote") === "on",
        job_type: String(data.get("job_type") || "full_time"),
        salary_min: number(data.get("salary_min")),
        salary_max: number(data.get("salary_max")),
        salary_currency: String(data.get("salary_currency") || "").trim().toUpperCase() || null,
        salary_period: String(data.get("salary_period") || "") || null,
        apply_channel: String(data.get("apply_channel") || "in_app"),
        apply_value: String(data.get("apply_value") || "").trim() || null,
      });
      result.innerHTML = `<div class="notice ok">${esc(response.detail)}</div>`;
      postForm.reset();
      load();
    } catch (error) {
      result.innerHTML = errorBlock(error.message);
    }
  });

  load();
}
