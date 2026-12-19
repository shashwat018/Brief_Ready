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
  await page.getByRole("main").getByRole("link", { name: "Paste a client message" }).first().click();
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

test("the security headers are sent on every page", async ({ request }) => {
  // The answer page matters most: a client fills it in, so no other site may show it inside its own page.
  for (const path of ["/", "/workspace", "/answer"]) {
    const h = (await request.get(path)).headers();
    const csp = h["content-security-policy"];
    // Scripts, data and fonts only from this site; never inside another site's page.
    for (const rule of ["default-src 'self'", "connect-src 'self'", "font-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "form-action 'self'"]) expect(csp, path).toContain(rule);
    expect(csp, path).not.toContain("unsafe-eval");
    expect(h["x-content-type-options"], path).toBe("nosniff");
    // Another site the visitor goes on to learns only our address, never which page they were on.
    expect(h["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"], path).toBe("camera=(), microphone=(), geolocation=()");
    expect(h["x-powered-by"], path).toBeUndefined();
  }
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
  // Right where the freelancer lands after Finish, not only in All details, so a phone user finds it.
  await expect(page.getByRole("button", { name: /^Copy \d+ questions? for the client$/ })).toBeVisible();
  await page.getByRole("button", { name: "Copy the link for your client" }).click();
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

test("the freelancer can skip every step and go straight to the brief", async ({ page }) => {
  await review(page);
  await expect(page.getByText("Nothing here is for you to answer.")).toBeVisible();
  await page.getByRole("button", { name: "Skip to the brief" }).click();
  await expect(page.getByRole("heading", { name: "Still open" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Copy \d+ questions? for the client$/ })).toBeVisible();
  await check(page, "skipped to the brief");
  // All the details open on the brief itself; the questions are one tab away.
  await page.getByRole("button", { name: "All details" }).click();
  await expect(page.getByRole("tab", { name: "Brief", selected: true })).toBeVisible();
});

test("a one line request is not asked back: the thing to make is known at once", async ({ page }) => {
  await page.goto("/workspace");
  await page.locator("#request").fill("I need an advertisement for Coca Cola");
  await page.getByRole("button", { name: "Review this request" }).click();
  await expect(page.getByText("Step 1 of")).toBeVisible();
  await expect(page.getByText("We found this in the client’s message")).toHaveCount(0);
  await expect(page.getByText("Questions your client hasn’t answered yet")).toBeVisible();
});

test("the AI's summary keeps what the client said and drops what they did not", async ({ page }) => {
  // The budget is said plainly. Mumbai and a Friday deadline appear nowhere in the message.
  await aiSays(page, { lines: [{ result: { summary: "The budget is ₹25,000. They are in Mumbai and need it by Friday.", picks: [] } }] });
  await toTheEnd(page);
  await expect(page.getByText("The summary was written by an AI and checked against your client’s words.")).toBeVisible();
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

// The three sentences a report can end with when the AI gives nothing usable. Each says what happened, and
// Try again is offered only where asking again could come out differently.
test("each way the AI can give nothing says what happened, and offers Try again only where it can help", async ({ page }) => {
  // Asked, and the call failed: another try may work.
  await aiSays(page, { lines: [{ error: "failed" }] });
  await toTheEnd(page);
  await expect(page.getByText("The AI could not finish this. BriefReady wrote this report by itself.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();

  // Answered, but nothing in it can be traced to the client's words: a second answer may be worded so it can.
  await page.unroute("**/api/report");
  await aiSays(page, { lines: [{ result: { summary: "They sell running shoes in Delhi and want a mobile app with a loyalty scheme.", picks: [] } }] });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("The AI's answer could not be matched to the client's words. BriefReady wrote this report by itself.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  for (const invented of ["Delhi", "loyalty"]) await expect(page.locator("main")).not.toContainText(invented);

  // No sentences to quote: the same draft would fail the same way, so there is no Try again.
  await page.unroute("**/api/report");
  await aiSays(page, { lines: [{ error: "noquote" }] });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("The message had no sentences the AI could quote. BriefReady wrote this report by itself.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  // The brief and the reply are whole in every case.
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

// ---------- Round 3, I2: the AI as a second reader ----------

/** The AI's second reading of the message, replaced by a fixed answer. */
const aiReads = (page: Page, result: object) =>
  page.route("**/api/analyse", (r) => r.fulfill({ contentType: "application/x-ndjson", body: [{ started: true }, { result }].map((l) => JSON.stringify(l) + "\n").join("") }));

test("where the AI reads a point differently, it becomes a question, and the AI never confirms anything", async ({ page }) => {
  await aiReads(page, {
    projectType: "website", asides: [], request: true,
    points: [
      { slot: "budget", status: "unclear", quotes: ["Budget is ₹25,000"], value: "", reason: "It may not include hosting." },
      // Plain to the AI, open to our reader: it stays open.
      { slot: "features", status: "confirmed", quotes: ["Maybe a blog later"], value: "A blog", reason: "" },
    ],
  });
  await review(page);
  const box = page.getByRole("region", { name: "Where our reader and the AI disagree" });
  await expect(box).toBeVisible();
  await expect(box).toContainText("Budget");
  await expect(box).not.toContainText("hosting");
  await check(page, "readers disagree");
});

test("an AI that never answers costs nothing: the brief is there at once", async ({ page }) => {
  await page.route("**/api/analyse", () => {});
  await page.goto("/workspace");
  await page.locator("#request").fill(REQUEST);
  const started = Date.now();
  await page.getByRole("button", { name: "Review this request" }).click();
  await expect(page.getByText("Step 1 of")).toBeVisible();
  expect(Date.now() - started).toBeLessThan(5000);
  await expect(page.getByRole("region", { name: "Where our reader and the AI disagree" })).toHaveCount(0);
});

test("a message that is not a request gets no brief until the freelancer says it is one", async ({ page }) => {
  await page.goto("/workspace");
  await page.locator("#request").fill("Happy Diwali to you and your family!");
  await page.getByRole("button", { name: "Review this request" }).click();
  await expect(page.getByRole("heading", { name: "This is not a request" })).toBeVisible();
  await expect(page.getByText("Step 1 of")).toHaveCount(0);
  await check(page, "not a request");
  await page.getByRole("button", { name: "It is a request, make the brief" }).click();
  await expect(page.getByText("Step 1 of")).toBeVisible();
  // It stays a request after a reload.
  await page.reload();
  await expect(page.getByRole("heading", { name: "This is not a request" })).toHaveCount(0);
});

test("the AI can say a message that asks for nothing is not a request, and the freelancer still decides", async ({ page }) => {
  await aiReads(page, { projectType: "other", asides: [], points: [], request: false });
  await page.goto("/workspace");
  await page.locator("#request").fill("Our shop opens on 5 January in Pune.");
  await page.getByRole("button", { name: "Review this request" }).click();
  await expect(page.getByRole("heading", { name: "This is not a request" })).toBeVisible();
  await expect(page.getByText("The AI found nothing here that asks for work")).toBeVisible();
  await page.getByRole("button", { name: "Paste another message" }).click();
  await expect(page.locator("#request")).toBeVisible();
});

test("a message that asks for work gets its brief even when the AI says it is not a request", async ({ page }) => {
  await aiReads(page, { projectType: "other", asides: [], points: [], request: false });
  await page.goto("/workspace");
  await page.locator("#request").fill("I need an advertisemenft for Coca-Cola");
  await page.getByRole("button", { name: "Review this request" }).click();
  await expect(page.getByRole("heading", { name: "This is not a request" })).toHaveCount(0);
  await expect(page.getByText("The AI read the message too")).toBeVisible();
});

test("when the readers disagree about the kind of project, both are shown and the freelancer picks", async ({ page }) => {
  await aiReads(page, { projectType: "webapp", asides: [], points: [], request: true });
  await review(page);
  const box = page.getByRole("region", { name: "Which kind of project is it?" });
  await expect(box).toContainText("Our reader says Website, the AI says Web app.");
  await check(page, "two kinds of project");
  await box.getByRole("button", { name: "Web app" }).click();
  await expect(page.getByRole("combobox", { name: "Type of project" })).toHaveValue("webapp");
  await expect(box).toHaveCount(0);
});

/**
 * I1b, highlighting in both directions. The Round 2 proof was user tests with five to eight
 * freelancers, which does not fit a 72 hour window. This is the proof we can run instead: selecting
 * words in the client's message lights the points that rest on them, a narrower selection lights
 * fewer of them, and clearing the selection clears them.
 */
test("selecting words in the request lights the points resting on them", async ({ page }) => {
  await review(page);
  const finish = page.getByRole("button", { name: "Finish", exact: true });
  for (let i = 0; i < 12 && !(await finish.isVisible()); i++) await page.getByRole("button", { name: "Next", exact: true }).click();
  await finish.click();
  await page.getByRole("button", { name: "All details" }).click();
  await page.getByRole("tab", { name: "Review" }).click();

  const said = page.locator("p.said").first();
  await expect(said).toBeVisible();
  const lit = () => page.locator('li.point[data-on="true"]').count();
  const select = (what: "all" | "first" | "none") =>
    page.evaluate((what) => {
      const p = document.querySelector("p.said");
      if (!p) throw new Error("no request text");
      const target = what === "first" ? p.querySelector("span.mark") : p;
      if (!target) throw new Error("no underlined evidence");
      const r = document.createRange();
      r.selectNodeContents(target);
      if (what === "none") r.collapse(true);
      const s = getSelection();
      s?.removeAllRanges();
      s?.addRange(r);
      p.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    }, what);

  expect(await lit()).toBe(0);

  await select("all");
  await expect.poll(lit, { message: "the whole message lights every point with evidence" }).toBeGreaterThan(1);
  const all = await lit();

  await select("first");
  await expect.poll(lit, { message: "one underlined fragment lights fewer points" }).toBeGreaterThan(0);
  expect(await lit()).toBeLessThan(all);

  await select("none");
  await expect.poll(lit, { message: "clearing the selection clears the points" }).toBe(0);
});

// Round 3, from the 19 December freelancer session: her briefs arrive as PDFs.
test("a brief that arrived as a PDF is read in the browser and fills the box", async ({ page }) => {
  await page.goto("/workspace");
  await page.setInputFiles("#brief-file", "tests/e2e/client-brief.pdf");
  await expect(page.locator("#request")).toHaveValue(/small bakery in Pune/, { timeout: 20_000 });
  await expect(page.locator("#request")).toHaveValue(/before Diwali/);
  await page.getByRole("button", { name: "Review this request" }).click();
  await expect(page.getByText("Step 1 of")).toBeVisible();
});

test("a file we do not read says so, and the box is left alone", async ({ page }) => {
  await page.goto("/workspace");
  await page.setInputFiles("#brief-file", { name: "logo.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]) });
  await expect(page.locator("main").getByRole("alert")).toContainText("PDF and plain text");
  await expect(page.locator("#request")).toHaveValue("");
});
