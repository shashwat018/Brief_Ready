# The frontend

Technology and implementation details for the Round 2 and Round 3 submissions. Stuti's half of the site.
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
| `src/lib/code.ts` | Packs a whole brief, the client's questions or their answers into a link, with nothing stored on a server |
| `src/app/answer/page.tsx`, `src/components/answer-page.tsx`, `src/lib/answers.ts` | I3: the client answer page, and turning the client's answers into the brief |
| `src/app/globals.css` | The Pearl and Powder Blue theme |
| `tests/e2e/site.spec.ts`, `tests/e2e/edges.spec.ts` | Browser and accessibility tests, on a computer and a phone screen |

Built with Next.js 16, React 19, Tailwind CSS 4 and three.js for the 3D logo.

## Round 3, improvement I3: a client answer page

### Built

I3 is built, merged and live, in pull requests 23 and 24. There is no sign in, for the
freelancer or the client, and nothing is stored on a server.

### What it does

The freelancer clicks **Copy the link for your client** on the Questions tab and sends one link instead of a
list of questions. The client opens it on their phone and sees the same questions, with the same
choices the freelancer sees. For each one they can tick a choice, write in their own words, or
both, or choose **Not sure**, which is always offered and always leaves the point open.

At the end the page makes a second link that holds their answers, and the client sends it back
with WhatsApp, email or copy and paste. When the freelancer opens that link, the brief fills in,
with Undo:

- A ticked choice is the client's own choice, so it is Confirmed.
- Written words go through the same check as a pasted reply, so a vague word such as "maybe" or
  "some" keeps the point Unclear.
- Words written next to a ticked choice are kept with it as the client's evidence.
- Every answer is shown as coming from the client's reply, with the client's own words.

### Why the answers travel inside the link

The questions and the answers travel after the `#`, the same way the brief link does. Browsers
never send that part of a link to a server, so our server and our host never see them. There is
no database and no account. Phone numbers, emails and links are taken out of the question link,
because it passes through chats.

For the bakery example, with 7 questions, the question link is 621 characters. The link back is
146 characters when every answer is ticked, and 224 when the client also writes a sentence for
each. Long written answers make it longer. When a link is too long to hand to an app, the
client's page offers only "Copy the link", which always works.

### When a link is cut or edited

- A question link that was cut off, or has nothing after it, opens a page that says "This link
  is not complete" and asks the client to get it again.
- A damaged answer link changes nothing, and the freelancer is told to ask for it again.
- Both links are checked against a strict format: at most 20 questions and 12 choices, a length
  cap on every text, and a stop for a link that unpacks into something huge.
- Each question link carries a key made from the exact list that was sent. Answers to a
  different list, or opened with no brief open, are not applied.

### Tests

- 7 unit tests in `src/lib/answers.test.ts`: the round trip, masking, Not sure, vague words,
  words next to a ticked choice, dropped extra answers, a different list and damaged links.
- A browser test in `tests/e2e/site.spec.ts` that goes the whole way: copy the link, answer on
  the client's page, send the link back and see the brief fill in, with the same WCAG 2.1 A and
  AA check as the other screens.
- 3 browser tests for broken links in `tests/e2e/edges.spec.ts`: a cut off or empty question
  link, a damaged answer link, and answers to another list or with no brief open.
- All browser tests run on a 1280 pixel screen and a 360 pixel phone.

### Not done yet

The user test that times freelancers from sending the questions to a complete brief, against
pasting the reply by hand, has not been run: the one freelancer session, on 19 December, stopped before any questions were sent.
The test sheet is in `docs/user-test.md`.

## Completed features, frontend

One line each, for the "List of completed features" answer.

- A landing page that shows the whole workflow on the bakery example, with a tree that grows as
  the page scrolls and uses the app's own counts, questions and answers.
- A worked example where tapping or hovering over underlined words shows which points they support.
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
- A "Paste the client's answers" section in the Questions tab that matches the client's answers to the questions by number, previews what
  will change, and applies it with Undo.
- Copy the questions, the brief, the plan and the reply. Download or print the brief and the plan.
- A link that holds the whole brief, with an option to leave phone numbers, emails and links
  out of it, and nothing stored on a server.
- The draft is kept in the browser only. Coming back says so, and a new request is one click
  away, with Undo.
- The freelancer's own terms, packages and flagged words, always shown as theirs.
- A client answer page (I3): one link to the client, who ticks answers, writes their own or
  chooses Not sure, with no sign in, and a link back that fills the brief with Undo.
- The Pearl and Powder Blue theme, with body text at 13 to 1 contrast and links at 4.6 to 1,
  above the WCAG AA minimum of 4.5 to 1.
- Browser tests with no WCAG 2.1 A or AA violations on every screen tested, at 1280 and 360
  pixels wide, and a test that the message can be sent with the keyboard alone.
