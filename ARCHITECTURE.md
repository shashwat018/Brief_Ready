# Architecture

One Next.js app. No database, no accounts.

```mermaid
flowchart LR
  M[Client's message] --> R[Reader in the browser]
  R --> E[Evidence rules]
  E --> Q[Boxes and questions]
  M -- personal data hidden --> S[/api/analyse/] --> G2[AI model, Groq]
  G2 -- second reading, can only add doubt --> Q
  Q --> B[Brief, plan and reply]
  Q -- Finish, personal data hidden --> A[/api/report/]
  A --> N[Note library] --> G[AI model, Groq]
  G --> C[Checks on the AI's words]
  C --> B
  C -. nothing usable or no answer .-> B
```

## Where things are

| Path | What it holds |
|---|---|
| `src/app/page.tsx`, `src/app/workspace/` | Landing page and the product |
| `src/app/api/analyse`, `src/app/api/report` | The two AI routes. `src/lib/serve.ts` has their limits |
| `src/components/` | The screens. `steps.tsx` has the pages with boxes and the result |
| `src/lib/brain.ts`, `own.ts`, `learn.ts` | The reader: cutting, sorting, deciding, learning from corrections |
| `src/lib/evidence.ts`, `review.ts`, `lexicon.ts` | The rules: quotes, vague words, missing decisions, question order, matching replies |
| `src/lib/library.ts` | 94 advice notes and the search over them |
| `src/lib/model.ts`, `report.ts` | What the AI is asked, and the checks on what it returns |
| `src/lib/checklists.ts`, `know.ts` | Decisions, questions and plans for 8 kinds of project |
| `training/` | Example phrases, the trainer and the check messages |
| `tests/e2e/` | Browser and accessibility tests |

## Evidence rules (I1)

`evidenceAt` finds a quote in two steps:

1. **Exact.** Only capital letters, spacing and the shape of quote marks may differ. Whole words only, so "25" never matches inside "250".
2. **With a typo.** Models often correct spelling when they copy. Same words, same order, at most one word in four with one wrong letter, only in words of five letters or more. Numbers, number words, dates, currency signs and words like "not" or "nahi" must be identical.

The client's own text at that place is shown, never the copy. Then:

- No quote found: the point is dropped.
- A vague word such as "modern" or "maybe": Unclear.
  `lexicon.ts` holds 168 vague words and 73 hedges, grouped as ISO/IEC/IEEE 29148 groups them:
  quality, speed, amount, comparison and open scope. Each vague word carries the readings to offer the client.
- A "not" right beside the quote that was left out of it: Unclear.
- A value with a figure, currency or date that the quote does not have: replaced by the quote.

## Second reader (I2)

On the live site an AI model reads the same message, with phone numbers, emails and links hidden, through `/api/analyse`.
`compare` in `src/lib/second.ts` sets its reading beside ours:

- Its points pass the same evidence rules first, so only quotes really in the message count.
- A Confirmed point it reads differently becomes Unclear, with a question for the client.
- A detail only it found comes in as Unclear, at most 5 of them.
- It may say a message asks for no work, but only where no word in the client's lines asks for any. It may never say that it does.
- Where the two readers name different kinds of project, both are shown and the freelancer picks.
- Points the freelancer changed, and the client's replies, are never touched.
- The browser waits at most 9 seconds for it. With no answer, the brief stands as our reader made it.

## Client replies (I3)

Answers are matched by their number, by a plainly named package, or by "Looks good" for assumptions. "yes" or "ok" alone is matched to nothing. A "yes" to a question that needs a date stays open.

## Decisions

| Decision | Why | What it costs |
|---|---|---|
| Our own reader in the browser | Free, fast, private, works when no AI answers. It reads every request, on the live site too | 73% on unseen messages (136 of 187 parts) |
| The AI writes a summary, picks notes and gives a second reading that can only add doubt | All three can be checked against the client's words. In our tests a small model added a city and a wrong deadline | The plan and the reply are less tailored |
| Drop a sentence rather than repair it | A missing sentence does no harm, an invented one does | True sentences in other words are sometimes left out |
| Groq with a second model | Each model has its own limit per minute. The second steps in when the first is busy or fails | Two short summaries may differ in style |
| Gemini last, and only with its own key | A third free limit for busy moments. No Gemini key is set on the live site, so it is only an optional setting in the code | On the free plan Google may use the text, so the site says so when the key is set |
| Links that open WhatsApp or email, no sending service | The freelancer reads the text and presses Send. No account or contact list is needed | A text too long for a link has to be pasted |
| Built-in report first, AI after | Nobody waits for the AI, and the demo works offline | The text can change a few seconds after Finish |
| Search with BM25, no vector database | Only 94 notes, no extra service | Finds words, not meanings |
| No database | Nothing to leak, nothing to pay for | No sync between devices, except by brief link |

## Changes from our proposal

| Proposed | Built | Why |
|---|---|---|
| Gemini Flash | Our own reader for every request, and GPT-OSS through Groq for the second reading, the short summary and the advice. Gemini 3.5 Flash-Lite is only an optional setting, not used on the live site | It works without a key and cannot run out during a demo |
| No model training | A small reader trained on our own phrases | It made the version without a key possible |
| A paid AI plan for privacy | Groq's free plan, with personal data hidden first | Cost. Zero Data Retention has to be switched on in the account |
| 50 labelled requests, 30 of them real | 39, none confirmed as real | Still to do |

## Security

- Keys stay on the server. The browser never gets one.
- The AI routes refuse requests that a browser sends from another site, check the format and size, and have limits per address and per day.
- The client's message goes to the model as data. Whatever it makes the model write still has to pass the checks.
- Headers stop other sites from framing the workspace.
