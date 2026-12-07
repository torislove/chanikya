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
  await page.route(/\/api\/v1\/feed(?:\?.*)?$/, (route) => {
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
  await page.route("**/api/v1/feed/publishing-profiles", (route) => route.fulfill({
    json: { sites: [{ slug: "apex", trade_name: "Apex Solar", city: "Pune" }] },
  }));
  await page.route(/\/api\/v1\/feed(?:\?.*)?$/, async (route) => {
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


test("Sabha explains how to publish when there are no owned listings", async ({ page }) => {
  await page.route(/\/api\/v1\/feed(?:\?.*)?$/, (route) => route.fulfill({ json: { posts: [] } }));
  await page.route("**/api/v1/feed/publishing-profiles", (route) => route.fulfill({ json: { sites: [] } }));
  await page.goto("/#/feed");
  await page.getByRole("button", { name: "Post Business Update" }).click();
  await expect(page.getByText(/Open Sabha in the browser where you created/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish to Chanikya Sabha" })).toBeHidden();
});

test("shows the private enquiry inbox only to the listing owner", async ({ page }) => {
  let canManage = false;
  await page.route("**/api/v1/sites/apex", (route) => route.fulfill({
    json: {
      profile: {
        slug: "apex", trade_name: "Apex Solar", country: "IN", city: "Pune",
        business_type: "manufacturer", category: "Energy", verification_level: "self_listed",
      },
      can_manage: canManage, items: [], posts: [], groups: [], inquiries_count: 1,
    },
  }));
  let inboxRequests = 0;
  await page.route("**/api/v1/sites/apex/inquiries", (route) => {
    inboxRequests++;
    return route.fulfill({ json: {
      inquiries: [{
        id: "one", buyer_name: "Buyer Co", buyer_contact: "orders@example.com", quantity: 10,
        inquiry_type: "b2b_quote", message: "Please quote for ten units.",
        created_at: "2026-12-08T00:00:00Z", item_title: "Solar panel",
      }],
    } });
  });
  await page.goto("/#/b/apex");
  await expect(page.getByRole("heading", { name: "Apex Solar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open enquiry inbox" })).toHaveCount(0);
  expect(inboxRequests).toBe(0);

  canManage = true;
  await page.reload();
  await page.getByRole("button", { name: "Open enquiry inbox" }).click();
  const inbox = page.getByRole("region", { name: "Enquiry inbox" });
  await expect(inbox.getByText("orders@example.com")).toBeVisible();
  await expect(inbox.getByText(/Quote request.*Solar panel.*Quantity 10/)).toBeVisible();
});

test("redeems a listing claim and reloads the Sabha publishing profiles", async ({ page }) => {
  let claimed = false;
  await page.route(/\/api\/v1\/feed(?:\?.*)?$/, (route) => route.fulfill({ json: { posts: [] } }));
  await page.route("**/api/v1/feed/publishing-profiles", (route) => route.fulfill({
    json: { sites: claimed ? [{ slug: "existing-site", trade_name: "Existing Business", city: "Pune" }] : [] },
  }));
  await page.route("**/api/v1/sites/existing-site/claim", (route) => {
    expect(route.request().postDataJSON()).toEqual({ code: "Q".repeat(43) });
    claimed = true;
    return route.fulfill({ json: { slug: "existing-site", detail: "Listing access is active in this browser." } });
  });
  await page.goto("/#/feed");
  await page.getByRole("button", { name: "Post Business Update" }).click();
  await page.getByText("Claim or recover a business listing", { exact: true }).click();
  await page.getByLabel("Website slug").fill("existing-site");
  await page.getByLabel("Claim code").fill("Q".repeat(43));
  await page.getByRole("button", { name: "Claim listing" }).click();
  await expect(page.getByText("Listing access is active in this browser.")).toBeVisible();
  await expect(page.getByLabel("Posting as")).toHaveValue("existing-site");
});

test("homepage search modes open people, products, and company news from real result types", async ({ page }) => {
  await page.route("**/api/v1/buddhi/ask", (route) => route.fulfill({ status: 503, json: {} }));
  await page.route("**/api/v1/omni?**", (route) => route.fulfill({
    json: {
      parsed: {},
      businesses: { cards: [], total: 0 },
      jobs: { items: [], total: 0 },
      showcase: [{ handle: "kiran", display_name: "Kiran Sharma", city: "Pune", country: "IN", verification_level: "self_listed" }],
      store_items: [{ id: "solar-panel", title: "Roof solar panel", trade_name: "Solar Store", price_amount: null }],
      posts: [
        { id: "news", title: "Solar team expands", trade_name: "Solar Store", post_type: "company_news" },
        { id: "offer", title: "Weekend discount", trade_name: "Solar Store", post_type: "b2c_offer" },
      ],
    },
  }));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your world of business." })).toBeVisible();
  await page.getByRole("group", { name: "Search category" }).getByRole("button", { name: "People" }).click();
  await page.getByRole("combobox", { name: "Search Chanikya" }).fill("solar");
  await page.getByRole("button", { name: "Search Chanikya", exact: true }).click();
  await expect(page).toHaveURL(/scope=showcase/);
  await expect(page.getByRole("button", { name: /Kiran Sharma/ })).toBeVisible();
  await expect(page.getByText("Roof solar panel")).toHaveCount(0);

  await page.getByRole("button", { name: "Products", exact: true }).click();
  await expect(page.getByText("Roof solar panel")).toBeVisible();
  await page.getByRole("button", { name: "Company news", exact: true }).click();
  await expect(page.getByText("Solar team expands")).toBeVisible();
  await expect(page.getByText("Weekend discount")).toHaveCount(0);
});


test("Sabha exposes feed views, communities, and topics on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(/\/api\/v1\/feed(?:\?.*)?$/, (route) => route.fulfill({ json: { posts: [] } }));
  await page.goto("/#/feed");

  await expect(page.getByRole("heading", { name: "Chanikya Sabha", exact: true })).toBeVisible();
  const views = page.getByRole("navigation", { name: "Sabha feed views" });
  const forYou = views.getByRole("button", { name: "For you" });
  const request = page.waitForRequest((req) => new URL(req.url()).searchParams.get("mode") === "for_you");
  await forYou.click();
  await request;
  await expect(forYou).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("complementary", { name: "Sabha topics" })).toBeVisible();
  await page.getByRole("button", { name: "Communities", exact: true }).click();
  await expect(page).toHaveURL(/#\/groups$/);
});

test("copies a Sabha post link and loads only that post", async ({ page, context }) => {
  const id = "44444444-4444-4444-8444-444444444444";
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => Object.defineProperty(navigator, "share", { value: undefined }));
  await page.route(/\/api\/v1\/feed(?:\?.*)?$/, (route) => {
    const postId = new URL(route.request().url()).searchParams.get("post_id");
    const post = { id, title: "Supplier update", body: "Product available for wholesale.", trade_name: "Solar Store", post_type: "company_news", profile_slug: "solar-store" };
    return route.fulfill({ json: { posts: postId ? [post] : [post, { ...post, id: "other", title: "Second update" }] } });
  });

  await page.goto("/#/feed");
  await page.getByRole("article").filter({ hasText: "Supplier update" }).getByRole("button", { name: "Share post" }).click();
  await expect(page.getByText("Post link copied.")).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(link).hash).toBe("#/feed?post=" + id);
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Supplier update" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Second update" })).toHaveCount(0);
  await page.getByRole("button", { name: "Back to feed" }).click();
  await expect(page.getByRole("heading", { name: "Second update" })).toBeVisible();
});

test("business owners can start a discussion and reply to a comment", async ({ page }) => {
  const id = "55555555-5555-4555-8555-555555555555";
  const comments: Array<{ id: string; parent_id: string | null; body: string }> = [];
  await page.route(/\/api\/v1\/feed(?:\?.*)?$/, (route) => route.fulfill({
    json: { posts: [{ id, title: "Bakery expansion", body: "We are opening a new branch.", trade_name: "Apex Bakery", post_type: "company_news", profile_slug: "apex" }] },
  }));
  await page.route("**/api/v1/feed/publishing-profiles", (route) => route.fulfill({
    json: { sites: [{ slug: "apex", trade_name: "Apex Bakery", city: "Pune" }] },
  }));
  await page.route("**/api/v1/feed/" + id + "/comments", (route) => {
    if (route.request().method() === "POST") {
      const { profile_slug, body, parent_id } = route.request().postDataJSON();
      expect(profile_slug).toBe("apex");
      comments.unshift({ id: "comment-" + comments.length, body, parent_id: parent_id ?? null });
      return route.fulfill({ status: 201, json: {} });
    }
    return route.fulfill({
      json: { comments: comments.map((comment) => ({
        ...comment, trade_name: "Apex Bakery", profile_slug: "apex", created_at: "2026-12-08T00:00:00Z",
      })) },
    });
  });
  await page.goto("/#/feed");
  await page.getByRole("button", { name: "Discussion", exact: true }).click();
  const discussion = page.getByRole("region", { name: "Post discussion" });
  await discussion.getByLabel("Write a comment").fill("The new branch opens in January.");
  await discussion.getByRole("button", { name: "Post comment" }).click();
  await expect(discussion.getByText("The new branch opens in January.")).toBeVisible();
  await discussion.getByRole("button", { name: "Reply", exact: true }).click();
  await discussion.getByLabel("Write a reply").fill("Opening hours will be announced soon.");
  await discussion.getByRole("button", { name: "Post reply" }).click();
  await expect(discussion.getByRole("article").getByText("Opening hours will be announced soon.")).toBeVisible();
  expect(comments[0].parent_id).toBe("comment-0");
});
