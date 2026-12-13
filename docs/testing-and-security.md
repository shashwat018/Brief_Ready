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
| Unit tests | Vitest, in `src/lib` and `tests` | 101 tests in 13 files |
| Browser tests | Playwright, on a 1280 pixel screen and a 360 pixel phone | 7 tests on each, one skipped on the phone because it has no Tab key |
| Accessibility | axe-core on every page the browser tests visit, against WCAG 2.1 A and AA | No violations allowed |
| Reader score | `npm run check` on messages the reader has not seen | 73%, 136 of 187 parts |

The browser tests run with no AI key, so they cost nothing and also show that the site works when the AI does not answer.

## Security

- **Keys stay on the server.** The browser talks only to our own site. The AI is called from the server.
- **Personal data is hidden twice.** The browser hides emails, phone numbers and links before anything is sent, and the server hides them again in case something else calls it.
- **No message is logged.** When the AI fails, the server log gets only the kind of failure, never the text, because error messages from a model can repeat parts of the request.
- **Only our own pages can use the AI.** A request sent from another site is refused (403). A request that is not valid is refused (400). A request that is too long is refused (413).
- **Limits.** 120 reads an hour for each internet address and 500 a day for the whole site. When a limit is reached, our own reader and report still work.
- **Security headers on every page,** checked by a browser test:
  - A Content Security Policy that lets the page load scripts, styles, fonts and data only from this site, and never shows it inside another site's page.
  - `X-Content-Type-Options: nosniff`, a strict referrer policy, no camera, microphone or location, and HTTPS only.
  - No `X-Powered-By` header.
- **Libraries.** `npm audit` finds 0 known vulnerabilities, and CI stops on any serious one.

## Fixed during testing

- A message read by the browser's own reader still used up one of the visitor's 120 reads an hour, although no AI was used. So a finished brief cost two reads and a visitor could finish only 60 briefs an hour. The server now says at once that the browser reads, before it counts. A test sends 80 such reads with a limit of 40 and checks that none is refused. The browser tests pass with a limit of 2 an hour.
- The other fixes from testing, each with a test that fails without it, are listed in [AI_NOTES.md](../AI_NOTES.md): a greeting said back to the client, "We will" and "You will" read the wrong way round, a page joined to the wrong part, true summary sentences dropped, and the saved draft reopened with no word about it.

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
