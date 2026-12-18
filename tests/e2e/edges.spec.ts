import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { packAnswers, packSheet, unpackAnswers } from "../../src/lib/code.ts";

// Round 3: what a stranger or a judge does that the happy path does not. Broken links, links in the wrong place, odd messages.

const REQUEST = "I run a small bakery in Pune and need a website with 5 pages. Budget is ₹25,000.";

/** WCAG 2.1 A and AA, and nothing wider than the screen */
async function check(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => v.id), where).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${where} fits the screen`).toBeLessThanOrEqual(0);
}

function watch(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function review(page: Page, text = REQUEST) {
  await page.goto("/workspace");
  await page.locator("#request").fill(text);
  await page.getByRole("button", { name: "Review this request" }).click();
}

test("a question link that was cut off, or has nothing after it, tells the client what to do", async ({ page }) => {
  const errors = watch(page);
  for (const link of ["/answer#BRQ1.abc", "/answer#BRQ1.", "/answer"]) {
    await page.goto(link);
    await expect(page.getByRole("heading", { name: "This link is not complete" }), link).toBeVisible();
    await expect(page.getByText("Ask the person who sent it to send it again.")).toBeVisible();
  }
  await check(page, "a cut off question link");
  expect(errors).toEqual([]);
});

test("a damaged answer link changes nothing in the brief", async ({ page }) => {
  const errors = watch(page);
  await review(page);
  await expect(page.getByText("Step 1 of")).toBeVisible();
  await page.goto("/workspace#BRA1.AAAAAAAAAAAAAAAAAAAAAAAA");
  await expect(page.getByText("This answer link is damaged or incomplete. Ask the client to send it again.")).toBeVisible();
  // The link is taken out of the address bar, so a reload does not try it again.
  expect(new URL(page.url()).hash).toBe("");
  await expect(page.getByText("Step 1 of")).toBeVisible();
  expect(errors).toEqual([]);
});

test("answers to another list of questions, or with no brief open, are not applied", async ({ page }) => {
  const errors = watch(page);
  const answers = await packAnswers({ key: "another list", answers: [{ n: 1, pick: 0 }] });

  // On a new device, with no brief open yet.
  await page.goto(`/workspace#${answers}`);
  await expect(page.getByText("These are a client’s answers. Open the brief you asked them about, then open their link again.")).toBeVisible();

  // With a brief open, but not the list these answers are for.
  await review(page);
  await expect(page.getByText("Step 1 of")).toBeVisible();
  await page.goto(`/workspace#${answers}`);
  await expect(page.getByText("These answers are for a different list of questions, so nothing was changed.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("when both readers find no request, the page says so in plain words", async ({ page }) => {
  await page.route("**/api/analyse", (r) => r.fulfill({
    contentType: "application/x-ndjson",
    body: [{ started: true }, { result: { projectType: "other", asides: [], points: [], request: false } }].map((l) => JSON.stringify(l) + "\n").join(""),
  }));
  await review(page, "Happy Diwali to you and your family!");
  await expect(page.getByRole("heading", { name: "This is not a request" })).toBeVisible();
  await expect(page.getByText("Neither our reader nor the AI found anything here that asks for work")).toBeVisible();
  await check(page, "neither reader found a request");
});

test("a message with no work in it, made into a brief anyway, claims no kind of project", async ({ page }) => {
  await page.route("**/api/analyse", () => {});
  // A festival wish, a thank you and random letters. Before, they came out as a video, a website and branding.
  for (const text of ["Happy Diwali", "Thank you so much ji", "asdfgh"]) {
    // Each one starts from an empty workspace, not the brief the last one left behind.
    if (page.url().startsWith("http")) await page.evaluate(() => localStorage.clear());
    await review(page, text);
    await expect(page.getByRole("heading", { name: "This is not a request" }), text).toBeVisible();
    await page.getByRole("button", { name: "It is a request, make the brief" }).click();
    await expect(page.getByText("Step 1 of")).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Type of project" }), text).toHaveValue("other");
    await expect(page.getByText(/footage/i)).toHaveCount(0);
  }
});

// Found while testing the live site: a long answer made a link the freelancer's side called damaged, and the answers were lost.
test("a client who writes more than the link holds is stopped at 1,000 characters, and their link still opens", async ({ page }) => {
  const errors = watch(page);
  const ask = await packSheet({ key: "k", questions: [{ text: "Tell us about your shop" }] });
  await page.goto(`/answer#${ask}`);
  const box = page.getByRole("textbox");
  await box.fill("We bake cakes and breads in Pune. ".repeat(40));
  const typed = await box.inputValue();
  expect(typed.length).toBe(1000);
  await expect(page.getByText("1,000 of 1,000")).toBeVisible();
  await page.getByRole("button", { name: "Make my answer link" }).click();
  const href = await page.getByRole("link", { name: "Send with WhatsApp" }).getAttribute("href");
  const back = decodeURIComponent(new URL(href!).searchParams.get("text")!).match(/#(BRA1\.\S+)/)![1];
  const answers = await unpackAnswers(back);
  // All of it arrives, as written; only a space at the very end is trimmed, as with every answer.
  expect(answers?.answers[0].text).toBe(typed.trim());
  await check(page, "answers ready after a long answer");
  expect(errors).toEqual([]);
});
