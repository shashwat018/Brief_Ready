# BriefReady

**Live site:** https://brief-ready-ochre.vercel.app/

Paste a vague client request and get a draft brief that separates what is **Confirmed**, what is **Unclear** and what is **Missing**, with the client's own words as evidence. You also get the questions to ask, a plan and a reply to send.

Made for freelancers who get messages like "I need a modern website, budget around 25k".

Team Codegasm: Siddhant, Gagandeepsingh, Suhan, Stuti, Shashwat (team leader).

## What it promises

- Nothing is Confirmed without a quote or an answer from the client.
- A quote with another number, date, currency or "not" is rejected.
- Advice from BriefReady and additions by the freelancer are never shown as the client's words.
- BriefReady never sets a price.

## Run it

Needs Node 22.18 or newer.

```bash
npm install
npm run dev     # http://localhost:3000
```

It works without any key. To let an AI model help, copy `.env.example` to `.env.local` and follow the notes in it.

## Checks

```bash
npm run typecheck
npm run lint
npm test          # rules, quotes, replies, reader, report checks
npm run build
npm run e2e       # browser and accessibility tests, after a build; uses your installed Chrome
npm run check     # how many parts of whole messages the reader files right
```

CI runs all of them except `npm run check` on every pull request, and `npm audit`.

| What | Result on 12 December 2026 |
|---|---|
| Tampered quotes rejected | 20 of 20 (`src/lib/evidence.test.ts`) |
| Client replies matched to the right question, or to none | 15 of 15 (`src/lib/replies.test.ts`) |
| Parts of unseen messages filed under the right topic | 136 of 187, 73% |
| The same, where the reader was sure | 101 of 118, 86% |
| Automatic accessibility check (axe, WCAG 2.1 A and AA) | No violations on 9 screens, at 1280 px and 360 px |

The first two sets were written with AI help, together with the code they test. They show that the rules hold, not how the product does with real clients. An automatic accessibility check finds only part of all problems.

## How it works

1. **Read.** Our own small model runs in the browser. It cuts the message into parts and gives each part a topic. It knows English and Hinglish.
2. **Check.** Rules look for every quote in the message and decide: Confirmed, Unclear or Missing.
3. **Ask.** The freelancer ticks boxes for what is still open, or sends the questions to the client.
4. **Finish.** The brief, the plan and the reply are there at once. On the live site an AI model (GPT-OSS through Groq) then adds a short summary and picks the advice that fits. Emails, phone numbers and links are hidden before the message is sent to it. Its words are checked against the client's message, and what cannot be traced to the client is left out. If the AI does not answer, BriefReady writes the whole report itself.
5. **Send.** One click opens the reply or the questions in WhatsApp, Gmail or another app, already written. The freelancer chooses the client and presses Send. BriefReady sends nothing itself.

[ARCHITECTURE.md](ARCHITECTURE.md) has the details, the decisions and the reasons.

## Put it online

Any host that runs Next.js works. It needs no database. Set one secret in the host's settings: `GROQ_API_KEY`. Never put it in the code. Without the key the site still works with its own reader and report.

- `GEMINI_API_KEY` is optional, and it is not set on the live site. Gemini 3.5 Flash-Lite then steps in when both Groq models are busy or fail. On its free plan Google may use the text to improve its products, people may read it, and Google says not to send personal or confidential information ([source](https://aistudio.google.com/docs/terms)). The site tells visitors when this key is set. A project with billing turned on does not have this problem.
- Switch on Zero Data Retention in [Groq's data controls](https://console.groq.com/settings/data-controls) first.
- The limits in `READS_PER_HOUR` and `READS_PER_DAY` are counted in the server's memory, so add the host's own rate limit on `/api/*` too.

## Privacy

- Our own reader reads every request in the browser, with no key and no account.
- With the AI off, the message never leaves the browser.
- The live site has the AI on. Before the message is sent to Groq, emails, phone numbers and links are hidden. Names and the rest of the message do reach the AI service.
- BriefReady has no database and does not log messages. The draft stays in the browser, and Delete draft removes it.
- A brief link holds the whole brief. It is packed, not encrypted: anyone who has the link can read it.
- Groq says it does not keep requests by default, but may log some for up to 30 days to solve errors or look into abuse, unless that is switched off ([source](https://console.groq.com/docs/your-data)).

## What we used

| Kind | What |
|---|---|
| Template | `create-next-app` (Next.js, TypeScript, Tailwind CSS, ESLint) |
| Libraries | Next.js, React, Tailwind CSS, three.js, zod, the Anthropic SDK |
| Tests | Vitest, Playwright, axe-core |
| Fonts | Italiana, Hanken Grotesk, Newsreader (Google Fonts) |
| Our own model | Trained in this project with `npm run train` on `training/phrases.txt` |
| AI service | GPT-OSS 120B and 20B (OpenAI) through Groq, free plan. This is the only AI service on the live site, and it writes only the short summary and picks the advice. Gemini 3.5 Flash-Lite (Google) is an optional third, with no key set on the live site |
| Other AI it can use | Llama 3.1 8B (Meta) through Ollama, or Claude Haiku 5.5 and Sonnet 5.5 (Anthropic). These are optional settings in the code. None is used on the live site |
| Dataset | 39 messages in `training/check.json`. No outside dataset |
| 3D logo | Made in Blender with a script |

## AI disclosure

Claude Code (Anthropic) wrote most of the code, tests, training phrases, advice notes and documents, directed by team members. Most check messages were written by a Llama model and labelled by Claude. [AI_NOTES.md](AI_NOTES.md) lists the uses and who reviews each. [CONTRIBUTIONS.md](CONTRIBUTIONS.md) says who did what.

## Known limits

- The reader files about 3 of 10 parts under the wrong topic. The freelancer can move them.
- The check set has no messages confirmed as real clients' messages, and only an AI labelled it. We planned 50, of them 30 real, with two labellers.
- It has not been tested with freelancers yet. The sheet is ready: [docs/user-test.md](docs/user-test.md).
- Typos are forgiven only in longer words, and in quotes of three words or more.
- Our free AI plan allows 8,000 tokens a minute for each model, about 5 reports a minute. With both models that is about 10. After that the built-in report is shown.
- The advice notes are general. They are not legal or tax advice.

## Next

Round 3 improvements, planned and not built yet:

1. *I1, the Evidence Lock* ([docs/rules-engine.md](docs/rules-engine.md)): a key noun check, highlighting in both directions, and short or repeated quotes.
2. *I2, a second reader* ([docs/ai-pipeline.md](docs/ai-pipeline.md)): the AI also reads the masked message behind the same checks, and where the two readers disagree the point becomes a question for the client. It also flags messages that are not requests and a wrong kind of project.
3. *I3, a client answer page* ([docs/frontend.md](docs/frontend.md)): the client ticks answers on their phone, and the answers come back as a link that fills the brief.

Alongside them:

- Test with 5 to 8 freelancers and fix what stops them.
- Collect 30 real requests with permission, remove names, and let two people label them.
- Train the reader again and report the new score on messages it has not seen.
- Add more Indian languages after Hinglish.
