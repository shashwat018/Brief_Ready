# Testing, security and the live site

Owner: Shashwat (team leader). Every line here is checked by a test, by CI or by the site's settings.

## The live site

- https://brief-ready-ochre.vercel.app/ opens without signing in. Vercel Authentication is off.
- Vercel builds the site again each time `main` changes. Nothing reaches `main` without a pull request.
- The only secret is `GROQ_API_KEY`, kept in Vercel's settings. No key is in the code, in `NEXT_PUBLIC_*` settings or in the history of the repository.
- `.env.production` holds only settings that are not secret: the setting that turns on the AI summary, and 120 reads an hour for each internet address, because people at one event often share one address.

## How a change reaches the site

1. A member opens a pull request. Nobody can push to `main` or force push it, and it cannot be deleted.
2. Another member approves it. One approval is required.
3. CI must pass. It runs, in this order: type check, lint, the unit tests, the build, the browser tests on a computer and a phone screen, and `npm audit` for serious security problems.
4. It is merged with a merge commit, so every commit keeps its author.
5. Dependabot opens a pull request each week for libraries that have a new version, at most three at a time.

## The tests

| Kind | What | Count |
|---|---|---|
| Unit tests | Vitest, in `src/lib` and `tests` | 166 tests in 19 files |
| Browser tests | Playwright, on a 1280 pixel screen and a 360 pixel phone | 26 tests on each, one skipped on the phone because it has no Tab key |
| Accessibility | axe-core on every page the browser tests visit, against WCAG 2.1 A and AA | No violations allowed |
| Reader score | `npm run check` on messages the reader has not seen | 73%, 136 of 187 parts |

The browser tests run with no AI key, so they cost nothing and also show that the site works when the AI does not answer. Four of them put a fixed answer where the AI would be, so the path the live site really takes is tested too: a summary sentence the client never said is left out, a busy AI or a reached limit leaves the whole brief with the reason and Try again, each way the AI can give nothing usable says which one it was and offers Try again only where it can help, and pressing Review twice or reloading in the middle breaks nothing. The tests for the AI's second reading (I2) do the same: where the two readers disagree, a message that is not a request, and an AI that never answers.

`tests/e2e/edges.spec.ts` holds what a stranger does that the happy path does not: a question link cut off when it was copied, a damaged answer link, answers to another list of questions or opened with no brief, a message neither reader takes for a request, a greeting made into a brief anyway, the workspace opening on a slow connection, and a client answer longer than the link holds.

## Security

- **Keys stay on the server.** The browser talks only to our own site. The AI is called from the server.
- **Personal data is hidden twice.** The browser hides emails, phone numbers and links before anything is sent, and the server hides them again in case something else calls it.
- **No message is logged.** When the AI fails, the server log gets only the kind of failure: an error's name, a status number or one of our own short reasons such as "time limit". Never its text, because error messages from a model can repeat parts of the request. A test makes four kinds of failure carry the client's words and checks the log for them.
- **What the AI sees (I2).** At Review the masked message goes to Groq for a second reading, and at Finish again for the summary. The brief never waits: the browser gives up on the second reading after 9 seconds. The AI can only add doubt: it never makes anything Confirmed.
- **The client answer page (I3).** The questions and the answers travel in the part of the link after #, which browsers never send to a server, so nothing is stored. Phone numbers, emails and links are taken out of the questions first, search engines are asked not to keep the page, and a damaged or edited link changes nothing.
- **Only our own pages can use the AI.** A request sent from another site is refused (403). A request that is not valid is refused (400). A request that is too long is refused (413).
- **A time limit on the AI.** Every AI job ends after 55 seconds, even one that stops answering. The visitor is told the AI is busy and keeps the built in report. The routes may run for 60 seconds, the most the Vercel Hobby plan allows, so the answer always arrives first.
- **Limits.** 120 reads an hour for each internet address and 500 a day for the whole site. With I2 a finished brief uses two, so that is 60 briefs an hour for one address. When a limit is reached, our own reader and report still work.
- **Security headers on every page,** checked by a browser test:
  - A Content Security Policy that lets the page load scripts, styles, fonts and data only from this site, and never shows it inside another site's page.
  - `X-Content-Type-Options: nosniff`, a strict referrer policy, no camera, microphone or location, and HTTPS only.
  - No `X-Powered-By` header.
- **Libraries.** `npm audit` finds 0 known vulnerabilities, and CI stops on any serious one.

## Fixed during testing

- A message read by the browser's own reader still used up one of the visitor's 120 reads an hour, although no AI was used. So a finished brief cost two reads and a visitor could finish only 60 briefs an hour. The server now says at once that the browser reads, before it counts. A test sends 80 such reads with a limit of 40 and checks that none is refused. The browser tests pass with a limit of 2 an hour.
- A failure that was not one of our own errors went into the server log as it was. A plain string or object thrown with the client's words in it would have put those words in the log. Now only its kind is logged. The test fails without the fix.
- When both readers found no request, the page said "Neither our reader nor the AI found nothing here", which says the opposite. It now says "found anything". The browser test fails without the fix.
- A message with no work in it, such as a festival wish, a thank you, an emoji or random letters, kept the reader's guess at a kind of project. "Happy Diwali" came out as a video and random letters as branding, so a freelancer who said it was a request after all got a full plan for a job nobody asked for. Such a message now starts as "Something else", and the freelancer picks the kind. Found on the live site on 18 December. A unit test with 32 such messages and a browser test with three both fail without the fix.
- A festival wish at the top of a real request became its deadline. "Happy Diwali! Need a logo for my shop by Friday." got the deadline "Happy Diwali" and the warning "The date cannot move". The reader now treats "Happy Diwali", "Merry Christmas" or "Eid Mubarak" as a greeting, while "before Diwali" and "by Eid" are still dates. The reader scores the same on the check sets as before. Found on the live site on 18 December. The unit test fails without the fix.
- A message with nothing to make in it, made into a brief anyway, got a full reply: "Here is how I would do it", the stages, a list of what to send and a promise of a price, all for a job nobody named. Now, when nothing was understood and nothing names what to make, the reply only thanks them and asks what they would like made and by when. Every message in the check set and every example still gets the whole reply. Found on the live site on 18 December. A unit test and a browser test, both failing without the fix.
- A requirement the reader filed as an aside never reached the brief and was not offered as text left over either: "It would also help if you are able to identify the common areas they are found in". Found in a user test on 18 December. An aside phrased as an ask is now offered as text left over; of the 89 long asides in the check set and the examples, only 5 come back, all real asks. The unit test fails without the fix. A requirement worded without such words is still lost, and is listed under Known limits in the README.
- The other fixes from testing, each with a test that fails without it, are listed in [AI_NOTES.md](../AI_NOTES.md): a greeting said back to the client, "We will" and "You will" read the wrong way round, a page joined to the wrong part, true summary sentences dropped, and the saved draft reopened with no word about it.

## Round 3

Built inside the Round 3 window, from 17 December.

- **AI time limit.** Before, an AI call that never answered kept the visitor waiting with no answer at all. Now it ends after 55 seconds with "The AI is busy right now", and the built in report stays. Two tests: a call that never finishes is ended and told to stop, and a slow call that finishes in time is not cut short. The first fails without the fix.
- **Route limit.** Both AI routes were set to run for up to 300 seconds, above the 60 the Vercel Hobby plan allows. They are now set to 60.
- **Tests for the AI path and for doing things twice,** listed under The tests.
- **Security check of I2 and I3.** Read the new AI reading path and the client answer page for what leaves the browser, what is counted and what is logged. Two fixes came out of it, under Fixed during testing.
- **Browser tests for broken and misplaced links,** in `tests/e2e/edges.spec.ts`.
- **Limits tested end to end.** The hourly limit of 40 jobs a visitor, the daily limit of 500 in all, the new day that clears them, and that refused requests use up none of a visitor's hour. Each test fails when the limit code is broken on purpose. The limit answer now also sends `Retry-After`.
- **Security headers on every page,** the workspace and the client answer page included, not only the home page.
- **The report's three ways of giving nothing usable,** each with its own sentence: the AI could not finish, the message had no sentences to quote, and the AI's answer could not be matched to the client's words. One browser test covers all three, and Try again is offered only where asking again could help.

## Completed features, testing, security and the live site

One line each, for the "List of completed features" answer.

- The live site opens without signing in, and builds itself again from `main`.
- `main` is protected: a pull request, one approval and a passing CI are required, and force pushes are blocked.
- CI runs the type check, lint, unit tests, build, browser tests and `npm audit` on every pull request.
- Browser tests on a computer and a phone screen, with an accessibility check on every page.
- Security headers with a strict Content Security Policy, checked by a test.
- The AI routes refuse other sites, requests that are not valid and requests that are too long.
- Limits for each visitor and for the whole site, and the site keeps working when they are reached.
- No message text in any log, and no key in the code or its history.
- Every AI job ends after 55 seconds, and the visitor keeps the built in report.
- Browser tests for the AI path, with a fixed answer in place of the AI.
- Browser tests for cut off, damaged and misplaced links.
- A test that no failure puts the client's words in the server log.
