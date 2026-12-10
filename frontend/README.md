# BriefReady

Paste a client's message. See what they confirmed, what is unclear and what is missing, and copy the questions to send before you quote.

This repository currently holds the frontend. Team Codegasm.

## Run it

```
npm install
npm run dev     # http://localhost:3000
npm test        # rules, quote matching, reply matching
npm run build
```

## Where things are

| Path | What it holds |
|---|---|
| `app/page.tsx` | Landing page |
| `app/workspace/page.tsx` | The product: Review, Brief, Questions, Reply |
| `components/privacy.tsx` | The glass cards, and the 3D logo that springs forward behind them |
| `components/logo-model.tsx` | Loads, lights and draws the 3D logo (three.js) |
| `components/workflow.tsx` | The workflow tree, filled from the bakery example |
| `art/logo.py` | Builds the 3D logo in Blender: `public/logo.glb`, `art/logo.blend` and the still render |
| `components/logo-shapes.ts` | The logo as vector shapes |
| `components/tab-*.tsx` | One file per workspace tab (Questions and Reply share one) |
| `components/setup.tsx` | My terms, packages and flagged words |
| `lib/types.ts` | The data format shared with the backend |
| `lib/checklists.ts` | Decisions, standard questions and safe assumptions for each project type |
| `lib/lexicon.ts` | Vague words, what each could mean, hedges, approximate figures and chat speakers |
| `lib/samples.ts` | Worked examples, labelled by hand |
| `lib/review.ts` | Quote check, missing items, readiness, question order, reply matching, export |
| `lib/analyse.ts` | The one place the frontend asks for an analysis |

## Connecting the backend

Until a backend exists, pasted messages run in rules only mode: vague words and missing decisions are flagged and nothing is marked Confirmed. Plain facts such as a page count or a date are collected so the freelancer can confirm them in one click. The six samples use hand made labels.

To connect a model, add a route and set `NEXT_PUBLIC_ANALYSE_URL=/api/analyse` in `.env.local`.

- Request: `POST { "request": string }`. Emails, phone numbers and links are already masked with `•`, character for character.
- Response: `{ "projectType", "points" }`, as in `Extraction` in `lib/types.ts`. Slot ids come from `lib/checklists.ts`. Do not return missing items; the frontend works them out from the checklist.
- If the route fails or takes over 25 seconds, the app falls back to rules only mode.

The frontend checks every quote again. A point whose quote is not in the message is dropped, and a Confirmed point with a vague word in its quote becomes Unclear.

## Evidence rules

- In a chat tagged `Client:` and `Me:`, the freelancer's own lines are never evidence. The route receives the whole chat, and a quote taken from a `Me:` line is dropped.
- Strict keeps a figure like "around 25k" open. Lenient accepts it and shows it as approximate everywhere.
- An assumption becomes Confirmed only when the client accepts it. Standard assumptions are offered only where the client said nothing.
- Replies are matched by number, by a plainly named package, or by "Looks good" for assumptions. Other parts are only suggested.

## Design rule

The italic serif is used only for the client's own words. Everything BriefReady says is in the sans. Labels always carry text and an icon or line style, never colour alone.

## Disclosures

- Libraries: Next.js, React, Tailwind CSS, three.js. Fonts: Italiana, Hanken Grotesk and Newsreader (Google Fonts).
- The frontend was built with help from Claude Code (Anthropic).
- The checklists, word list and samples are first drafts and have not been tested with freelancers yet.
