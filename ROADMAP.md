# Roadmap: next ideas (not built yet)

Added 12 Dec 2026 from Kyle's app review. Status notes updated 14 Dec 2026 (app 1.43.0). Order = what to build first. The rule for every item: add a field or a screen only if it changes what the coach does, or it saves the lifter a real step.

## Build first

1. **Offline-first set logging. Built (1.47.0):** each Train card says "On this phone" or "In your sheet", and a write that hangs counts as no signal after 20 s. Still open: a test on a real phone with a dropping connection. Original note: **mostly in place, finish it.** Already built: the app opens from the copy of the sheet kept on the phone, and every change goes into a write queue that survives reloads and sends when signal returns ("N changes waiting" banner). Missing: a clear per-set state ("saved on phone" vs "in your sheet"), and a test on a real dropping connection (a set saved while the request hangs must not freeze the card). Low risk, high value in basement gyms.
2. **Demo access levels (admin, coach, user).** 1.25.0 made "Film a demo" owner-only (`isAdmin()`). Next: a real role field per user (admin / coach / user), so a coach's own demo replaces Kyle's for that coach's clients. This is the base for the coach plans below, so it comes before them.
3. **Three-tier demos per exercise.** Same template for Kyle and for coaches: *Set-up* (novice: how to set the machine), *Feel it* (cues for lifters who cannot feel the target muscle), *Optimise* (tempo and advanced techniques). On the card: one demo button with three tabs (Set-up / Feel / Optimise); default tab = the user's training age from onboarding; the others are one tap away. No filter screen needed.
4. **Next-session sticky note on the exercise card, with coach push-back. Built (1.45.0, behind a pill since 1.63.0):** last session's note shows on the card, and the coach pushes back when the note says hold but the numbers say go. Still open: a note that stays for weeks (needs a sheet column; Kyle's choice). A 3-word pinned note ("Seat on 4", "use straps") that shows the next time the lift comes up. The coach reads it: if the note says "don't go heavier" but the last sessions' reps and RIR say the lifter is ready, the coach says so and explains why. Small build, clear use.
5. **Smart rest timer. Built (1.44.0);** the timer also survives a reload (1.50.0). Default rest from the set just logged, using the Hypertrophy Encyclopedia (2026.1): about 3-4 min after a heavy compound at 0-1 RIR, 90-120 s after an isolation set at 2+ RIR. Keep the current layout: one tap to override, +15 / -15 s.

## Build next

6. **Context-only feeder ramp.** No warm-up bloat. A 1-2 set feeder (snapped to the machine's plates or stack steps) only when (a) it is the first exercise for a fresh muscle group in the session, or (b) the lifter uses a new machine variant (saved machines, 1.26.0) for the first time. Today's rules: full ramp at session start; since 1.36.0 a feeder only on a machine that was never logged. **Done (checked 14 Dec 2026, 1.65.0):** the first exercise of a fresh muscle group already gets 1 feeder set (isolation, 60%) or 2 (compound, 60% and 80%), snapped to the machine's steps, under the label "Already warm"; a second exercise for the same muscle gets none. Nothing left to build here.
7. **Asymmetry trend alert in Progress. Built (1.46.0):** "One side behind" card in Progress > Strength. One-side reps and the weaker-side +1 set rule already exist. Add a Progress alert when one limb stays behind for 3+ weeks on unilateral work, with a prompt to lead with the weaker side and to check mobility or joint limits.
8. **Superset and intensity-technique UI on Train. Mostly built (1.36.0 to 1.43.0):** supersets as one slide, paired by kit; a Modifiers drawer with badges for lengthened partials, stretch hold, drop set, rest-pause and BFR; partials after failure in one tap. **Giant sets and round timers built in 1.65.0:** 3 or more lifts with one superset letter are one slide; inside a round the timer is a 15 s walk ("straight into"), and the plan's rest comes after the round. Pairs follow the same rule. Original note: backend ideas exist (form breakdown, cluster / rest-pause, lengthened partials, superset slides). Build the visual flow: link two or more exercises into a superset or giant set with alternating rest timers; log myo-reps or partials after failure in 1-2 taps without making the card longer.
9. **Cardio and steps log in the main flow. Log built in 1.29.0** (Plan > Cardio: steps in Daily, sessions in a Cardio tab). **The coach reads it since 1.54.0** (calorie target, weekly dose against 150 min, one line on leg lifts after a run or hard cardio). Goals change the coach since 1.53.0. Original note: move steps out of Wearables. A plain log for incline walk, stair climber, Zone 2: duration, speed / incline, steps. For people with no wearable. The coach uses it only where it changes a decision (e.g. weekly energy budget).
10. **QR / NFC machine profiles. Built in 1.67.0:** share link, QR code made in the app, NFC write where the browser can, import sheet. Instead of camera recognition: a shareable machine profile link (pulley ratio, sled weight, stack steps, set-up demo) on a QR sticker or NFC tag. Scanning opens that machine as a saved variant. Builds on saved machine variants (1.26.0).

## Later (business)

11. **Coach / sub-admin plans.** The core app stays free; nothing Kyle has built goes behind a paywall. Coaches pay for a seat or roster size; their clients use the app free under that coach; coaches charge their own rates.
12. **Dedicated coach / creator-code model.** A user pays a small fee to follow one coach; the coach gets a revenue share for the clients they bring (like a creator code). Needs items 2 and 3 first, plus payments, a coach dashboard and UK consumer-law checks.

## Recovery rules (Recovery Encyclopedia Part 24.4 build list)
Steps 1 and 2 (R1 to R5) are in the app since 1.34.0. Step 3 (the shared baseline function, Readiness against the own normal, the autonomic second signal) is in 1.68.0. Rule R6 (a week of short sleep holds the load) is in 1.70.0. Import from any wearable by column headers, and the daily data export, are in 1.69.0. Steps 4 to 7, R12 and the time-of-day match need Kyle's choices: see the plan document of 14 Dec.

## Competition levels (lifts with real leaderboards only)
**Built in 1.35.0 (13 Dec 2026):** Progress › Strength › Competition levels card, from comp.js (tools/make-comp.py, project file "Competition levels - cut-offs for app build.csv"). Tested and untested pooled (Kyle, 12 Dec); weightlifting and strongman levels partly our own estimates, marked "est.". Open: competition badges on the call card; a meet-day mode that uses true singles only.
Kyle, 12 Dec 2026. Only for powerlifting (squat, bench, deadlift), weightlifting (snatch, clean and jerk) and strongman max-load lifts (log press, axle press, axle deadlift, Atlas stone to shoulder or platform at max weight). Strongman timed or distance events (yoke, farmers, loading races) vary by implement and course, so they get no level. Machines and the heatmap keep Beginner to World Class (gym standards, rarity colours since 1.29.0).
Levels: 1 Personal, 2 Gym / Club, 3 Local, 4 Regional (county or Home Nation), 5 National, 6 International, 7 Continental, 8 Global (world top 10), 9 World / Olympic (#1), 10 All-Time (world record).
Colours above gold: red, cyan, pink, rainbow. Cut-offs must come from real meet results by sex, bodyweight class and federation (OpenPowerlifting for powerlifting; IWF results for weightlifting; Strongman Archives for strongman), tested vs untested kept apart. Research first, then build.

## Badges and call card (social profile)
Kyle, 12 Dec 2026. Badges come only from real progress (sessions, streaks, new bests, strength tiers, blocks, hard sets, bodyweight-ratio lifts), never from taps. Each badge has a rarity colour by how hard it is. Later, when profiles go social, a user picks badges and a strength tier to show on a call card (like a game insignia).

## Personal protocol log (strictly passive)

13. **Compound / medication notebook.** Blank, user-typed fields only: name, schedule, injection-site rotation, bloodwork dates. Rules that must not change: no pre-loaded PED or compound lists, no dosing templates, no reminders that suggest a dose, no AI advice on what to take or change, and the coach never reads it to make a decision. It is context the person sees next to their own recovery and biomarker trends, nothing more.
   - Legal note: the Fuel Encyclopedia's UK law part (26A) found that software which gives medical advice from a person's own health data can be a medical device under MHRA rules, and a disclaimer does not fix that. AAS, clenbuterol and somatropin are Class C drugs. So the log must stay a notebook. Kyle's rule, 13 Dec 2026: no solicitor will review, and where the law is not clear the app does not act. This item stays not built until that changes.

## Equipment tags: other places to use them

1.26.0 added equipment tags per exercise (pin, plate, cable, Smith, barbell, dumbbells / kettlebells, one side, bodyweight, bands / chains). Places that should read them next:
- the block builder's "Equipment" question: **done in 1.66.0.** It reads the person's own tags first, then the built-in catalogue, then the name;
- the add-exercise picker and swaps (filter by what the gym has);
- the strength score (bodyweight / assisted and bands need their own load maths; today only pull-ups and dips add bodyweight, by name);
- the block builder: 1.27.0 added a built-in catalogue (exercises.js, about 217 exercises with tags) to Add exercise and Swap; the builder still picks only from the Library tab until Kyle OKs it.
