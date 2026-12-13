# The AI pipeline

Written by Suhan from the team's plan, at Shashwat's request on 13 December, because the
submission needs improvement I2 and Gagandeepsingh had not filed it yet. **Gagandeepsingh is the
owner of this part and the reviewer of this file.** The technology and implementation answer for
the AI pipeline stays his to write; this file holds only the Round 3 improvement.

## Round 3, improvement I2: a second reader, behind the same gate

### What it is

Today one reader reads the client's message: BriefReady's own model, in the browser. I2 adds a
second. The masked message also goes to the AI, the AI proposes its own points, and **both sets go
through the same Evidence Lock**. Nothing the AI says reaches the screen on its own word.

Where the two readers agree, the point stands as it does now. **Where they disagree, the point
becomes Unclear and turns into a question for the client.** A disagreement is a fact nobody can
settle from the message, which is exactly what the Unclear pile is for.

Two readers also catch two things one reader cannot:

- **A message that is not a request.** Gibberish, a greeting, a forwarded advertisement. Today
  these produce a thin brief instead of saying plainly that there is nothing to read.
- **A wrong kind of project.** The type decides the whole checklist, so getting it wrong changes
  every question. A second opinion on the type is cheap and the cost of being wrong is high.

### What is missing today

`readMessage` in `src/lib/model.ts` can already read with Claude, but it throws `ReadError("own")`
unless `ANTHROPIC_API_KEY` is set, and no key is set on the live site. So on production the AI
never reads anything. Groq and Gemini are used only by `writeFree`, which writes the short summary
and picks the advice, and whose output is already checked sentence by sentence against the
client's words in `src/lib/report.ts`.

So three pieces do not exist:

1. **A Groq reading path.** `readMessage` speaks only to Claude. It needs the same `Reading`
   schema answered by the Groq models the site already uses, so the second reader costs no new key.
2. **The comparison.** There is no code that takes two readings of one message and decides where
   they agree. Agreement has to be defined per slot, not per sentence: the same slot holding the
   same figure, date and nouns is agreement; anything else is not.
3. **The two new verdicts.** "This is not a request" and "the readers disagree about the kind of
   project" are not states the draft can hold today.

### What must not change

The second reader must never become a dependency. If the AI is slow, busy or out of credit, the
brief must still appear, read by our own model alone, exactly as it does now. The fallback is the
product, not the backup.

It must also stay inside the privacy promise. The AI reads the **masked** message, the same text
`writeFree` already receives, after emails, phone numbers and links are hidden in the browser and
again on the server.

And it must stay inside the time budget. The Round 2 build plan asks for a result in under 10
seconds. Measured on `main` on 13 December, one read of the 16 held out messages takes 7 ms at the
fastest, 24 ms in the middle and 37 ms at the slowest, and about 1.1 s for a deliberately awkward
input of 2,500 commas. A second reader over the network has to fit inside what is left, or be
dropped for that request.

### How we prove it

| Claim | Test |
|---|---|
| It reads no worse | The held out score stays above 73%, and the count of wrong Confirmed points does not rise |
| Disagreements become questions, not guesses | On the held out set, every point where the readers differ comes out Unclear with a question |
| It knows a non-request | 20 messages that are not requests, all flagged, none turned into a brief |
| It knows the kind of project | The project type is right on all 16 held out messages, against 12 of 16 today |
| It never becomes a dependency | With the AI switched off, the full flow still produces a brief |

### Not started

Nothing here is built. Section 1.2 of the build plan says no Round 3 feature starts before the
Round 2 submission is in, and none has.
