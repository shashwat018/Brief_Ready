import assert from "node:assert/strict";
import { test } from "vitest";
import { sendLinks } from "./send.ts";

test("the whole message reaches WhatsApp, Gmail and the email app", () => {
  const text = "Hi & welcome! 50% first?\n1. Pages #1 + ₹25,000 🎂", [wa, gmail, mail] = sendLinks(text, "Your project", true);
  assert.equal(new URL(wa.href).searchParams.get("text"), text);
  assert.equal(new URL(gmail.href).searchParams.get("body"), text);
  assert.equal(new URL(mail.href).searchParams.get("body"), text.replace("\n", "\r\n"));
  assert.ok(![wa, gmail, mail].some((l) => l.paste));
});

test("a message too long for a link is pasted instead, and half an emoji breaks nothing", () => {
  const long = "word ".repeat(500);
  assert.deepEqual(sendLinks(long, "S", true).map((l) => l.paste), [false, false, true]);
  assert.deepEqual(sendLinks(long, "S", false).map((l) => l.paste), [false, false, false]);
  assert.deepEqual(sendLinks(long.repeat(5), "S", false).map((l) => l.paste), [true, true, true]);
  assert.equal(sendLinks("ok\ud83c", "S", true)[0].href, "https://wa.me/?text=ok");
});
