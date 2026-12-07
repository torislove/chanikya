// DOM helpers. Every value from the API goes through `esc` or `text`.

export function esc(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function mount(html) {
  const view = document.getElementById("view");
  view.innerHTML = html;
  return view;
}

export function setNav(route) {
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav === route) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
}

export function loading(label = "Loading…") {
  return `<p class="muted">${esc(label)}</p>`;
}

export function errorBlock(message) {
  return `<div class="notice bad" role="alert">${esc(message)}</div>`;
}

export function emptyBlock(message) {
  return `<div class="notice">${esc(message)}</div>`;
}

/** A badge whose label states the evidence class, never a guarantee. */
export function verificationTag(level) {
  const labels = {
    indexed: ["indexed", "warn"],
    self_listed: ["self-listed", "warn"],
    contact_verified: ["contact-verified", "ok"],
    document_checked: ["document-checked", "ok"],
    registry_matched: ["registry-matched", "ok"],
  };
  const [label, tone] = labels[level] || ["unverified", "warn"];
  return `<span class="tag ${tone}">${esc(label)}</span>`;
}

export function trustTag(trust) {
  if (!trust) return "";
  const tone = trust === "direct_verified" ? "ok" : trust === "proxy" ? "warn" : "";
  return `<span class="tag ${tone}">${esc(trust.replaceAll("_", " "))}</span>`;
}

export function country(code) {
  return code === "GB" ? "UK" : code || "";
}

export function money(value) {
  if (typeof value !== "number") return "—";
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function relativeDays(days) {
  if (days === null || days === undefined) return "unknown freshness";
  if (days < 1) return "updated today";
  if (days < 2) return "updated yesterday";
  return `updated ${Math.round(days)} days ago`;
}

export function distance(metres) {
  if (metres === null || metres === undefined) return "";
  return metres < 1000 ? `${Math.round(metres)} m away` : `${(metres / 1000).toFixed(1)} km away`;
}

export function debounce(fn, wait = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}
