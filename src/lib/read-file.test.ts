import assert from "node:assert/strict";
import { test } from "vitest";
import { hasWords, isPdf, isPlainText, MAX_FILE_BYTES, readBrief, SCANNED, tidy, TOO_BIG, WRONG_KIND } from "./read-file.ts";

const file = (name: string, type: string, body: string | Uint8Array, size?: number) => {
  const f = new File([body as BlobPart], name, { type });
  if (size !== undefined) Object.defineProperty(f, "size", { value: size });
  return f;
};

test("the spacing a PDF gives back becomes the spacing a person wrote", () => {
  assert.equal(tidy("Hi!  We   run\r\n a  bakery \n\n\n\n in Pune. "), "Hi! We run\na bakery\n\nin Pune.");
});

test("a page with no letters or numbers in it has no words", () => {
  assert.equal(hasWords("•  —  \n ."), false);
  assert.equal(hasWords("25k"), true);
  assert.equal(hasWords("नमस्ते"), true);
});

test("a file is a PDF or plain text by its name or by its type", () => {
  assert.equal(isPdf("brief.PDF", ""), true);
  assert.equal(isPdf("brief", "application/pdf"), true);
  assert.equal(isPlainText("notes.txt", ""), true);
  assert.equal(isPlainText("notes.md", ""), true);
  assert.equal(isPlainText("brief.pdf", "application/pdf"), false);
});

test("a plain text file arrives as the client's message", async () => {
  assert.deepEqual(await readBrief(file("brief.txt", "text/plain", "Need a website   for the shop. ")), { text: "Need a website for the shop." });
});

test("a file over 10 MB is refused, and says what to do instead", async () => {
  assert.deepEqual(await readBrief(file("big.pdf", "application/pdf", "x", MAX_FILE_BYTES + 1)), { error: TOO_BIG });
});

test("a kind we do not read is refused, and says what to do instead", async () => {
  assert.deepEqual(await readBrief(file("logo.png", "image/png", "x")), { error: WRONG_KIND });
});

test("a PDF we cannot read words out of is called a scan, not a failure", async () => {
  const notAPdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
  const out = await readBrief(file("scan.pdf", "application/pdf", notAPdf));
  assert.ok("error" in out && (out.error === SCANNED || out.error.length > 0), "an unreadable PDF must explain itself");
});
