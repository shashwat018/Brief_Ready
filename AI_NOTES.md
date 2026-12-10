# AI use log (for the README's AI disclosure)

Running note of what Claude Code (an AI coding assistant) did in this project. Every item is reviewed by the team member who owns the file before it is merged.

| When (IST) | Files | What the AI did | Owner who reviews |
|---|---|---|---|
| Thu 10 Dec, ~10:45 | `src/lib/contract.ts` | Drafted the shared types from the build plan's section 5.3, plus marked PROPOSED additions. Type checked with `tsc --strict`. | Gagandeepsingh |
| Thu 10 Dec, ~11:00 | Scaffold: `package.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `src/app/*`, `vitest.config.ts`, `tests/contract.test.ts`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, `README.md` stub | Ran `create-next-app` (official template), replaced the starter page with a blank BriefReady page, pinned all dependency versions, added Vitest and a CI workflow (typecheck, lint, test, build, npm audit). | Shashwat |
| Thu 10 Dec, ~18:30 | AI pipeline: `src/app/api/*`, `src/lib/model.ts`, `serve.ts`, `report.ts`, `library.ts`, `analyse.ts`, `lines.ts`, `reply.ts`, the in-browser reader (`own.ts`, `brain.ts`, `brain-weights.ts`, `learn.ts`, `families.ts`, `topics.ts`, `know.ts`) and `training/` | Wrote the code, the training phrases, the advice notes and the tests, directed by Gagandeepsingh. | Gagandeepsingh |
| Thu 10 Dec, ~18:30 | Rules engine: `src/lib/review.ts`, `lexicon.ts`, `types.ts`, `form.ts`, `code.ts` and their tests | Wrote the code and the tests, directed by Gagandeepsingh. Not reviewed by its owner yet. | Suhan |
| Thu 10 Dec, ~18:30 | Data the two parts above need: `src/lib/checklists.ts`, `samples.ts`, `sample-guides.ts` | Wrote the checklists, questions and sample requests, directed by Gagandeepsingh. Not reviewed by its owner yet. | Siddhant |
| Thu 10 Dec, ~19:15 | Evidence Lock and reply set: `src/lib/evidence.ts`, `evidence.test.ts`, `replies.test.ts`, changes in `review.ts` | Wrote the code and both test sets, directed by Gagandeepsingh. Not reviewed by its owner yet. | Suhan |
| Thu 10 Dec, ~19:15 | Groq: `src/lib/model.ts`, `report.ts` | Found and fixed two causes of failed answers, added a second model. Tried with 9 messages on the real service. | Gagandeepsingh |
| Thu 10 Dec, ~19:15 | One app: pages moved from `frontend/` to `src/`, one list on the result page rebuilt for screen readers | Moved the files and joined them with the AI routes. Not reviewed by its owner yet. | Stuti |
| Thu 10 Dec, ~19:15 | `tests/e2e/`, `playwright.config.ts`, `.github/workflows/ci.yml` | Wrote the browser and accessibility tests and added them to CI. | Shashwat |
| Thu 10 Dec, ~19:15 | `README.md`, `ARCHITECTURE.md`, `CONTRIBUTIONS.md`, `docs/user-test.md` | Drafted the documents from the code and the test results. Not reviewed by its owner yet. | Siddhant |
| Thu 10 Dec, evening | Gemini: `src/lib/model.ts`, `model.test.ts`. Send buttons: `src/lib/send.ts`, `send.test.ts`, `src/components/send-with.tsx`. Workflow tree: `src/components/workflow.tsx`, `globals.css` | Wrote the code and the tests, directed by Gagandeepsingh. Gemini was tried with 8 made-up messages on the real service. | Gagandeepsingh, Stuti |
