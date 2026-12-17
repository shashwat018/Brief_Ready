import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const REQUEST = "I run a small bakery in Pune and need a modern website with 5 pages so people can order cakes. Budget is ₹25,000. Maybe a blog later. Call me on 98470 12345.";

/** WCAG 2.1 A and AA, and nothing wider than the screen */
async function check(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`), where).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${where} fits the screen`).toBeLessThanOrEqual(0);
}

async function review(page: Page) {
  await page.goto("/workspace");
  await page.locator("#request").fill(REQUEST);
  await page.getByRole("button", { name: "Review this request" }).click();
  await expect(page.getByText("Step 1 of")).toBeVisible();
}

test("the landing page leads to the workspace", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("make it modern");
  await check(page, "landing");
  await page.getByRole("main").getByRole("link", { name: "Review a request" }).first().click();
  await expect(page.locator("#request")).toBeVisible();
});

test("from a pasted message to a brief, without the AI", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/workspace");
  await check(page, "paste");
  await review(page);
  await check(page, "step 1");

  const finish = page.getByRole("button", { name: "Finish", exact: true });
  for (let i = 0; i < 12 && !(await finish.isVisible()); i++) await page.getByRole("button", { name: "Next", exact: true }).click();
  await finish.click();
  const details = page.getByRole("button", { name: "All details" });
  await expect(details).toBeVisible();
  await expect(page.getByText("The AI is not connected.")).toBeVisible();

  const letter = page.getByRole("textbox", { name: "Your reply to the client" });
  await expect(letter).toHaveValue(/25,000/);
  // Never invented, never leaked
  await expect(page.locator("main")).not.toContainText("WordPress");
  expect(await letter.inputValue()).not.toContain("98470");
  // The whole text goes along to the freelancer's own app. The last row belongs to the reply, the first to the questions.
  const sent = async (n: number) => new URL((await page.getByRole("link", { name: "WhatsApp" }).nth(n).getAttribute("href"))!).searchParams.get("text");
  expect(await sent(0)).toContain("1. ");
  expect(await sent(1)).toBe(await letter.inputValue());
  await page.context().route(/wa.me/, (r) => r.fulfill({ body: "WhatsApp" }));
  const [app] = await Promise.all([page.waitForEvent("popup"), page.getByRole("link", { name: "WhatsApp" }).last().click()]);
  await expect(app.locator("body")).toHaveText("WhatsApp");
  await app.close();
  await expect(page.getByText("Opening WhatsApp.")).toBeVisible();
  await check(page, "result");

  await details.click();
  for (const tab of ["Questions", "Brief", "Plan", "Review", "Reply"]) {
    await page.getByRole("tab", { name: tab }).click();
    await check(page, tab);
  }
  expect(errors).toEqual([]);
});

test("the draft survives a reload, says so, and one click deletes it", async ({ page }) => {
  await review(page);
  await page.reload();
  await expect(page.getByText("Step 1 of")).toBeVisible();
  // Coming back, the page says this is the saved draft and offers a new one.
  await expect(page.getByText("This is the request you saved in this browser earlier.")).toBeVisible();
  await page.getByRole("button", { name: "Delete draft" }).click();
  await expect(page.locator("#request")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("briefready-draft"))).toBeNull();
});

test("the message can be sent with the keyboard alone", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones have no Tab key");
  await page.goto("/workspace");
  await page.locator("#request").focus();
  await page.keyboard.type(REQUEST);
  const send = page.getByRole("button", { name: "Review this request" });
  for (let i = 0; i < 15 && !(await send.evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Step 1 of")).toBeVisible();
});

test("the AI routes refuse nonsense and other sites", async ({ request }) => {
  for (const path of ["/api/analyse", "/api/report"]) {
    expect((await request.post(path, { data: "{" })).status()).toBe(400);
    expect((await request.post(path, { data: {}, headers: { "sec-fetch-site": "cross-site" } })).status()).toBe(403);
  }
});

test("the security headers are sent", async ({ request }) => {
  const h = (await request.get("/")).headers();
  const csp = h["content-security-policy"];
  // Scripts, data and fonts only from this site; never inside another site's page.
  for (const rule of ["default-src 'self'", "connect-src 'self'", "font-src 'self'", "object-src 'none'", "frame-ancestors 'none'"]) expect(csp).toContain(rule);
  expect(csp).not.toContain("unsafe-eval");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("leaving and coming back, a new request is one click away", async ({ page }) => {
  await review(page);
  await page.goto("/");
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Start a new request" }).click();
  await expect(page.locator("#request")).toBeVisible();
});

test("the client answers on their own page, and their link fills the brief", async ({ page, context, baseURL }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
  await review(page);
  const finish = page.getByRole("button", { name: "Finish", exact: true });
  for (let i = 0; i < 12 && !(await finish.isVisible()); i++) await page.getByRole("button", { name: "Next", exact: true }).click();
  await finish.click();
  await page.getByRole("button", { name: "All details" }).click();
  await page.getByRole("tab", { name: "Questions" }).click();
  await page.getByRole("button", { name: "Copy answer link" }).click();
  await expect(page.getByText("Answer link copied.")).toBeVisible();
  const ask = await page.evaluate(() => navigator.clipboard.readText());
  expect(ask).toMatch(/\/answer#BRQ1\.[\w-]+$/);
  // The phone number in the request never travels in the link.
  expect(ask).not.toContain("98470");

  // The client, on their phone: no sign in, the same questions, "Not sure" always there.
  const client = await context.newPage();
  client.on("pageerror", (e) => errors.push(e.message));
  await client.goto(new URL(ask).pathname + new URL(ask).hash);
  const questions = client.getByRole("group");
  await expect(questions.first()).toBeVisible();
  await check(client, "answer page");
  const count = await questions.count();
  expect(count).toBeGreaterThan(1);
  for (let i = 0; i < count; i++) await expect(questions.nth(i).getByRole("radio", { name: "Not sure" })).toBeVisible();
  // The first question has choices: tick one. The second is left as "Not sure".
  const first = questions.first();
  const picked = (await first.getByRole("radio").first().locator("..").textContent())!.trim();
  await first.getByRole("radio").first().check();
  // Words written next to a ticked choice go back with it.
  await first.getByRole("textbox").fill("for the cake orders");
  await questions.nth(1).getByRole("radio", { name: "Not sure" }).check();
  await client.getByRole("button", { name: "Make my answer link" }).click();
  await expect(client.getByRole("heading", { name: "Your answers are ready" })).toBeVisible();
  await check(client, "answers ready");
  const back = new URL((await client.getByRole("link", { name: "Send with WhatsApp" }).getAttribute("href"))!).searchParams.get("text")!.match(/https?:\/\/\S+/)![0];
  expect(back).toMatch(/\/workspace#BRA1\./);
  await client.close();

  // Back with the freelancer: the link fills the brief, and only the ticked answer is Confirmed.
  await page.goto(new URL(back).pathname + new URL(back).hash);
  await expect(page.getByText("The client’s answers are in: 1 confirmed")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Questions", selected: true })).toBeVisible();
  const changed = page.getByRole("heading", { name: "What changed" }).locator("xpath=..").getByRole("listitem");
  await expect(changed).toHaveCount(1);
  await expect(changed.first()).toContainText(picked);
  await page.getByRole("tab", { name: "Review" }).click();
  await expect(page.getByText(`${picked}. for the cake orders`).first()).toBeVisible();
  expect(errors).toEqual([]);
});

/** The live site's AI, replaced by a fixed answer: no key, no cost, the same every run. */
const aiSays = (page: Page, answer: { status?: number; lines?: object[]; json?: object }) =>
  page.route("**/api/report", (r) => answer.json
    ? r.fulfill({ status: answer.status, json: answer.json })
    : r.fulfill({ contentType: "application/x-ndjson", body: [{ started: true }, ...answer.lines!].map((l) => JSON.stringify(l) + "\n").join("") }));

async function toTheEnd(page: Page) {
  await review(page);
  const finish = page.getByRole("button", { name: "Finish", exact: true });
  for (let i = 0; i < 12 && !(await finish.isVisible()); i++) await page.getByRole("button", { name: "Next", exact: true }).click();
  await finish.click();
}

test("the AI's summary keeps what the client said and drops what they did not", async ({ page }) => {
  // The budget is said plainly. Mumbai and a Friday deadline appear nowhere in the message.
  await aiSays(page, { lines: [{ result: { summary: "The budget is ₹25,000. They are in Mumbai and need it by Friday.", picks: [] } }] });
  await toTheEnd(page);
  await expect(page.getByText("An AI model wrote the summary, checked against the client’s words.")).toBeVisible();
  await expect(page.getByText("The budget is ₹25,000.", { exact: true })).toBeVisible();
  for (const invented of ["Mumbai", "Friday"]) await expect(page.locator("main")).not.toContainText(invented);
});

test("a busy AI or a reached limit leaves the whole brief, says why, and offers another try", async ({ page }) => {
  await aiSays(page, { lines: [{ error: "busy" }] });
  await toTheEnd(page);
  await expect(page.getByText("The AI is busy right now. BriefReady wrote this report by itself.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Your reply to the client" })).toHaveValue(/25,000/);

  await page.unroute("**/api/report");
  await aiSays(page, { status: 429, json: { error: "limit", minutes: 12 } });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("The AI has reached its limit. Try again in 12 min. BriefReady wrote this report by itself.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Your reply to the client" })).toHaveValue(/25,000/);
});

test("pressing Review twice, and reloading in the middle, break nothing", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/workspace");
  await page.locator("#request").fill(REQUEST);
  await page.getByRole("button", { name: "Review this request" }).dblclick();
  await expect(page.getByText("Step 1 of")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  const step = await page.getByText(/Step \d+ of/).textContent();
  await page.reload();
  await expect(page.getByText("This is the request you saved in this browser earlier.")).toBeVisible();
  await expect(page.getByText(step!)).toBeVisible();
  expect(errors).toEqual([]);
});
