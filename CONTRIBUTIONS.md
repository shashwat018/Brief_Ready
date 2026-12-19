# Who did what

Each member wrote or corrected their own entry and confirmed it with "yes". Under each name,
the italic line is what the repository shows; everything below it is that member's own
account, including work outside the repository such as research, testing and the documents.

| Member | What the repository shows | Confirmed |
|---|---|---|
| [Shashwat (team leader)](#shashwat-team-leader) | Set up the app, the tests and CI. Listed as reviewer of that part | yes |
| [Stuti](#stuti) | Added the frontend and the blue colour theme | yes |
| [Gagandeepsingh](#gagandeepsingh) | Directed Claude Code on the AI pipeline, the reader, the rules engine, the site, the tests and the documents. Listed as reviewer of the AI part | yes |
| [Suhan](#suhan) | Owner and reviewer of the rules engine. 10 commits merged in pull request 2 | yes |
| [Siddhant](#siddhant) | Listed as owner and reviewer of the checklists, samples and README | yes |

---

## Shashwat (team leader)

*Set up the app, the tests and CI. Listed as reviewer of that part*

**Confirmed by Shashwat: yes**

### Setup

Set up the Next.js app, Vitest and CI on 10 December.

### The live site

Deployed it on Vercel, opening without sign in, with the only key kept in Vercel's settings. Protected `main`: a pull request, one approval and a passing CI are required, and force pushes are blocked. Moved the project to this repository with its full history and every author.

### Testing and fixes

Tested the live site in a private window, on a phone and with odd input. Found and fixed the hourly limit counting reads done in the browser, a greeting said back to the client, the "We will" and "You will" answers reading the wrong way round, a menu kept out of the list of pages, and true AI summary sentences being dropped. Added the full Content Security Policy. Wrote `docs/testing-and-security.md`.

### Team lead

Reviewed and merged pull requests 1 to 14.

### Round 3

Ended every AI job after 55 seconds and set both AI routes to the 60 second Hobby limit, with tests that fail without it (pull request 21). Added browser tests for the AI path, for pressing Review twice and reloading, and for cut off, damaged and misplaced answer links. Checked the new AI reading (I2) and the client answer page (I3) for what leaves the browser, what is counted and what is logged, and fixed two things: a failure could put the client's words in the server log, and the page said "Neither our reader nor the AI found nothing". Checked every Round 3 pull request for work from before the window opened; the ones that carried any were withdrawn and written again. Reviewed and merged the Round 3 pull requests from Stuti and Suhan. With Claude's help, see [AI_NOTES.md](AI_NOTES.md)


---

## Stuti

*Added the frontend and the blue colour theme*

**Confirmed by Stuti: yes**

### The frontend

Added the site's frontend on 10 December. "Add frontend" brought the landing page, with the workflow tree, the worked example and the privacy section with the 3D logo, and the workspace, with the client's message underlined beside the Review, Brief and Questions tabs and the terms and packages drawer. "Update frontend" added the steps screen, the Plan and Reply tabs, and copy, download and print. That commit also carried the reader and reply code in `src/lib`, which belongs to the AI pipeline and rules engine rows.

### The colour theme

Took the theme through four rounds, deep plum, plum and porcelain, Sky Pearl and baby blue, to Pearl and Powder Blue: body text at 13 to 1 and links at 4.6 to 1, above the WCAG AA minimum.

### Screenshots

Captured every feature of the site in 33 screenshots.

### Testing fix

Pull request 7, from an issue found in Shashwat's testing: coming back to the workspace now says the saved request was reopened, with a "Start a new request" button and Undo, and two browser tests. Gave the "odd input" test a 20 second limit so slower laptops do not fail it.

### Reviews

Approved pull requests 2, 4 and 6, and reviewed the whose answer labels in `steps.tsx`. Found that the README live link joined the paragraphs around it (4, fixed), that the new link masking also hid ordinary words such as "website.in pune" (2), and that "Contact you" read the wrong way round after the new steps intro (6).

### Documents

Wrote `docs/frontend.md`: Round 3 improvement I3, the client answer page, and the completed frontend features.

### Round 3, I3: the client answer page

Built it inside the window in pull requests 23 and 24. The freelancer copies one answer link from the Questions tab; the client opens it on their phone with no sign in, ticks a choice, writes in their own words or picks "Not sure", and sends back a second link that fills the brief, with Undo. The questions and answers travel after the `#` of the link, so nothing is stored on a server, and phone numbers, emails and links are masked out of the question link. A cut or damaged link, or answers to a different list of questions, change nothing. Seven unit tests and a browser test that goes the whole way, with the WCAG check, at 1280 and 360 pixels. Wrote the I3 part of the submission. On 18 December moved `docs/frontend.md` from planned to built, with the numbers from main (pull request 43).

### Round 3 reviews

Approved pull requests 21, 22, 39 and 40, checking each on its branch. Found that the time limit's clean up in 21 belonged in `finally` (fixed), and listed the lines in 22's feature list and roadmap that no longer matched main after I2 and I3


---

## Gagandeepsingh

*Directed Claude Code on the AI pipeline, the reader, the rules engine, the site, the tests and the documents. Listed as reviewer of the AI part*

**Confirmed by Gagandeepsingh: yes**

### Round 2

Directed Claude Code on 10 December to build the first version of the AI pipeline, the in-browser reader, the rules engine, the checklists, the send buttons, the workflow tree and their tests; each owner then reviewed their part (see AI_NOTES.md).

### The AI pipeline

The summary and advice picks through GPT-OSS 120B on Groq, with the 20B model stepping in and Gemini as an optional third; masking of emails, phones and links in the browser and again on the server; `checkShort`, which drops any AI sentence or pick that cannot be traced to the client; a plain sentence for each kind of failure while the built-in report stays. Fixed two causes of failed Groq answers and tried it with 9 messages on the real service.

### Fixes

A greeting without a comma was said back to the client; true summary sentences with joining words such as "featuring" were dropped.

### Round 3, I2, inside the window

Directed a fresh Claude Code session on 17 December to build the second reader from the plan in `docs/ai-pipeline.md`: Groq reads the masked request on the server, its points pass the same Evidence Lock, disagreements become Unclear points with a question, "This is not a request" for messages with no work in them, and both kinds of project shown when the readers disagree. The AI only adds doubt and never confirms anything. Checked it on the live site: the AI's reading arrived in 1.9 to 2.5 seconds in three runs. Confirmed that contract.ts was unused and contradicted the app; Suhan's pull request 44 removed it.

### Reviews

Approved pull request 35 and reviewed 37; checked the numbers in pull requests 9, 12 and 36.

### Documents

The technology and implementation answer, the completed AI features and the I2 results in `docs/ai-pipeline.md`.

### Housekeeping

Deleted the Claude API key and the old Vercel project


---

## Suhan

*Owner and reviewer of the rules engine. 10 commits merged in pull request 2*

**Confirmed by Suhan: yes**

### The rules engine

Grew the vague word lexicon from 38 words and 28 hedges to 168 and 73, in the ISO/IEC/IEEE 29148 groups of unverifiable wording, the last six mined from the labelled messages. Masked links the client wrote without http, which were reaching the AI service in full. Split a settled statement from the open wish hung on its end, which the Round 1 proposal promised and which was never built: one "maybe" no longer opens a whole list.

### Reader faults found and fixed

Publicity work read as writing or branding, reported by Shashwat. A mobile friendly website read as a mobile app, found while testing the first.

### Proving it

Wrote tests for every edge case the build plan names: Indian money forms, curly marks, repeated spaces, line breaks, emojis, Devanagari, a quote that appears twice, and a changed number. Added `src/lib/brain.test.ts` and 17 other tests, taking the suite from 80 to 98. Measured every reader change over five training seeds, so `npm run check` is judged against its own noise and not one run.

### Buddy review of the AI pipeline

Reported that the AI reader could never run on the live site while `ANTHROPIC_API_KEY` was unset, because `model.ts` throws without it and Groq and Gemini only write the report; the team then dropped the planned Groq reading change and removed the Claude key, so our own model reads every request. Reported that `readMessage` has no time limit of its own, that `maxDuration` of 300 seconds is above the Vercel Hobby cap of 60, and that `src/lib/contract.ts` is dead code that contradicts the app it claims to describe. Found the commit "Reply drops a greeting without a comma" stranded off main, which became pull request 3, and approved it.

### Documents

Wrote `docs/ai-pipeline.md`, the Round 3 improvement I2, from the team's plan at Shashwat's request, with Gagandeepsingh as its reviewer and owner. Wrote `docs/rules-engine.md`: the technology and implementation answer, the changes from the Round 1 plan, the completed features, and the Round 3 improvement I1.

### Round 3, inside the window

Built I1 in three parts: I1a refuses a Confirmed value that names a deliverable the client never mentioned, reading the checklists' own slot cues rather than a word list kept by hand; I1b lights up every point resting on a stretch of the message the freelancer selects, in both directions; I1c finds a two word quote where one word was corrected, and places a quote the client wrote twice where its own point means it. Measured the cursor for I1c over all 529 points on the 39 check messages: carried between points it moved 8 spans, four of them onto the email signature, so it was cut back to within one point, where it moves 2 and both are improvements. The limit is written into the tests rather than left unsaid.

### Withdrawn and written again

First versions of I1a and I1c were written on 15 December, before the window opened. Shashwat's review found the rebuild had reproduced them; I reported that I1c was in the same position although nothing proved it, and both were written again from a different starting point. A second review found the test examples had been carried over too, and every example in `added.test.ts` and `quotes.test.ts` was replaced. The fresh examples immediately exposed two false refusals the old ones never reached, both fixed.

### Found on the live site

Pasting a real request showed "The AI could not finish this" when nothing had failed: our own check had thrown the whole answer away. The report path now says three different things instead of one wrong one, and no Try again is offered where the same draft would fail the same way. Measured that a message with no full stops leaves nothing the AI may quote, and that none of the 39 check messages reaches that path, so the check set does not contain the user the README says we built for.

### The repository

The README said the three Round 3 improvements were planned and not built, and pointed at a branch that no longer existed; it now says what each one does, with a table routing a reader to every document. `AGENTS.md` was the generated Next.js block and nothing else, and now carries how we work here, so anyone's AI assistant reads the same rules. Added `ROADMAP.md`, `FEATURES.md` and `docs/README.md`. Removed `src/lib/contract.ts` and its five tests, which passed while certifying a specification the product had abandoned. Added the project type accuracy and the Hinglish greeting gap to the known limits, where neither had been written down.

### Found by people outside the team

Asked three people outside the team on 18 December, each writing their own client style message. Not all of them pasted their own message: for at least one I pasted it on the site and sent the result back, and we did not record which. All three reported finishing the three tasks, and all three got a wrong brief. A bullet the client typed with no space after it reached the requirement card and the reply we send the client, because masking uses runs of bullets so a lone bullet was allowed to start a quote; fixed in pull request 50 with accuracy unmoved. A whole requirement left the brief and the leftover text alike, because the reader filed it as an aside and the leftover check counted asides as used. Five requirements in a 331 character message with no full stops came out as one point, where the same words punctuated gave five. Written up in `docs/user-test.md` with what each one cost and what was done about it.

### Measured and not shipped

Two fixes for the lost requirement were measured and both were worse: 37 of 39 check messages have asides, 87 of 191 asides are six words or longer and almost all are pleasantries, and the real requirement carried no checklist cue where 24 of those 87 did. A cap on how far the segmenter merges was measured against the run on message and changed nothing. All three were recorded as known limits and roadmap items 3 and 6 rather than shipped (pull requests 56 and 58).

### Review of the aside change

Verified the measurement in pull request 59, then found a blocker: `d.asides` held both the reader's guesses and the freelancer's own dismissals, so a part worded as an ask reappeared forever once dismissed. Reproduced it, wrote and tested the split into `d.ignored` across `review.ts`, `learn.ts`, `second.ts` and `code.ts`, and pushed it to the author's branch at his request.

### The repository, continued

Filled `docs/user-test.md`, which had been a blank template. Corrected four stale numbers in the README and ROADMAP: the results table date, the accessibility count, the known limit on freelancer testing, and the cost of roadmap item 3. Declared the package an ES module, so `npm test` and `npm run check` stop printing a warning before their result, verified against the whole suite and kept as its own commit so it could be reverted alone. Said what to do when `npm run e2e` finds no installed Chrome, after hitting it on a machine without Chrome. Pull requests 60 and 61.

### Reviews

Pull requests 33, 36, 40, 59 and 62


---

## Siddhant

*Listed as owner and reviewer of the checklists, samples and README*

**Confirmed by Siddhant: yes**

### Documents

Corrected README.md and ARCHITECTURE.md so they say how the live site really uses AI: our own reader reads every request, Groq writes only the short summary and picks the advice after emails, phone numbers and links are hidden, Gemini and Claude are optional settings not used on the live site, the accuracy is 73% (136 of 187) and the lexicon is 168 vague words and 73 hedges. Pull request 8. That was Round 2: the AI's second reading of the message, I2, came later, in Round 3. Updated the README Next list to the three Round 3 improvements. Put together the Round 2 submission document from the repository, with every member checking their own part.

### Round 3

Checked the documents against the product on a clean clone: the README's clone and run steps, with the build and the browser tests on my own laptop. Found that FEATURES.md and ARCHITECTURE.md still described the product before I2, a Hinglish sample that does not exist and an old screen count, and that the build needs internet for its fonts. Proposed the line on why not ChatGPT that Stuti placed on the landing page. Put together the Round 3 submission document from main, with every member checking their own part, and kept it in step with main until it was locked.

---

How AI was used, and who reviewed each use, is in [AI_NOTES.md](AI_NOTES.md) and the README's AI disclosure.
