# BriefReady

**Live site:** https://brief-ready-ochre.vercel.app/

Paste a vague client request and get a draft brief that separates what is **Confirmed**, what is **Unclear** and what is **Missing**, with the client's own words as evidence. You also get the questions to ask, a plan and a reply to send.

Made for freelancers who get messages like "I need a modern website, budget around 25k".

Team Codegasm: Siddhant, Gagandeepsingh, Suhan, Stuti, Shashwat (team leader).

## Where to look

| If you want | Go to |
| --- | --- |
| To use it | the live site above, or `npm install && npm run dev` |
| What it does, feature by feature | [FEATURES.md](FEATURES.md) |
| How it is put together | [ARCHITECTURE.md](ARCHITECTURE.md) |
| The three Round 3 improvements | [What Round 3 added](#what-round-3-added), below |
| How the Evidence Lock works, and I1 | [docs/rules-engine.md](docs/rules-engine.md) |
| How the AI is used and kept honest, and I2 | [docs/ai-pipeline.md](docs/ai-pipeline.md) |
| The client answer page, and I3 | [docs/frontend.md](docs/frontend.md) |
| How it was tested and secured | [docs/testing-and-security.md](docs/testing-and-security.md) |
| What we would build next | [ROADMAP.md](ROADMAP.md) |
| Who did what | [CONTRIBUTIONS.md](CONTRIBUTIONS.md) |
| Where AI was used, and who checked it | [AI_NOTES.md](AI_NOTES.md) |
| How to add to this repository | [AGENTS.md](AGENTS.md) |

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
npm run build     # needs internet: it downloads the fonts from Google Fonts
npm run e2e       # browser and accessibility tests, after a build; uses your installed Chrome; without it, run npx playwright install chromium once, then run with CI=1 (Windows: set CI=1 in cmd, $env:CI="1" in PowerShell)
npm run check     # how many parts of whole messages the reader files right
```

CI runs all of them except `npm run check` on every pull request, and `npm audit`.

| What | Result on 18 December 2026 |
|---|---|
| Tampered quotes rejected | 20 of 20 (`src/lib/evidence.test.ts`) |
| Client replies matched to the right question, or to none | 15 of 15 (`src/lib/replies.test.ts`) |
| Parts of unseen messages filed under the right topic | 136 of 187, 73% |
| The same, where the reader was sure | 101 of 118, 86% |
| Automatic accessibility check (axe, WCAG 2.1 A and AA) | No violations in 17 screens and states, at 1280 px and 360 px |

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
- The live site has the AI on. With I2 the message goes to Groq when Review is pressed, for a second reading, and again at Finish. Before it is sent, emails, phone numbers and links are hidden. Names and the rest of the message do reach the AI service.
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
| AI service | GPT-OSS 120B and 20B (OpenAI) through Groq, free plan. This is the only AI service on the live site. It reads the masked message a second time, writes the short summary and picks the advice. Gemini 3.5 Flash-Lite (Google) is an optional third, with no key set on the live site |
| Other AI it can use | Llama 3.1 8B (Meta) through Ollama, or Claude Haiku 5.5 and Sonnet 5.5 (Anthropic). These are optional settings in the code. None is used on the live site |
| Dataset | 39 messages in `training/check.json`. No outside dataset |
| 3D logo | Made in Blender with a script |

## Known limits

- The reader files about 3 of 10 parts under the wrong topic. The freelancer can move them.
- A client who writes with no full stops gets almost no brief. The reader cuts on sentence ends first,
  so one long line stays one thought: a 331 character request naming five separate things came back as
  a single Unclear point, where the same words with full stops added come back as five, sorted into
  overview, features and definition of done. This is how people write on WhatsApp, which the roadmap
  calls our user, and no measurement we have can see it, because all 39 check messages are punctuated.
  Roadmap item 3.
- A sentence the reader files as an aside becomes no point. Asides are usually right, and usually
  pleasantries, but a user test found a real requirement among them: "It would also help if you are
  able to identify the common areas they are found in". An aside phrased as an ask like this one ("it
  would help if you", "can you", "I'd like") is now offered as text left over in the Review tab, so
  the freelancer places it. A requirement worded without such words still leaves the brief without
  a trace. Roadmap item 6.
- The kind of project is wrong on 4 of the 16 messages the reader has not seen. It decides the whole
  checklist, so it is the costliest mistake the reader makes. "Type of project" on the brief changes
  it at any time, and where our reader and the AI disagree the page asks rather than picking.
- Random text or a forwarded advert that happens to contain words asking for work, such as "Need a
  loan?", is read as a project. The AI's "not a request" counts only where no word in the client's
  own lines asks for work, because a false stop on a real request costs the freelancer more than a
  thin brief on something that was not one. Adverts are written in exactly those words: "Need a loan?
  Lowest rates in Pune", "Want 50% off? Hire us today" and "Looking for the best deals this season"
  all pass, where the AI could have stopped them before. None of the 20 non-request examples carries
  an ask word, so the trade is untested in both directions.
- A festival named in an English greeting is no longer read as a deadline, but the Hinglish forms
  still are: "Shubh Diwali" and "Diwali ki shubhkamnayein" become dates where "Happy Diwali" does
  not. The same bug in the wording our own users are most likely to write.
- The check set has no messages confirmed as real clients' messages, and only an AI labelled it. We planned 50, of them 30 real, with two labellers.
- One freelancer has used it, on 19 December 2026. She stopped at the three step form and said she could paste the message into an AI instead, and that her own briefs arrive as PDFs she had no way to open here. Changes followed the same afternoon, listed on the user test page, and she has not seen any of them, so nothing we changed is tested by anyone outside the team. Three students wrote messages for it on 18 December, though not all of them pasted their own: unobserved, self reported and untimed, with three faults, one fixed and two recorded in this list. See [docs/user-test.md](docs/user-test.md).
- A PDF that holds only a scan or a photo of a page has no text to read. BriefReady says so and asks for the words, rather than pasting nothing. Word files are not read either. Roadmap item 15.
- Typos are forgiven only in longer words, and in quotes of two words or more.
- Our free AI plan allows 8,000 tokens a minute for each model, about 5 reports a minute. With both models that is about 10. After that the built-in report is shown.
- The advice notes are general. They are not legal or tax advice.

## What Round 3 added

The three improvements we named at the end of Round 2, all built inside the Round 3 window.

**I1, a harder Evidence Lock** ([docs/rules-engine.md](docs/rules-engine.md)). A Confirmed value can no
longer name a deliverable the client never mentioned. Selecting words in the client's message lights
up every point resting on them. A two word quote is still found when the model corrected one of the
client's words, and a quote the client wrote twice is placed where its point means it.

**I2, a second reader** ([docs/ai-pipeline.md](docs/ai-pipeline.md)). An AI model reads the masked
message independently and its reading is compared with ours. Where the two differ, the point becomes
Unclear with a question for the client. The second reader can only ever raise a doubt: it may move a
point out of Confirmed, never into it, and it may say a message is not a request but never that it
is. It is heard on that only where the client's words ask for nothing: "I need an ad", typos
included, stays a request whatever the AI says. Where the two disagree about the kind of project, both are shown and the freelancer picks.

**I3, a client answer page** ([docs/frontend.md](docs/frontend.md)). The freelancer sends one link.
The client answers on their own phone with no sign in, and the answers travel back inside the link
itself and fill the brief, with Undo. Nothing is stored on a server at any point.

Alongside them, every AI job now ends after 55 seconds inside the platform's own limit, and browser
tests cover pressing Review twice, reloading mid read, a busy model, a reached limit and a model that
never answers at all.

## Next

- Carry the reader's segment position into the brief, so two points quoting the same words highlight
  different occurrences.
- Collect 30 real requests with permission, remove names, and let two people label them, so the
  accuracy numbers below rest on real messages.
- Train the reader again and report the new score on messages it has not seen.
- Add more Indian languages after Hinglish.

[ROADMAP.md](ROADMAP.md) has the full plan, in build order, with what each item costs.

## AI disclosure

Most of the code and documents were written with Claude Code (Anthropic), directed by the team. [AI_NOTES.md](AI_NOTES.md) lists each use and who reviewed it.
