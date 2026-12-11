# The rules engine

Technology and implementation details for the Round 2 submission. Suhan's half.
Gagandeepsingh covers the AI pipeline in his own section.

## What this part is for

The model, large or our own, only proposes. Plain code decides what BriefReady may call
Confirmed. A model can still misread a request, but it cannot pass an invented fact off as
something the client said.

## Where the code is

| File | What it does |
|---|---|
| `src/lib/evidence.ts` | Finds the quote in the request. Rejects a changed number, date, currency or "not" |
| `src/lib/review.ts` | Hides personal data, builds the draft, demotes a point that says more than its quote |
| `src/lib/lexicon.ts` | 162 vague words and 72 hedges, with the readings to offer the client |
| `src/lib/own.ts` | Reads a whole message without a key: slots, gaps, questions, rules only mode |
| `src/lib/checklists.ts` | The decisions each kind of project needs |

## How a point earns the Confirmed label

1. The quote is searched for in the request. Case, spacing and quote marks may differ.
2. If that fails, `closeMatch` allows one typo in every four words, in words longer than four
   letters only. A number, a date, a count word and a "not" must still match exactly, so
   "25k" never passes as "35k". Quotes under three words must match exactly.
3. `sameFigures` demotes a value that holds a figure its quote does not. "five" counts as 5.
4. `saysMore` demotes a value that names a currency, a month or a weekday its quote does not,
   or that gains or loses a "not".
5. `leftOutNot` catches the "not" standing just outside the quote, in English before the words
   and in Hindi after them: "blog nahi chahiye".
6. A vague word or a hedge inside the quote makes the point Unclear, with the word named.
7. A hedge that begins a clause of its own splits the point: "Menu, gallery and a contact page"
   stays Confirmed and "maybe online orders later" becomes an Unclear point with its own question.
8. Anything the freelancer adds or changes is marked "Added by you" or "Changed by you" and
   never carries the "Quote checked" mark.

Measured: 20 of 20 tampered quotes rejected, `src/lib/evidence.test.ts`.

## Vague words and hedges

The lexicon follows ISO/IEC/IEEE 29148, which calls these words unverifiable: a reader cannot
tell whether the finished work meets them. The groups are quality ("modern", "premium"), speed
("ASAP", "at the earliest"), amount ("a few", "some"), comparison ("similar to"), open scope
("etc", "end to end") and the hedges ("maybe", "we will see", "baad mein").

Each vague word carries the readings to put to the client, so a question offers choices instead
of asking the client to explain themselves.

## Personal data

Emails, phone numbers of ten digits or more, links with `http` or `www`, and links written
without either, such as `mybakery.com`, are replaced in the browser by bullets of the same
length. Nothing moves, so every highlight still lands on the right words. The map back to the
original text stays in browser memory and is never sent.

## Decisions that are missing

For each decision the detected kind of project needs, the slot check asks: covered, Unclear or
Missing. Missing decisions come from the checklist, never from the model. Questions are ranked
by what changes the price, then what blocks the start, then what affects quality. Seven at most,
numbered so a reply can be matched back.

One rule in the code is not the rule the Round 2 plan writes down, and the code is the one we
should keep. Section 5.6 of the plan says that at equal priority a Missing decision comes before
an Unclear one. The code does the opposite, and it also lifts anything the client raised but left
vague up one tier. A client who wrote "before Diwali" is asking to be asked about the date, and a
question about words they used reads better than a question about something they never mentioned.
The written plan and the submission PDF need this sentence in place of the old one:

  Questions are sorted by what changes the price, then what blocks the start, then what affects
  quality. Anything the client raised but left vague moves up one tier, because a question about
  their own words is easier to answer. Inside a tier, what they raised comes first, then the
  checklist order.

## When the AI is not there

Rules only mode runs the same lexicon, the same slot check and the same question builder in the
browser. Vague words and missing decisions still appear. Nothing is marked Confirmed, and a
banner says so. A judge never sees an error page.

## What we changed from the Round 1 plan

- Typo tolerant matching moved from Round 3 into Round 2, because the reader needed it to find
  quotes the model had tidied up.
- The claim check moved earlier too. Without it a point could gain a currency the client never
  wrote.
- The lexicon grew from the 38 words of the first draft to 162 words and 72 hedges, which meets
  the "about 150 terms" of the Round 1 proposal.
- Splitting a point into a Confirmed fact and an Unclear qualifier now covers hedges as well as
  vague words. Before, one "maybe" at the end of a list left the whole list open.
