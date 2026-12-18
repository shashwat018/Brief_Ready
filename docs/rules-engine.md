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
| `src/lib/lexicon.ts` | 168 vague words and 73 hedges, with the readings to offer the client |
| `src/lib/own.ts` | Reads a whole message without a key: slots, gaps, questions, rules only mode |
| `src/lib/checklists.ts` | The decisions each kind of project needs |

## How a point earns the Confirmed label

1. The quote is searched for in the request. Case, spacing and quote marks may differ.
2. If that fails, `closeMatch` allows one typo in every four words, in words longer than four
   letters only. A number, a date, a count word and a "not" must still match exactly, so
   "25k" never passes as "35k". It will not look at a quote shorter than three words.
3. If that fails too, `shortMatch` takes the two-word quotes `closeMatch` leaves alone. One of the
   two must match the request exactly; that word is the anchor, and only its neighbour may differ.
   The pair must sit inside one sentence. The same exactness holds, so "four pages" never finds
   "five pages". A one-word quote is never forgiven.
4. `sameFigures` demotes a value that holds a figure its quote does not. "five" counts as 5.
5. `saysMore` demotes a value that names a currency, a month or a weekday its quote does not,
   or that gains or loses a "not".
6. `leftOutNot` catches the "not" standing just outside the quote, in English before the words
   and in Hindi after them: "blog nahi chahiye".
7. A vague word or a hedge inside the quote makes the point Unclear, with the word named.
8. A hedge that begins a clause of its own splits the point: "Menu, gallery and a contact page"
   stays Confirmed and "maybe online orders later" becomes an Unclear point with its own question.
9. Anything the freelancer adds or changes is marked "Added by you" or "Changed by you" and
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
- The lexicon grew from the 38 words of the first draft to 168 words and 73 hedges, which meets
  the "about 150 terms" of the Round 1 proposal.
- Splitting a point into a Confirmed fact and an Unclear qualifier now covers hedges as well as
  vague words. Before, one "maybe" at the end of a list left the whole list open.

## Round 3, improvement I1: what the Evidence Lock still cannot do

The Round 1 proposal described I1 as typo tolerant matching, demoting a point that says more than
its quote, and highlighting in both directions. Most of that shipped in Round 2, so the Round 1
wording would promise work that is already done. These three are what is really left, and the
first one is a hole we can show.

### I1a. The key noun check

Today a value is demoted when it holds a figure, a currency, a month, a weekday or a "not" that
its quote does not. It is not demoted when it holds a **thing** the quote does not. On the
request "We need a website with a menu page", a reading of

    quote: "a menu page"   value: "A menu page and a blog"

is shown as Confirmed, with the client's own words beside it. The blog was never mentioned. This
only reaches the screen through the large model reader, because our own reader builds every value
out of the quote itself, but it is still the promise we make at the top of the README.

The check: a Confirmed value may not contain a deliverable or feature word, from the checklist
cues and the word families, that appears nowhere in the client's message. Not merely absent from
the quote, absent from the whole message, so an honest paraphrase is never punished.

How we prove it: 20 seeded readings whose value adds one such word, all demoted to Unclear, and
Confirmed precision on the 16 held out requests no lower than it is now.

**Built.** `addedThing` in `src/lib/evidence.ts`, called from `createDraft` beside the vague word
and negation guards. When it fires the point leaves Confirmed and the client's own words replace the
value, because something they never asked for must not stay on the card beside their quote.

The vocabulary is not a list kept by hand. Each slot in `src/lib/checklists.ts` already carries a
curated cue, written to find that slot mentioned in a client's message, and those cues are this
product's own vocabulary of deliverables and features. Whatever a cue finds in the value and never in
the client's message is a thing nobody asked for. Only the sections that describe what gets made are
read, so a budget or a deadline is never called an added thing, and a cue hit beginning with a figure
is skipped because `sameFigures` holds quantities exact already.

Building it found one interaction worth keeping. Where the model corrects the client's spelling the
corrected word is not in the message, so the check first refused readings that had done nothing
wrong. The Evidence Lock's own typo rule now decides, and "website" stands when the client wrote
"websit".

The numbers, in `src/lib/added.test.ts`: all 20 seeded readings are refused, and the guard was run
over every Confirmed value the own reader produces on all 39 messages in `training/check.json`, 297
of them, refusing none. That is the expected result rather than a null one: the own reader builds
every value out of the quote, so only the large model reader can add a thing. The suite went from
131 tests to 137.

One correction to the proof named above. `npm run check` cannot measure Confirmed precision, because
`training/check.ts` scores `segments` and `projectType` and never calls `createDraft`. Its numbers
are unchanged at 264 of 275 tune and 136 of 187 test, and that is why. The 297 value run is the
measurement that bears on this change.

One known limit, kept in the tests rather than hidden. The cues group a slot's words together but
cannot say which of them mean the same thing, so renaming the client's own "photos" as "pictures" is
refused. The cost is one point the freelancer glances at, against a false Confirmed, which is the
harm the README promises to prevent.

### I1b. Highlighting in both directions

Hovering a point lights up the client's words today. The other direction, selecting text in the
message and seeing which points rest on it, was in the Round 1 proposal and is not built. It is
what lets a freelancer check a brief sentence by sentence instead of point by point.

**Built.** `pointsInRange` in `src/lib/review.ts` names every point with evidence inside a stretch of
the message. `RequestText` gives each rendered piece its starting offset, so a selection can be read
back as an offset into the client's own text. Hovering behaves exactly as before while nothing is
selected, and a selection is not wiped by the mouse moving off an underlined fragment. Collapsing the
selection clears it.

The proof has changed, and the change is declared rather than quietly dropped. The Round 2 plan said
user tests with five to eight freelancers. That cannot be run inside a 72 hour window. In its place is
an end to end test in `tests/e2e/site.spec.ts`: selecting the whole message lights more than one
point, selecting a single underlined fragment lights fewer, and clearing the selection clears them.
The logic is tested separately in `src/lib/select.test.ts`, including a selection dragged backwards, a
part of a quote being enough, and a selection that only touches a quote at one character, which does
not count.

That test earned its place immediately: it caught a bug in the first version of this feature before it
was pushed. A selection boundary carries an offset, but the offset counts characters inside a text
node and children on an element. Reading both as characters put the start and the end of a
single-fragment selection at the same place, so selecting one underlined fragment lit nothing.

How we prove it: in user tests with five to eight freelancers, they can say correctly which words
each fact came from.

### I1c. Short quotes and repeated quotes

Two limits we know about and have written in the README. A typo is forgiven only in quotes of
three words or more, so "gallery page" against "gallary page" is dropped rather than found. And a
quote that appears twice always lights up the first place, even when the point means the second.

How we prove it: a set of two word quotes each with one typo, all found, with numbers, dates and
negations still exact; and a set of requests where a quote appears twice, each point matched to
the place it means.

**Built, with the second half narrowed after measurement.**

For short quotes, `shortMatch` in `src/lib/evidence.ts` handles exactly two words by anchoring
rather than scanning. One of the two must match the client's text exactly; that word is the anchor,
and only its neighbour may differ. That is stricter than letting either of two words slip, which
would allow half a short quote to be wrong. The pair must also sit inside one sentence, as it did
when the client wrote it. The forgiveness never reaches what the Evidence Lock holds, because
`typo()` refuses numbers, dates, counts and negations, so "four pages" never finds "five pages" and
"no blog" never finds "a blog". `evidenceAt` calls it last, after `locate` and `closeMatch`, so
nothing that already matched changes.

For repeated quotes, `locate` found one occurrence and stopped. It is now one line over `everyAt`,
which finds them all, and a point places its own quotes in the order it wrote them: each takes the
first place at or after the quote before it, and the nearest when there is none. Finding every place
first and choosing afterwards, rather than searching from a position, is what lets the choice look
backwards as well as forwards, so a reading given out of order still lands somewhere sensible.

The choice is deliberately not carried from one point to the next, and this is the part worth
reporting. The first attempt carried it. Measured against every point the own reader produces on all
39 messages in `training/check.json`, 529 of them, that version moved 8 spans: four off the opening
sentence and onto the email signature, where "Green Solutions", "Sparkle Inc" and "Hire A Freelancer"
appear a second time, and one off "March 1st, 2023", the start date, onto "February 20th, 2023", the
date for replying. Kept inside one point it moves 2 spans, both of them a second quote that had
matched an earlier duplicate and now sits beside the first, as in "I've attached our brand guidelines
and some inspiration images to get you started". No point was gained or lost either way.

So two separate points quoting the same words still share the first place. Telling a genuine second
mention from a signature needs the reader's own segment position carried through to `createDraft`,
which the own reader holds and does not pass on. That is the next step. The limit is asserted in the
tests rather than left unsaid. The suite grew by nine tests.

### Still to build

All three parts of I1 are built: I1a, I1b and I1c.

Every one of them was written inside the Round 3 window. First versions of I1a and I1c, written on
15 December, reproduced work done before the window opened, which Rule 1 does not allow. Those were
withdrawn and both were written again from a different starting point: I1a now reads the checklists'
own slot cues instead of word families and a list kept by hand, and I1c anchors a short quote on the
word that matches exactly instead of scanning, and finds every place a quote appears before choosing
between them.

The rewrite was done in two passes, and the second is worth recording. The code was written fresh,
but the examples the tests run on were carried over from the withdrawn versions: 13 of the 20 seeded
readings for I1a were identical to the earlier ones, and the short quote pairs for I1c traced back
the same way. Review caught it. Every example in `src/lib/added.test.ts` and `src/lib/quotes.test.ts`
has since been replaced with new requests, new quotes and new added things, so neither the code nor
the data it is tested on comes from before the window.

Replacing them was not bookkeeping. The new examples immediately exposed two false refusals that the
old ones never reached. A cue can match a longer phrase in one text and a shorter one in the other,
so a client writing "a mobile app for deliveries" against a reading of "A delivery app" had "app"
called an added thing; one name being part of the other is now treated as the same thing. And the
typo rule compared a whole phrase against single words, so it forgave "website" for "websit" but not
"contact form" for "contct form"; it now decides word by word. Both are fixed, and the measurements
were run again afterwards.

## Changes from the Round 1 plan, in the rules engine

For the "Explanation of changes made to the original plan" answer. Siddhant can paste these.

1. **Rules only mode was replaced by our own model in the browser.** Section 5.7 of the build
   plan described a fallback where nothing is ever Confirmed, used when the AI fails. We trained
   a small model that runs in the browser instead. It reads every message with no key at all and
   still confirms what plain code can prove. The AI became an addition, not the main reader.
   There is no `FORCE_RULES_ONLY` flag any more.
2. **Typo tolerant matching moved from Round 3 into Round 2.** The reader needed it to find
   quotes the model had tidied up.
3. **The claim check moved earlier too.** Without it a point could gain a currency the client
   never wrote.
4. **Splitting one point into a Confirmed fact and an Unclear qualifier now covers hedges**, not
   only vague words. Before, one "maybe" at the end of a list left the whole list open.
5. **The lexicon is 168 vague words and 73 hedges**, against the "about 150 terms" promised. The
   groups follow ISO/IEC/IEEE 29148. The last six words came from mining the labelled messages.
6. **The question order differs from section 5.6**, on purpose. See the note above.
7. **Masking covers links written without `http`,** such as `mybakery.com`. The plan named only
   emails, phone numbers and links.
8. **The input cap is 15,000 characters,** not the 6,000 in the plan.

## Completed features, rules engine

One line each, for the "List of completed features" answer. Every line is covered by a test.

- Finds the client's exact words in the message, allowing a different case, spacing and quote
  marks, and one typo in every four words for quotes of three words or more.
- Rejects any quote whose number, date, currency or "not" differs from the message.
- Replaces a value that says more than its quote with the client's own words.
- Catches a "not" standing just outside the quote, in English before the words and in Hindi
  after them.
- Splits one statement into a Confirmed fact and an Unclear qualifier when a vague word or a
  hedge opens only part of it.
- Flags 168 vague words and 73 hedges, each with the readings to put to the client.
- Hides emails, phone numbers of ten digits or more, and links with or without `http`, in the
  browser, without moving a character.
- Reports which checklist decisions of the detected project type are covered, Unclear or
  Missing, and never invents a Missing one.
- Builds the client questions, the brief fields and the deliverables checklist, seven questions
  at most, numbered so a reply can be matched back.
- Reads Hinglish and Devanagari, and Indian money forms: ₹, Rs, Rs., INR, rupees, 25k, 25,000,
  1.5 lakh, 1.5L.
