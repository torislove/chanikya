import { renderHome } from "./pages/home.js";
import { renderSearch } from "./pages/search.js";
import { renderDetail } from "./pages/detail.js";
import { renderStudy } from "./pages/study.js";
import { renderNews } from "./pages/news.js";
import { renderAdd } from "./pages/add.js";
import { renderSettings } from "./pages/settings.js";
import { renderBlocking } from "./pages/blocking.js";
import { renderJobs } from "./pages/jobs.js";
import { renderShowcase } from "./pages/showcase.js";
import { renderProfile } from "./pages/profile.js";
import { errorBlock, mount, setNav } from "./ui.js";

const routes = [
  { pattern: /^\/?$/, render: renderHome, nav: "home" },
  { pattern: /^\/search$/, render: renderSearch, nav: "search" },
  { pattern: /^\/business\/([^/]+)$/, render: renderDetail, nav: "search" },
  { pattern: /^\/study$/, render: renderStudy, nav: "study" },
  { pattern: /^\/news$/, render: renderNews, nav: "news" },
  { pattern: /^\/add$/, render: renderAdd, nav: "add" },
  { pattern: /^\/showcase$/, render: renderShowcase, nav: "showcase" },
  { pattern: /^\/u\/([a-z0-9_-]+)$/, render: renderProfile, nav: "showcase" },
  { pattern: /^\/jobs$/, render: renderJobs, nav: "jobs" },
  { pattern: /^\/blocking$/, render: renderBlocking, nav: "blocking" },
  { pattern: /^\/settings$/, render: renderSettings, nav: "settings" },
];

function currentPath() {
  // Route on the path only; the query string belongs to the page.
  const raw = window.location.hash.replace(/^#/, "") || "/";
  return raw.split("?")[0] || "/";
}

async function render() {
  const path = currentPath();
  const match = routes.find((route) => route.pattern.test(path));

  if (!match) {
    setNav(null);
    mount(`<div class="stack"><h1>Not found</h1>${errorBlock("That page does not exist.")}</div>`);
    return;
  }

  setNav(match.nav);
  const params = path.match(match.pattern).slice(1).map(decodeURIComponent);

  try {
    await match.render(params);
  } catch (error) {
    mount(`<div class="stack"><h1>Something went wrong</h1>${errorBlock(error.message)}</div>`);
  }
  document.getElementById("view").focus({ preventScroll: true });
}

window.addEventListener("hashchange", render);

if (!window.location.hash) {
  window.location.replace("#/");
} else {
  render();
}
