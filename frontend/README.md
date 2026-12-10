# BriefReady frontend

The BriefReady site in the team's blue theme (Pearl and Powder Blue). Needs Node 22 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

| Folder | What it holds |
|---|---|
| `app/` | The landing page, the workspace page and `globals.css`, where all theme colours are set |
| `components/` | Everything shown on the pages |
| `lib/` | The logic the pages run in the browser: reading the message, questions, brief, plan and reply |
| `public/` | The 3D logo and its still picture |

It works without a key or a server: the message is read in the browser. The AI routes (`/api/analyse`, `/api/report`) are not part of this package. To use them, add them to the app and build with `NEXT_PUBLIC_READER=server`.

Made by Team Codegasm. Claude Code was used to write this code.
