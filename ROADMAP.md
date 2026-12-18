# Roadmap and future development plan

Where BriefReady goes after the hackathon, in the order we would build it, with what each item
costs. Everything here is work that is **not** in the product today.

Two items have come off this list since it was written, both built during Round 3. Saying so when a
message is not a request shipped as part of I2, and collecting the client's answers shipped as I3's
answer page. Half of the second remains, and it is still below.

## Who it is for

**Today: the solo freelancer in India who takes work over WhatsApp and email.** That is who the
product is shaped around. It reads Hinglish as well as English, it understands `₹25,000`, `25k` and
`1.5 lakh` as the same kind of thing, and it needs no account, because asking a freelancer to sign
up before they can check one client message loses them.

**Next: the two to five person studio.** Same job, but several people share one set of terms and
packages, and a brief has to outlive the browser it was made in.

**Not for: large agencies.** They already run discovery calls and have contracts. The problem we
solve, a vague message and no way to tell what was actually agreed, is a small-operator problem.

## Near term, the first six weeks

These are small, known, and each one closes a limit we have already written down.

**1. Carry the reader's segment position into the draft.** Two points that quote the same words
still both light up the first occurrence. The own reader knows where each segment sits and throws
that away before `createDraft` runs. Passing it through fixes the last part of I1c properly, instead
of the cursor we scoped back after measuring that it dragged quotes onto email signatures. Cost:
roughly a day, no new dependency, measured against the same 529 points on the 39 check messages.

**2. Widen the site word family.** "store" and "shop" sit in the business family, so a reading that
calls a client's own "online store" an "ecommerce storefront" is refused by the key noun check. This
needs care, because "our store is on MG Road" must not start counting as a website. Cost: a day plus
a retrain and a rerun of `npm run check`.

**3. Read a message that has no full stops.** `linesOf` splits the client's message on full
stops, question marks, exclamation marks, newlines and semicolons, then drops any piece over 300
characters. A client who writes one long run-on line, which is how people write on WhatsApp, leaves
nothing the AI may quote: the page now says so plainly and keeps the built-in report, but the
summary, the client's own risk quotes and the chosen advice are all lost. Splitting on commas when
sentences give fewer than two lines, and cutting a long piece up instead of dropping it, would give
those back. A user test showed the reader has the same hole, and it is the worse half. The segmenter cuts on
sentence ends before anything else, so one long line stays one thought: a 331 character request that
named five separate things came back as a single Unclear point, while the same words with full stops
added came back as five, sorted into overview, features and definition of done. Everything else in
that brief came from the three step form, not from what the client wrote. The merge of neighbours
that share a topic is not the cause, measured: capping it changes nothing. What is left is `COST` and
`MAX_JOIN`, the two numbers that decide how willingly the reader starts a new thought, and they must
be moved against messages of this kind rather than the ones we have. The reason we never saw it is
worth recording: all 39 messages in `training/check.json`
produce two or more lines, so the check set does not contain the user we say we built for. Cost: two to three
days, because it is two jobs and not one. Splitting on commas in `linesOf` is the smaller half. Moving
`COST` and `MAX_JOIN`, so the reader starts a new thought inside one long line, is the larger half, and
it must be measured on new run-on messages added to the check set, not on the ones there now.

**4. Rate limits that survive a restart.** Limits are counted in memory, so each server instance
counts separately and a deploy resets them. Moving the counter to a shared store is the first time
this product needs one at all. Cost: a day, plus a hosted Redis or equivalent, a few dollars a month.

## Three months

**5. More than eight project types.** The checklists cover website, web app, mobile app, branding,
video, content writing, marketing and other. Photography, interior design, architecture and event
work all arrive with the same vague-brief problem and none of them fit. Each new type is a checklist,
training phrases and labelled check messages. Cost: about a week each, mostly labelling.

**6. Do not lose a requirement to the aside bin.** Every part of a message becomes a point or an
aside, and an aside is invisible: not a point, and counted as accounted for, so it is not offered as
leftover text either. A user test found a real requirement in there, "It would also help if you are
able to identify the common areas they are found in", which never reached the brief at all. Both
obvious answers fail, and the measurements are worth keeping so nobody repeats them. Showing asides
as leftover text is not it: 37 of the 39 check messages have asides, 87 of the 191 run to six words
or more, and almost all of those are pleasantries, so the Review tab would gain noise on nearly
every message. Nor is reading the checklists' own cues, as the key noun check does: the dropped
sentence contains none of them, while 24 of the 87 long asides do, on words like "email",
"portfolio" and "video". A third, narrower answer is in since 18 December: an aside of six words or
more phrased as an ask ("it would help if you", "can you", "I'd like", "please add") is offered as
text left over. 5 of the 89 long asides in the check set and the examples read like this, the user
test's sentence and four requests for updates or availability, so the Review tab gains almost no
noise. It was built from one real case and will miss a requirement worded any other way. What is
left is the reader itself, which needs sentences of this kind in
the training phrases and in the check set, so it waits on item 7. Cost: a fortnight, most of it
labelling, and it should be measured as the share of the client's requirement sentences that reach
the brief, which is not something the segment score can see.

**7. A check set we can defend.** Today's 39 messages were labelled by an AI, and none is confirmed
to be a real client's message. The proposal said 50, of which 30 real, with two independent
labellers. Until that exists, every accuracy number we publish, our own included, is softer than it
looks. Cost: two weeks, and it is the single most valuable thing on this list for the product's
credibility. The check scores are also not run in CI, so a change that lowers them is caught only if
someone runs `npm run check` by hand.

**8. Marathi, Tamil and Bengali.** Hinglish works because the training phrases include it. The same
approach extends, and India's freelance market is not English-first. Cost: a fortnight per language,
again mostly labelling.

**9. A quote from the settled brief.** The brief already knows what is confirmed, what is open, the
freelancer's own packages and their terms. The next document a freelancer writes by hand is the
quote, and every fact in it is already on screen. Cost: a week, and it is the clearest path to
something people would pay for.

## Six months and beyond

**10. Studio accounts.** Shared terms, shared packages, a library of past briefs. This is the point
where the product stops being account-free and needs a real datastore, which changes the privacy
promise on the front page. That promise is worth keeping as the default, so accounts should be
opt-in and the single-user product must keep working untouched. Cost: three to four weeks, plus
hosting and a written privacy policy.

**11. Send the questions through WhatsApp.** I3 closed half of this. The freelancer copies one answer
link, the client ticks their answers on their own phone, and the answers come back inside the link
with nothing stored on a server. The link is still pasted into WhatsApp by hand. Sending it through
the WhatsApp Business API, and reading the reply back the same way, would remove the last manual
step in the journey. Cost: a month, plus WhatsApp Business approval, which is the slow part, and
per-message fees.

**12. A paid tier.** Free stays usable, because a freelancer checking one message a week is how
people find it. Charging would start at studio accounts and quote generation, not at the reading
itself.

## What we are deliberately not doing

- **Writing the client's message for them.** The product's whole claim is that nothing is confirmed
  unless the client's own words say it. A generator would destroy that.
- **Scoring or rating clients.** Tempting, and it would make the product a liability.
- **Becoming a contract tool.** The advice notes are general and say so. Real contracts need a
  lawyer, and pretending otherwise would hurt the people who trust it most.
