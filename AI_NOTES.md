# AI use log (for the README's AI disclosure)

Running note of what Claude Code (an AI coding assistant) did in this project. Every item is reviewed by the team member who owns the file before it is merged.

| When (IST) | Files | What the AI did | Owner who reviews |
|---|---|---|---|
| Thu 10 Dec, ~10:45 | `src/lib/contract.ts` | Drafted the shared types from the build plan's section 5.3, plus marked PROPOSED additions. Type checked with `tsc --strict`. | Gagandeepsingh |
| Thu 10 Dec, ~11:00 | Scaffold: `package.json`, `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `src/app/*`, `vitest.config.ts`, `tests/contract.test.ts`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, `README.md` stub | Ran `create-next-app` (official template), replaced the starter page with a blank BriefReady page, pinned all dependency versions, added Vitest and a CI workflow (typecheck, lint, test, build, npm audit). | Shashwat |
