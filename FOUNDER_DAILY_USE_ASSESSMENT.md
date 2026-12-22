# Founder Daily-Use Assessment — Conqify

**Date:** 2026-12-18 · **Build:** `beta/external-ai-consent` at the branch head, production build,
local-only mode (no Supabase configured — which is the only mode that exists today, because nothing
is deployed).

**Method:** the app was driven the way Mason would drive it on an ordinary day — morning, four real
captures, evening, weekly — against the real production build in a real browser. Not a test suite:
a walkthrough, with screenshots. **Zero page errors** across eleven surfaces.

This is an assessment, not a sprint. It names what a day in Conqify is actually like and proposes
**one** next slice, because "complete the daily-use experience" across four time horizons is not a
bounded piece of work and pretending otherwise would produce a worse product than choosing.

---

## The short version

Conqify's **evening** is genuinely good. Its **capture** is excellent when a sentence is
unambiguous and blocks when it is not. Its **morning** is mostly a to-do list about the app. Its
**weekly** has two surfaces that both call themselves a review.

The single highest-leverage fix is not a feature. It is that **capture stops being frictionless
exactly when a person is in a hurry** — and a founder who cannot empty their head in fifteen
seconds stops opening the app, which is the failure mode this whole brief exists to prevent.

---

## Morning

### What actually appears

With an empty store, `/today` says **"FRIDAY, DECEMBER 18 / Good morning."** and then, filling the
rest of the screen, an eight-item **"Getting started 0/8"** checklist:

> Create a capture · Create or open a workspace · Start a thinking session · Create a goal ·
> Create a project · Import a short document · Inspect a relationship · Open the command center

After one capture it reads **1/8** and is still there, now below a **SUGGESTED NEXT** card — *"Call
the dentist · Due today"* with **Complete / Not today / Reschedule** — and the honest line *"Today
is based on what you've recorded in Conqify."*

### M1 — The morning surface is an app tour, and stays one for weeks · **the main morning defect**

Five of those eight items are not things a founder does in the morning: *start a thinking session*,
*inspect a relationship*, *import a short document*, *create or open a workspace*, *open the command
center*. They are a product tour wearing the clothes of a task list, and they occupy the top of the
first screen of the day until all eight are done.

There **is** a `Skip` button, which is the right escape hatch and is to the product's credit. But
the default experience of opening Conqify on day four is still a checklist about Conqify.

**What I would do:** the checklist earns its place on day one and loses it on day two. Collapse it
to a single dismissible line once the first capture exists, and let the day own the top of the
screen.

### M2 — Commitments and scheduled activities: built, invisible, correct

The brief asks the morning to show *"commitments and scheduled activities."* It does — Day Shape
(LIFEOS-106) states the day's measurable scheduled time, its span, its gap time, and names
double-bookings. `smoke-106` passes **31/31** against its fixture.

It shows nothing here because the calendar is empty. **Not a defect.** Worth saying plainly so it
is not re-built.

### M3 — Goals are absent from the morning

The brief asks the morning to *"identify important goals."* `/today` does not mention goals at all;
`/goals` is a separate destination three clicks away behind the **Work ▾** menu, and said *"Create
your first goal."*

This is defensible — Conqify deliberately derives rather than nags, and a goal list on a morning
screen is how products become guru systems. But *"what am I actually trying to accomplish"* is a
morning question, and right now the answer requires remembering that goals exist.

**What I would do:** not a goals panel. One line, derived, only when it is true: *"Nothing you
recorded today is attached to a goal."* Or nothing at all. The present state — goals being a place
you visit — is the weakest of the three.

---

## Throughout the day

Four sentences were captured, as typed, in sequence.

| # | Typed | What happened |
|---|---|---|
| 1 | *Call the dentist Friday* | **Finished with no question.** "SAVED AS ACTION · Call the dentist · Due today", with Edit and Undo. |
| 2 | *Read the Barth chapter on election before Sunday* | **Stopped to ask.** "POSSIBLE NOTE · Needs your confirmation · Sun, Dec 20 won't be kept on a note — switch it to an Action to keep the date." |
| 3 | *I keep saying yes to things I resent by Thursday* | **Stopped to ask.** Same shape: a note, with a date it will not keep. |
| 4 | *Ask Dana whether the lease renewal is already signed* | **Stopped to ask.** "A note is yours to confirm." |

Capture #1 is the product at its best and is worth protecting: a date parsed, an action created, no
questions, two escape hatches.

### C1 — The capture box is **disabled** while a confirmation is open · **the single highest-leverage fix in this document**

Three of four ordinary captures required a decision before the next could be typed, and the
textarea is `disabled` until that decision is made. I measured it by trying to type the next
sentence and getting a timeout.

This is the one place friction is unaffordable. A founder at a stoplight with four things in their
head is the exact scenario Conqify's capture surface was built for, and it currently makes them
adjudicate a classification question between each one. The likely outcome is not that they answer
three questions — it is that they put the phone down after the second, and the other two are lost.

**What I would do:** accept the capture, queue the question. The capture inbox already exists for
precisely this (`/process` — *"Decide what each capture means"*, and it showed **Processed · 4**
after the walkthrough). Confirmation is inbox work, not stoplight work. The box should never be
disabled by a decision about a *previous* capture.

### C2 — Two of the three questions were created by the system, not by the person

Captures #2 and #3 both contained a date. The system classified them as notes, then noticed a date
it was about to discard, then asked the person to resolve the contradiction:

> *"Sun, Dec 20 won't be kept on a note — switch it to an Action to keep the date."*

The person wrote one coherent sentence. The ambiguity was introduced by the classification, and the
person is being asked to fix it. That is the right *disclosure* — losing a date silently would be
far worse — but the right *resolution* is not a modal decision: it is to keep the date, say so, and
let them correct it later if it was wrong.

### C3 — The panel claimed AI involvement where there was none · **fixed in this PR**

Every escalating capture printed:

> *"Part of this didn't match any rule, so Conqify asked AI for help with it."*

No provider is configured in this build. Nothing was asked and nothing left the machine. The flag
was set **before** the request, from the *intent* to escalate, and never corrected by what came
back — so it was false on every build that has ever run, and would have been false again for every
signed-out or unconsented request after the consent gate landed.

Fixed by setting it from the route's own `source`, and pinned by `smoke-102` assertion 21, which
goes red when the condition is reverted (verified).

---

## Evening

`/today/review` is the strongest surface in the product.

> **CHANGED** — Call the dentist · Added
> **IN YOUR OWN WORDS** — the three captured sentences, quoted verbatim
> *What mattered · What you learned · Worth remembering · Another prompt*
> *"Optional. One sentence, or nothing at all."*
> *"This reflects what was recorded in Conqify. It is not a complete record of your day."*

Quoting the person's own words back, offering prompts without demanding them, and stating its own
limits in one sentence — that is the product's voice working.

### E1 — It does not say what was finished and what was not

The brief's evening asks to *"review completed and incomplete commitments."* The review shows what
**changed** ("Call the dentist · Added") but not what was **completed** versus **left open**. The
data exists — `/actions` showed *Next · 1 · In progress · 0 · Completed · 0*. The evening does not
report it.

### E2 — There is no "prepare for tomorrow"

*"Prepare for tomorrow"* has no step. The review links to *Review this week* and *Past reviews* —
both backwards. The evening ends looking at the day it just finished.

This is the cleanest gap in the whole walkthrough: one derived block, no new concepts, using
records that already exist.

---

## Weekly

### W1 — Two surfaces both call themselves a review · **a navigation defect, not a feature gap**

| Route | H1 | Nav label | Nav group |
|---|---|---|---|
| `/today/review` | **"Review today"** | Review today | Reflect |
| `/review` | **"Today's review"** | Review | More |

`/review` said *"A calm, finite check-in — at most 3 things worth your attention"* and *"Nothing
needs revisiting right now"* — while `/today/review`, on the same day with the same data, had
content.

*"Review today"* and *"Today's review"* are the same four words. A founder cannot tell which to
open, and will eventually open neither.

**What I would do:** this is a rename and a merge, not a build. It should not wait for a sprint.

### W2 — The weekly path is not a path

`/insights` is good and honest — *"A description of what happened in a period you choose — counts
and durations, nothing rated or ranked"*, with real coverage (*4 Captures created · 4 Captures
processed · 1 Actions created*) and a `METRIC DEFINITIONS` section. The brief's *"examine recurring
patterns"* has `/themes`. *"Study accumulated knowledge"* has `/reading` and `/library`.

All of it exists. None of it is reachable **as a weekly sequence**. The weekly review is a
destination you must know to visit, not something the product walks you through.

---

## The structural version of all of the above

### N1 — 42 destinations in 5 dropdown menus

`components/Nav.tsx` defines **42** links across **Capture ▾ · Work ▾ · Learn ▾ · Reflect ▾ · More ▾**,
plus Today, Search, and Workspaces.

Every finding above is a face of this. The morning shows a tour because the day does not own the
morning screen. Goals are absent because they are a destination. There are two reviews because 42
destinations cannot be held in one head. A founder's morning does not begin by choosing among 42
places.

**This is not a redesign request.** It is the reason the small fixes matter: each one moves
something from *a place you go* to *something that is in front of you*.

---

## What I recommend as the next slice — and what I recommend against

**Do this next, as one bounded sprint: C1.** Stop the capture box being disabled by a decision about
a previous capture. Accept the capture, queue the question in the inbox that already exists.

Why this one, over the others:

- It is the only finding where the current behaviour **loses user input** in the realistic case —
  the person stops after the second sentence.
- It needs no new surface, no new concept and no new record type. `/process` already exists and
  already says *"Decide what each capture means."*
- It is the difference between a product that is used every day and one that is opened when there
  is time to be careful. Nothing else in this document changes that.

**Do these as small corrections, not sprints:** W1 (rename and merge the two reviews), M1 (collapse
the checklist after the first capture). Both are small, and both are currently costing more than
they weigh.

**Do E2 after C1** (*prepare for tomorrow*). It is the cleanest genuinely-new piece of work here,
and it is worth doing well rather than soon.

**I recommend against** building a goals panel on the morning screen (M3) or a guided weekly
sequence (W2) yet. Both are real gaps. Both are also the exact shape of change that turns a calm
system into one that tells people how to live, and the product's own principles — *human directed,
deterministic first, calm over noisy, no fake certainty* — are the reason Conqify is worth using at
all. They should be designed deliberately, not bolted onto a readiness sprint.

---

## Not assessed

- **Anything requiring sync.** Cross-device, account switching and two-account isolation are B1/B2
  and need a deployment. See `V1_FOUNDER_DEPLOYMENT_CHECKLIST.md`.
- **Mobile beyond the viewport checks** the browser suite already makes.
- **Whether the copy reads well.** It is accurate — that is testable and tested. Whether it sounds
  like Conqify is a founder judgement, and I have not substituted mine.
- **Long-run use.** One day of one synthetic store is not a month of real life. Several findings
  here (M1, W2) would look different after thirty days of real records, and some would look worse.
