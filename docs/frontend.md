# The frontend

Technology and implementation details for the Round 2 submission. Stuti's half of the site.
Suhan covers the rules engine and Gagandeepsingh the AI pipeline in their own sections.

## What this part is for

A freelancer pastes what the client sent and leaves with three things: a brief they can trust,
the questions to send, and a reply. The screens keep the client's words and the freelancer's
own additions apart at every step, so nothing the client did not say is ever shown as if they
said it.

## Where the code is

| File | What it does |
|---|---|
| `src/app/page.tsx`, `src/components/landing.tsx`, `workflow.tsx`, `privacy.tsx` | The landing page, the workflow tree and the privacy section |
| `src/components/workspace.tsx` | The workspace: the saved draft, the tabs, Undo |
| `src/components/steps.tsx` | Tick what the client told you, one decision at a time |
| `src/components/tab-*.tsx` | Questions, Brief, Plan, Review and Reply |
| `src/components/request-text.tsx` | The client's message with each piece of evidence underlined in place |
| `src/components/send-with.tsx`, `export.tsx` | Open the text in WhatsApp or email, copy, download or print |
| `src/lib/code.ts` | Packs a whole brief into a link, with nothing stored on a server |
| `src/app/globals.css` | The Pearl and Powder Blue theme |
| `tests/e2e/site.spec.ts` | Browser and accessibility tests, on a computer and a phone screen |

Built with Next.js 16, React 19, Tailwind CSS 4 and three.js for the 3D logo.

## Round 3, improvement I3: a client answer page

### What it is

The freelancer sends one link instead of a list of questions. The client opens it on their
phone, with no sign in and no app, and ticks their answers to the same questions, with the same
options the freelancer sees on the steps screen. At the end the page gives the client one
button that sends their answers back as a link. When the freelancer opens that link, each
answer lands in the right place in the brief.

There is no database. The questions travel in the link, and so do the answers, after the `#`,
the same way the brief link does today. That part of a link never reaches our server.

### What is missing today

Today the questions go out as text, by WhatsApp or email. The client answers in free text, and
the freelancer pastes that answer under "Paste the answers" at the bottom of the Questions tab, where it is matched to the questions by
number. That works when the client writes "1. b, 2. yes". It works less well when they answer
out of order, skip the numbers or write a paragraph, and anything not matched stays open for
another round of messages.

The client also never sees the options the freelancer sees. They have to make up their own
wording, which is what made the request vague in the first place.

### How it stays honest

- A ticked answer counts as the client's own answer, the same as a matched reply does today. It
  is shown with the question and the option they ticked, so the freelancer can see what it
  rests on.
- "Not sure" is always an option. It keeps the point Unclear, as it does today.
- The link holds only the questions and the options, never the client's original message, so
  nothing personal is in it.
- The answers link has to stay under about 2,000 characters, the most Windows hands to another
  app, so it can always be sent from a phone or a computer.

### How we prove it

1. A browser test that opens a question link, ticks one answer to every question and opens the
   answers link, then checks that each answer lands in the right box of the brief.
2. The same accessibility check as the other screens: no WCAG 2.1 A or AA violations, at a
   computer width and at 360 pixels.
3. User tests: we time how long it takes from sending the questions to a complete brief, once
   with the answer page and once by pasting the reply, with the same requests.

### Not started

None of this is built. No Round 3 feature starts before the Round 2 submission is in.

## Completed features, frontend

One line each, for the "List of completed features" answer.

- A landing page that shows the whole workflow on the bakery example, with a tree that grows as
  the page scrolls and uses the app's own counts, questions and answers.
- A worked example where pointing at underlined words shows which points they support.
- A privacy section with the 3D logo, drawn live with three.js, with a still image when the
  live model cannot be drawn.
- Page transitions and scroll effects that switch off when the user asks for reduced motion.
- A workspace that takes a message or a whole chat, and keeps the freelancer's own lines out of
  the evidence.
- A steps screen to tick what the client said, one decision at a time, with each answer
  labelled as the client's or the freelancer's.
- Five tabs: Questions, Brief, Plan, Review and Reply.
- The client's message beside the review, with every piece of evidence underlined in place.
- Questions written for WhatsApp, Hinglish, email or plain text, opened in WhatsApp or email
  with one click. BriefReady itself sends nothing.
- A "Paste the answers" section in the Questions tab that matches the client's answers to the questions by number, previews what
  will change, and applies it with Undo.
- Copy, download or print any tab.
- A link that holds the whole brief, with an option to leave phone numbers, emails and links
  out of it, and nothing stored on a server.
- The draft is kept in the browser only. Coming back says so, and a new request is one click
  away, with Undo.
- The freelancer's own terms, packages and flagged words, always shown as theirs.
- The Pearl and Powder Blue theme, with body text at 13 to 1 contrast and links at 4.6 to 1,
  above the WCAG AA minimum of 4.5 to 1.
- Browser tests with no WCAG 2.1 A or AA violations on every screen tested, at 1280 and 360
  pixels wide, and a test that the message can be sent with the keyboard alone.
