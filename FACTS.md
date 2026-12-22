# Post-session facts: reference values

The "in a nutshell" sheet compares a session with things people can picture (`factLines()` in `app.js`).
Every value is a typical or official figure, rounded. Where sizes vary (animals), the app says "a" (one typical animal), and
counts never round up past the true number ("almost 2", "more than 3", "1½").
Confidence: **C** = official or measured figure, **T** = typical adult, varies by animal, **E** = scientific estimate.

## Regions
Every item is tagged worldwide ("w") or local: "gb", "us", "in". A user sees worldwide items plus their own country's
(`eqRegion()`: settings.region, else the phone's language region, else its time zone). Coins only show where the coin is
known: UK (£1 coins, 8.75 g) and US (quarters, 5.67 g, $0.25).

## Things and sentence formulas (`facts.js`)
`facts.js` also holds the fact engine (`factLines()`) since 21 Dec. It is not in index.html: it loads when the first set of a session is saved, or when the summary or share card needs it (`loadFacts()`), so app.js stays inside its size budget.
`facts.js` holds two lists. **things**: one per line, `name|plural|kg|kind|region|how to say "one"` (kind: a animal,
p person, o object, v vehicle, l landmark; region empty = worldwide, gb/us/in = local only). **templates**: sentence
formulas per metric (top set, biggest set, one lift's total, session, week, everything logged, average rep, Moon, Mars)
with slots {lift} {load} {reps} {sets} {total} {thing} {setdesc} {x}. A line = one formula + one thing that fits 1 to 5
times. The app stores every formula+thing pair a user has seen and picks unseen pairs first (18 formulas since 21 Dec);
more things or formulas plug in with no code change. The app also keeps the last 3,000 lines a user has seen (gl.eq.texts, about 3 years of sessions) and never shows one of them again word for word, except this session's new best or failure line. Measured 21 Dec: 312 sessions (a year at 6 a week) with the same weights every time give 1,029 lines, none twice, never fewer than 3 a session (test in big-facts.js). 936 sessions (3 years) gave 2,901 lines, none twice. Every line says whether it means today, this week or all-time, and
a count that is not exact goes before the comparison ("almost the weight of a bear", never "the weight of almost a bear").
Weights are typical adult or standard values. Wikidata's mass data was tried for bulk import on 15 Dec and rejected: it mixes
birth and adult weights (tiger 1.2 kg, Asian elephant 95 kg), so every added thing must be checked by hand.

Clean-up of 21 Dec (Kyle): 177 things removed and 2 added (Saturn V rocket 2,970 t and Space Shuttle 2,030 t ready to launch, NASA figures, so all-time totals from 1,500 t up still get a comparison), 343 left. Removed: animals few people can picture by name (nyala, takin, gerenuk), near-duplicates (steamroller next to road roller), and odd objects (jukebox, hot air balloon, piano stool). Kept: things a gym-goer pictures at once. Fixed: zebra 300 kg (plains zebra), minibus 4 t. Rule for new things: a person must picture it from its name alone.

Bulk import of 15 Dec (98 animals, 518 things in total). An animal was added only when all four checks passed:
1. The weight is the adult body mass in the Amniote life-history database (Myhrvold et al. 2015, released CC0, so no
   credit line is needed). That value, rounded, is the one stored.
2. A second data set (AnAge or PanTHERIA) gives an adult weight within 35% of it. These two were read to check only.
3. The value is inside the adult range known from general reference works (this caught a sea otter at 0.9 kg).
4. People know the animal by name (Wikipedia pages in 45+ languages was the first filter, then a hand pick).
About 1,000 species of 1.5 kg or more pass checks 1 and 2, but most have names few people know (hirola, dibatag,
tucuxi), so they stay out. Snakes and lizards stay out too: the data sets agree with each other on values that are
false (black mamba 31 kg, ball python 9 kg), because they copy from one another.

## Moon and Mars
Same push, weaker gravity: mass lifted = load × 9.81 ÷ g. Moon g = 1.62 (6.1×), Mars g = 3.71 (2.6×). C.

Not used (Kyle 15 Dec): "if an animal were as strong as you" facts. They do not make sense to a reader, and a mouse with
3 AA batteries does not sound hard.

## Other
- Great Pyramid block: 2.5 t (E, mean). Own pyramid: k layers need k(k+1)(2k+1)/6 blocks (1, 5, 14, 30, 55 ...).
- Session details (Kyle 21 Dec): the same session last week (same week day, week before) gives tonnage, reps, top weight
  per lift and session length; the session clock (gl.sess, paused time left out) gives minutes and one set about every
  N minutes (sets ÷ minutes, rounded to half a minute). Rest timer times are not used: people leave it running or skip it.
  Sets with a logged RIR of 2 or less count as "2 reps or fewer from failure". The count is distinct sessions logged.
- Log facts (Kyle 21 Dec): top set against body weight (Daily body weight); estimated one-rep max (the app's e1RM model,
  compound lifts only) against the first session of that lift in the log; most reps ever at one exact load, beaten today;
  top load four weeks ago (25 to 31 days back) against today; all-time reps; timed hours (session clock); weeks in a row
  with every planned session done; start time when it is the earliest or latest of the last 30 days (5+ other sessions);
  sessions at today's gym. Milestones come first: sessions 10, 25, 50, 75, 100, 150 ... 1,000 then every 250; reps
  1,000 to 1,000,000; timed hours 10 to 1,000.
- Removed 21 Dec (Kyle): average rep weight, blinks, pace per minute and climb height lines. The climb line assumed 0.5 m
  of travel for every rep, which is wrong for most lifts.
- Steps: 0.75 m a step (typical adult walking stride; the line says so). Steps come from the daily steps column.
  Routes (km), worldwide: Sydney Harbour Bridge 1.149, marathon 42.195, Panama Canal 82, Grand Canyon 446, Nile 6,650,
  Great Wall main wall 8,850, equator 40,075, Moon 384,400. UK: Tower Bridge 0.244, Loch Ness 36.2, Hadrian's Wall 117.5,
  Thames 346, Land's End to John o' Groats by road about 1,400. US: Golden Gate Bridge 2.737, Central Park 4.0, Route 66
  3,940. India: Bandra-Worli Sea Link 5.6, Ganges 2,525.
  A route is shown done (1-10 times) or as a part ("48% of the way"), never as more than was walked.
