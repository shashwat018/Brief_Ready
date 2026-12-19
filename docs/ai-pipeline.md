# The AI pipeline

Technology and implementation details for the Round 2 submission. Gagandeepsingh's half.
Suhan covers the rules engine and Stuti the frontend in their own sections. Suhan wrote the
Round 3 improvement I2 below, and Gagandeepsingh reviewed it.

## What this part is for

Our own model in the browser reads every request and the rules decide what is Confirmed. The AI
adds what a small model cannot write well: a short summary of the job and the library advice that
fits it. It never decides what is Confirmed, and nothing it writes reaches the screen unless it
can be traced to the client's words.

## Where the code is

| File | What it does |
|---|---|
| `src/lib/model.ts` | The prompts and the calls to Groq, Gemini, Ollama and Claude |
| `src/lib/report.ts` | What is sent, and `checkShort`, which checks every sentence and pick that comes back |
| `src/lib/serve.ts` | What both AI routes share: same site only, size cap, limits, the stream, no message in the log |
| `src/app/api/analyse/route.ts`, `src/app/api/report/route.ts` | The two routes. Each masks the text again |
| `src/lib/analyse.ts` | The browser side: masks, asks, and falls back to our own reader and report |
| `src/lib/library.ts` | The advice notes the AI chooses from |

## Technology and implementation

### The models

- **GPT-OSS 120B** (OpenAI) through Groq, free plan, is the only AI on the live site. When it is
  busy or fails, **GPT-OSS 20B** on Groq steps in.
- Gemini 3.5 Flash-Lite is an optional third. No key is set for it on the live site.
- Both Groq calls use temperature 0, low reasoning effort, a strict JSON schema and at most 1,500
  tokens of answer. The whole attempt stops after 60 seconds.
- The free plan allows 8,000 tokens a minute for each model, about 5 reports a minute, so about 10
  with both.
- The code can also use Claude Haiku 5.5 and Sonnet 5.5, or Llama 3.1 8B through Ollama on the
  developer's own computer. None of these is used on the live site, and the Claude key is deleted.

### What the AI is asked

When the freelancer presses Finish, the brief, the plan and the reply are already on the page,
written by rules. The AI then gets the client's message line by line, what the client plainly
said, and the 12 library notes that fit this request best. It returns two things:

1. **summary**: two or three short sentences about the client and the job.
2. **picks**: a line of the message and the id of the note that line is about.

It does not read the message into points, and it does not write the plan or the reply.

### Masking

- The browser hides emails, phone numbers of ten digits or more and links, with or without
  `http`, before anything is sent. Each is replaced by bullets of the same length.
- The server hides them again, in every string it receives, in case something else calls it.
- Names and the rest of the message do reach Groq. The README says so under Privacy.

### The summary checks

A small model invents things, so `checkShort` keeps only what it can trace.

- A summary sentence stays only when every meaningful word in it is in what the client plainly
  said, or is a longer form of such a word ("translate" and "translation").
- It must hold no figure the client did not give, and no "not" the client did not write.
- It must not speak as the freelancer: no "I", "my", "we" or "our".
- A pick stays only when its line is really in the client's message, its note was one of the 12
  offered, and the note and the line share a word that is not just the kind of job, such as
  "website".
- Each note is used once, one line backs at most two notes, and at most five picks are shown.
- If nothing is left after the checks, the built-in report stays as it is.

### When the AI fails

- The built-in brief, plan and reply are already on the page, so the freelancer loses nothing.
- If the 120B model is busy or fails, the 20B model is asked, then Gemini if its key is set.
- The freelancer sees one plain sentence: the AI is not connected, is busy, has reached its limit
  (with the minutes to wait), or could not finish. The built-in report stays.
- An answer the check throws away is not a failure either, and no longer says it is. The AI can
  answer fluently about nothing the client wrote; `checkShort` then drops every sentence and every
  pick, `makeReport` returns null, and the page says the AI's answer could not be matched to the
  client's words. Try again stays, because a second answer can be worded differently. This is what
  was happening on the live site on 18 December: the server log held no failure for that hour
  because there was none.
- A message that holds nothing the AI may quote is not a failure and does not say it is. `linesOf`
  splits the client's words on full stops, question marks, exclamation marks, newlines and
  semicolons, so one long run-on line, which is how people write on WhatsApp, leaves nothing to
  quote from. No model is asked, and the page says the message had no sentences the AI could quote
  and that BriefReady wrote the report by itself. What is lost is the summary, the client's own risk
  quotes and the chosen advice; the built-in report is complete without them. Roadmap item 3 gives
  them back. None of the 39 messages in `training/check.json` reaches this, which is why it went
  unnoticed until the live site was tried with a real run-on message.
- Limits: 120 reads an hour for each internet address and 500 a day for the whole site. A read
  done by our own reader in the browser does not count.
- The server log gets only the kind of failure, never the text, because a model's error can repeat
  parts of the message.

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

### What is built

Built on the branch `gagan/i2`, one step at a time.

1. **Groq reads on the server.** `readMessage` in `src/lib/model.ts` reads with Claude when its
   key is set, and otherwise with the same free models as the summary: GPT-OSS 120B on Groq, then
   20B, then Gemini if its key is set. The answer is the small `SecondReading` in
   `src/lib/second.ts`: the project type, and points with a slot, a status, the client's quotes, a
   short value and a short reason. So `/api/analyse` answers when `GROQ_API_KEY` is set, with the
   same masking, size cap, limits and same-site check as before. In the browser, `analyse` always
   reads with our own reader, and `secondRead` in `src/lib/analyse.ts` asks the AI separately,
   masked, and gives up after 9 seconds. Off, busy, at its limit, slow or wrong all come back as no
   second reading, and the brief is the one our own reader made, as before.
2. **Where the readers disagree.** When the AI's reading arrives in time, `compare` in
   `src/lib/second.ts` first passes it through the same Evidence Lock (`createDraft`), so an AI
   quote that is not in the message counts for nothing. Then, per point: if the AI reads a
   Confirmed point as open, or gives the same checklist slot a figure or date from another place
   ("₹25,000" here, "40,000" there), the point becomes Unclear with a question. A detail only the AI
   found comes in as Unclear. The AI can only add doubt: nothing becomes Confirmed, and points the
   freelancer changed or ticked, and the client's answers, are never touched. Questions to the client
   are always BriefReady's own wording, never the AI's. The freelancer sees the list under "Where our
   reader and the AI disagree" on the first page and in Review.
3. **Not a request.** Our own reader says a message is not a request when it holds no plain fact
   about the work and no word that asks for any (`ownSaysNotRequest` in `src/lib/second.ts`). The
   AI answers `request: false` for a greeting, an advert, a forward or random letters. The AI's
   verdict counts only where no word in the client's lines asks for work, so "I need an
   advertisement" stays a request even when the AI doubts it. Either verdict is then enough: the freelancer sees "This is not a request" in place of a brief, with "Paste another
   message" and "It is a request, make the brief". The AI can add this doubt but never remove it.
   On 20 messages that are not requests, written by us (`src/lib/second.test.ts`), our reader alone
   flags all 20. The first version flagged 18, and the rule was then changed to leave out facts about
   the client rather than the work, so these 20 are not unseen. None of the 39 messages in
   `training/check.json`, none of the examples and none of 5 very short requests is flagged.
4. **The kind of project.** When the AI chooses another kind of project than our reader, and the
   freelancer has not chosen one yet, both are shown under "Which kind of project is it?" on the
   first page and above the tabs. Our reader's choice stays until the freelancer clicks one. "Something
   else" from the AI counts as no opinion.

Not measured yet: the claims in the table above that need the real AI (the held out score with both
readers, and the project type on all 16 held out messages) need a run with `GROQ_API_KEY` set. The
tests replace the AI with fixed answers.

Measured on the live site on 18 December, with the real Groq service: one website request, pasted
three times and reviewed. `/api/analyse` answered in 1.9 s, 2.2 s and 2.5 s, and the note that the AI
read the message appeared 2.4 to 2.9 s after Review, well inside the 9 second limit. The same message
gave one disagreement in the first run and full agreement in the other two, although both Groq
models run at temperature 0. Because the AI can only add doubt, the worst a varying answer does is
add one question for the client. Three runs of one message are a check that it works, not a
measure of speed under load.

## Completed features, AI pipeline

One line each, for the "List of completed features" answer.

- An AI summary and advice picks on the live site, through GPT-OSS 120B on Groq, with GPT-OSS 20B
  stepping in when it is busy.
- Emails, phone numbers and links hidden in the browser before the AI sees the message, and again
  on the server.
- Every AI sentence and pick checked against the client's words, and dropped when it cannot be
  traced.
- The full brief, plan and reply without any AI, so a failed or slow AI costs the freelancer
  nothing.
- A plain sentence for each kind of AI failure, and a wait time when the limit is reached.
- Limits for each visitor and for the whole site, with reads done in the browser not counted.
- No message text in any log, and no key in the browser.
- Optional readers and writers for Claude, Gemini and a local Llama model through Ollama, off on
  the live site.