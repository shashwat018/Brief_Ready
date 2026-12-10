# BriefReady

Paste a vague client request and get a draft brief that separates what is **Confirmed**, what is **Unclear** and what is **Missing**, with the client's own words as evidence, plus a deliverables checklist and client questions you can copy.

Team Codegasm: Siddhant, Gagandeepsingh, Suhan, Stuti, Shashwat (team leader).

> This README is a stub. Siddhant completes it during the build.

## Run it locally

Needs Node 22 or newer.

```bash
npm install
npm run dev
```

Checks (the same ones CI runs on every pull request):

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Templates, libraries and AI use

- The project was started from the official `create-next-app` template (Next.js 16, TypeScript, Tailwind CSS, ESLint).
- Libraries are pinned in `package.json`; the full list will be summarised here.
- AI assistance (Claude Code) was used during the build. Each use is recorded in `AI_NOTES.md` and summarised here before submission.
