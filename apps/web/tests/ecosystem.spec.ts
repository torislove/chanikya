import { expect, test } from "@playwright/test";

test("central search hides stale suggestions and supports keyboard selection", async ({ page }) => {
  await page.route("**/api/v1/suggest*", (route) => {
    const query = new URL(route.request().url()).searchParams.get("q");
    return route.fulfill({
      json: { suggestions: [{ kind: "site", text: query === "tools" ? "Tool Works" : "Apex Solar", route: "/sites" }] },
    });
  });
  await page.route("**/api/v1/sites", (route) => route.fulfill({ json: { sites: [] } }));
  await page.goto("/");
  const search = page.getByRole("combobox", { name: "Search Chanikya" });
  await search.fill("tools");
  await expect(page.getByRole("option", { name: /Tool Works/ })).toBeVisible();
  await search.fill("solar");
  await expect(page.getByRole("option", { name: /Tool Works/ })).toHaveCount(0);
  await expect(page.getByRole("option", { name: /Apex Solar/ })).toBeVisible();
  await search.press("ArrowDown");
  await expect(page.getByRole("listbox").getByRole("option", { selected: true })).toHaveText(/Apex Solar/);
  await search.press("Escape");
  await expect(search).toHaveAttribute("aria-expanded", "false");
  await search.press("ArrowDown");
  await expect(page.getByRole("option", { name: /Apex Solar/ })).toBeVisible();
  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(page).toHaveURL(/#\/sites$/);
});

test("opens Buddhi from the homepage on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /Ask Buddhi AI/ }).click();
  await expect(page.getByPlaceholder(/Ask about businesses/)).toBeVisible();
});

test("shows search results while the AI brief is unavailable and preserves location on exact search", async ({ page }) => {
  await page.route("**/api/v1/buddhi/ask", (route) => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/v1/omni?**", (route) => {
    const exact = new URL(route.request().url()).searchParams.get("exact") === "true";
    return route.fulfill({
      json: {
        parsed: { raw: "solr", corrected_query: "solar", was_corrected: !exact },
        businesses: { cards: [], total: 0 },
        jobs: { items: [], total: 0 },
        sites: [{ slug: "apex", trade_name: "Apex Solar", verification_level: "self_listed", business_type: "manufacturer", category: "Energy", city: "Pune", country: "IN" }],
      },
    });
  });
  await page.goto("/#/omni?q=solr&scope=sites&lat=17&lon=80&radius_m=25000");
  await expect(page.getByText("Apex Solar")).toBeVisible();
  await expect(page.getByRole("button", { name: "Websites & Stores", pressed: true }).last()).toBeVisible();
  await page.getByRole("button", { name: /Search instead for/ }).click();
  await expect(page).toHaveURL(/scope=sites&lat=17&lon=80&radius_m=25000&exact=1/);
  await expect(page.getByRole("button", { name: /Search instead for/ })).toHaveCount(0);
});

test("Sabha reports an outage, retries, and sends post filters", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/v1/feed*", (route) => {
    attempts++;
    return route.fulfill(attempts === 1 ? { status: 503, json: {} } : { json: { posts: [] } });
  });
  await page.goto("/#/feed");
  await expect(page.getByRole("status")).toHaveText("Business posts could not be loaded.");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("status")).toHaveText("No posts match these filters.");
  const request = page.waitForRequest((req) => new URL(req.url()).searchParams.get("q") === "solar");
  await page.getByRole("textbox", { name: "Search Sabha posts" }).fill("solar");
  await request;
  await expect(page.getByRole("status")).toHaveText("No posts match these filters.");
});

test("storefront directory supports keyboard access and clears errors on retry", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/v1/sites", (route) => {
    attempts++;
    return route.fulfill(attempts === 1 ? { status: 503, json: {} } : {
      json: { sites: [{ slug: "apex", trade_name: "Apex Solar", business_type: "manufacturer", category: "Energy", city: "Pune", country: "IN", verification_level: "self_listed" }] },
    });
  });
  await page.goto("/#/sites");
  await expect(page.getByRole("status")).toHaveText("Business websites could not be loaded.");
  await page.getByRole("button", { name: "Try again" }).click();
  const site = page.getByRole("link", { name: "Open website for Apex Solar" });
  await expect(site).toBeVisible();
  await site.focus();
  await site.press("Enter");
  await expect(page).toHaveURL(/#\/b\/apex$/);
});

test("Sabha sends one post and announces a successful publish", async ({ page }) => {
  let publishes = 0;
  await page.route("**/api/v1/sites", (route) => route.fulfill({
    json: { sites: [{ slug: "apex", trade_name: "Apex Solar", city: "Pune" }] },
  }));
  await page.route("**/api/v1/feed", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({ json: { posts: [] } });
      return;
    }
    publishes++;
    expect(route.request().postDataJSON()).toMatchObject({
      profile_slug: "apex",
      title: "New wholesale stock",
      genuineness_confirmed: true,
    });
    await route.fulfill({ status: 201, json: { detail: "Business update published." } });
  });
  await page.goto("/#/feed");
  await page.getByRole("button", { name: "Post Business Update" }).click();
  await page.getByLabel("Posting as").selectOption("apex");
  await page.getByPlaceholder(/Headline/).fill("New wholesale stock");
  await page.getByPlaceholder(/Share honest details/).fill("New wholesale inventory is ready to order.");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Publish to Chanikya Sabha" }).click();
  await expect(page.getByText("Business update published.")).toBeVisible();
  expect(publishes).toBe(1);
});
