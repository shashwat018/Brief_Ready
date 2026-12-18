# User test

**Three sessions done on 18 December 2026. The standard below is not yet met.** The plan asks for 5 to 8 freelancers, about 15 minutes each, watched. What we have is 3 students, not freelancers, unobserved, self reported and untimed. Read the results as that and no more.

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

Each person was told what BriefReady does. Each then wrote their own client style message and used the live site on their own phone. Nobody was given a script and nobody was prompted. We were not with them and we did not time them, so every outcome in the table is what the person reported, not what we watched.

## Results

| Person | Kind of work | Finished alone (1, 2, 3) | Minutes | Wrong Confirmed points | Where they got stuck | Would use it |
|---|---|---|---|---|---|---|
| P1 | Student, not a freelancer | Yes, yes, yes. Self reported | Not measured | Not counted. A bullet the client typed reached a requirement card and the client reply | Not observed | Not asked |
| P2 | Student, not a freelancer | Yes, yes, yes. Self reported | Not measured | Not counted. One requirement left the brief and the leftover text alike | Not observed | Not asked |
| P3 | Student, not a freelancer | Yes, yes, yes. Self reported | Not measured | Not counted. Five requirements came out as a single point | Not observed | Not asked |

All three reached the end of the journey. None of the three got a correct brief. The interface held and the reading failed. That is the finding.

## What we changed because of it

| Problem | Seen by | Change |
|---|---|---|
| A bullet character reached the requirement card and the reply we send the client. The client had typed a bullet with no space after it. A single bullet was allowed to start a quote, because masking replaces emails, phone numbers and links with runs of bullets | P1 | **Fixed.** A lone bullet can no longer start a quote. Accuracy on the check set did not move. PR #50 |
| A whole requirement left the brief and the leftover text alike, and nothing showed that it had gone. The reader filed it as an aside, and the leftover text check counted asides as already used | P2 | **Half fixed.** PR #59 offers an aside worded as an ask back in the leftover text, though it still does not become a point. Two wider fixes were measured and both were worse: 37 of 39 check messages have asides, and 87 of 191 asides are six words or longer, almost all of them pleasantries. The rest is a known limit and roadmap item 6. PR #56 |
| Five requirements in one message of 331 characters with no full stops came out as a single point. The reader cuts a message at full stops before anything else, so one long line stays one thought. The same words with full stops gave five points | P3 | **Not fixed.** A cap on how far the segmenter merges was measured and changed nothing. Known limit and roadmap item 3. PR #58 |

## What this does not show

- Three people is not a sample. It finds obvious faults. It measures nothing.
- None of them is a freelancer, so it says nothing about the people the product is built for.
- Nobody was watched, so we cannot say where anyone hesitated or what confused them.
- Nothing was timed, and nobody was asked the four questions above.
- Whether each message was a real need or written as an example for the test is not confirmed.
