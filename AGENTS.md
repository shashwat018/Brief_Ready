# Working in this repository

Read this before changing anything here. It is written for the team and for any AI assistant one of
us is working with, so that everything added from now on arrives in the same shape.

## What this project is

BriefReady turns a vague client message into a brief split into Confirmed, Unclear and Missing, with
the client's own words as the evidence. [README.md](README.md) has the map of every other document.

## The one rule that must never break

**Nothing is shown as Confirmed unless plain code can find the client's own words for it.**

Everything else in this repository serves that promise. So:

- An AI model may summarise, advise, or raise a doubt. It may never confirm a point, and it may never
  put words on a card that the client did not write.
- Figures, currencies, months, weekdays and negations must match the client's text exactly. A
  corrected spelling may be forgiven; a changed number may not.
- A change that would let something reach a card without evidence behind it is wrong, however much
  nicer the output looks. If you think the rule should bend, raise it in the pull request rather
  than bending it quietly.

## Where things go

| What | Where |
| --- | --- |
| Rules engine, evidence checks, the brief | `src/lib/` |
| Screens and components | `src/components/` |
| Routes and API endpoints | `src/app/` |
| Unit tests, beside the code they test | `src/lib/*.test.ts` |
| Browser tests | `tests/e2e/` |
| Reader training data and the accuracy harness | `training/` |
| Longer explanations, one per area | `docs/` |

Each area has one document and one owner: `docs/rules-engine.md`, `docs/ai-pipeline.md`,
`docs/frontend.md`, `docs/testing-and-security.md`. Put a long explanation in the document for its
area, not in a new file at the root.

## How to add work

1. **Branch** as `<yourname>/<short-subject>`, for example `stuti/answer-page`. `main` is protected:
   a pull request and one approving review from somebody else are required.
2. **Commit in small steps**, one idea per commit, so the history shows how the work was built. The
   first line says what changed in plain words, not "update" or "fix". The body says why, and names
   any number you measured. Avoid bulk uploads through the web interface: they land as one commit
   that tells a reader nothing.
3. **Write the test first where you can**, and always write one that fails without your change. A
   change to the rules engine needs a unit test; a change to a screen needs a browser test.
4. **Run the checks before you push:**
   ```bash
   npm test          # unit tests
   npm run typecheck
   npm run lint
   npm run build
   npm run e2e       # browser tests, needs the build first; uses your installed Chrome; without it, run npx playwright install chromium once, then run with CI=1 (Windows: set CI=1 in cmd, $env:CI="1" in PowerShell)
   npm run check     # reader accuracy, only if you touched the reader or its training data
   ```
5. **Update the document for your area** in the same pull request. A feature that is not written up
   is a feature nobody else can review.
6. **Record any AI help** in [AI_NOTES.md](AI_NOTES.md), with who reviewed it.

## How to write things down

Say what is true, including what is not finished. A limit written into the tests and the documents is
worth more than a limit nobody mentions, because the next person loses a day rediscovering it.

- Give the number, not the adjective: "0 wrong refusals across 297 values", not "very accurate".
- When you drop or change something you promised, say so and say why.
- When a measurement surprised you, write down what it was. Several of this project's decisions came
  from a measurement that contradicted the obvious choice.

## While Round 3 is open

The event rule is that the product must be built inside the Round 3 window, which opened at 23:59 on
16 December 2026. Work written before that does not count and must not be committed, including test
data and examples carried over from earlier work. If something of yours predates the window, say so
and write it again rather than moving it in quietly.

---

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
