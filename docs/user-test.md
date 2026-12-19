# User test

**Three sessions on 18 December 2026 and one on 19 December. The standard below is not yet met.** The plan asks for 5 to 8 freelancers, about 15 minutes each, watched. What we have is 3 students on 18 December who wrote their own messages, not all of whom pasted them themselves, unobserved, self reported and untimed, and one part time freelancer on 19 December who stopped before finishing. Read the results as that and no more.

## Before

Ask for permission to take notes. Write no names, only "P1", "P2". Let them use a real client message if they may share it, without names and phone numbers. Otherwise use the same sample for everyone.

## Tasks

Say the task, then stay silent.

1. "A client sent you this message. Find out what is clear and what is not."
2. "Prepare the questions you would send back."
3. "Finish, and show me the reply you would send."

## Afterwards, ask

1. What did you expect that was not there?
2. Was anything marked Confirmed that the client did not say?
3. How do you do this today, and how long does it take?
4. Would you use this for your next client? Why, or why not?

## How these three ran

Each person was told what BriefReady does, and each wrote their own client style message. Some of them opened the site themselves. For at least one, the message was sent to a team member, who pasted it and sent the result back. We did not record which person did which, so this page does not say. Nobody was given a script, nobody was prompted, nobody was watched and nothing was timed.

That matters for the table. Each person said they got through the three tasks, but because we did not record who opened the site, no row is evidence that that person reached the end unaided. The three reader faults are different. They are in the output itself, and they stand whoever pasted the message.

## Results

| Person | Kind of work | Said they finished the three tasks | Minutes | Wrong Confirmed points | Where they got stuck | Would use it |
|---|---|---|---|---|---|---|
| P1 | Student, not a freelancer | Yes, yes, yes. Self reported | Not measured | Not counted. A bullet the client typed reached a requirement card and the client reply | Not observed | Not asked |
| P2 | Student, not a freelancer | Yes, yes, yes. Self reported | Not measured | Not counted. One requirement left the brief and the leftover text alike | Not observed | Not asked |
| P3 | Student, not a freelancer | Yes, yes, yes. Self reported | Not measured | Not counted. Five requirements came out as a single point | Not observed | Not asked |
| P4 | Part time freelancer, websites, work from companies | Not attempted. She was never given the three tasks | Not measured | Not reached. She stopped before any brief | The three step form, straight after pasting her message | No. She said she would use an AI model instead |

All three on 18 December said they reached the end of the journey. None of the three got a correct brief, and that half is not a report: the three faults are in the output. The interface held and the reading failed. That is the finding.

## The one freelancer, 19 December

P4 is the first freelancer to use the product. She was not run as a session: she was given the link, pasted a client message of her own, and told us what she thought. Nobody watched her and she was given no tasks, so the table above says so.

She stopped at the three step form that stood between pasting a message and seeing anything, and her objection was this, in her words:

> "instead of doing all this I can just paste in AI and understand"

She also said the language was too complicated, and that her own briefs arrive as PDFs: long instructions she does not want to read, which she had no way to open here and would not retype. A chatbot takes the file. We did not.

That is the most useful thing anyone has told us about this product. It is also the hardest, because it says the thing we built is slower than the thing it replaces. Everything she raised was answered the same day. The table below says how, and where an answer only goes part of the way.

**She has not seen any of them.** She was not available to look again before the deadline, so nothing here says the changes worked. Only that they were made, and why.

## What we changed because of it

| Problem | Seen by | Change |
|---|---|---|
| A bullet character reached the requirement card and the reply we send the client. The client had typed a bullet with no space after it. A single bullet was allowed to start a quote, because masking replaces emails, phone numbers and links with runs of bullets | P1 | **Fixed.** A lone bullet can no longer start a quote. Accuracy on the check set did not move. PR #50 |
| A whole requirement left the brief and the leftover text alike, and nothing showed that it had gone. The reader filed it as an aside, and the leftover text check counted asides as already used | P2 | **Half fixed.** PR #59 offers an aside worded as an ask back in the leftover text, though it still does not become a point. Two wider fixes were measured and both were worse: 37 of 39 check messages have asides, and 87 of 191 asides are six words or longer, almost all of them pleasantries. The rest is a known limit and roadmap item 6. PR #56 |
| Five requirements in one message of 331 characters with no full stops came out as a single point. The reader cuts a message at full stops before anything else, so one long line stays one thought. The same words with full stops gave five points | P3 | **Not fixed.** A cap on how far the segmenter merges was measured and changed nothing. Known limit and roadmap item 3. PR #58 |
| The three step form stood between pasting a client message and seeing any result, and the screen read as though the product were interrogating the freelancer rather than her client | P4 | **Fixed the same day.** A "Skip to the brief" button on every step, and step 1 now opens "Nothing here is for you to answer. These are the questions your client still has to answer." The workspace opens on Brief rather than Questions. PR #68 |
| Language too complicated across the product | P4 | **Fixed the same day.** Every user facing line rewritten in plain language, landing page to reply. PRs #70, #72, #73 |
| Nothing on the landing page said why this beats pasting the message into a chatbot | P4 | **Fixed the same day.** One line by Siddhant, placed by Stuti, with the brand name taken out of it afterwards. PR #74 |
| Her briefs arrive as PDFs and there was no way to open one here, so the product lost to a chatbot before she had typed anything | P4 | **Fixed the same day.** A PDF or text file is opened on the paste screen and read in the browser, so the file is never uploaded anywhere. A PDF with no text in it, a scan or a photo, says so instead of pasting nothing, and reading those is roadmap item 15. Two browser tests and seven unit tests. PR #82 |

## What this does not show

- Four people is not a sample. It finds obvious faults. It measures nothing.
- Three of the four are not freelancers, so they say little about the people the product is built for. The fourth is, and she rejected it.
- Nothing changed on 19 December has been tested by anyone outside the team. P4 was not available to look again.
- We did not record who opened the site themselves on 18 December and who sent their message to a team member to paste. At least one was the second kind, so the table says nothing about any one person working unaided.
- Nobody was watched, so we cannot say where anyone hesitated or what confused them.
- Nothing was timed, and nobody was asked the four questions above.
- Whether each message was a real need or written as an example for the test is not confirmed.
