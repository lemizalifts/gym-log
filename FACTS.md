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
`facts.js` holds two lists. **things**: one per line, `name|plural|kg|kind|region|how to say "one"` (kind: a animal,
p person, o object, v vehicle, l landmark; region empty = worldwide, gb/us/in = local only). **templates**: sentence
formulas per metric (top set, biggest set, one lift's total, session, week, everything logged, average rep, Moon, Mars)
with slots {lift} {load} {reps} {sets} {total} {thing} {setdesc} {x}. A line = one formula + one thing that fits 1 to 5
times. The app stores every formula+thing pair a user has seen and picks unseen pairs first. With 518 things and 61
formulas, Kyle's current numbers give about 3,950 different lines; more things or formulas plug in with no code change.
Weights are typical adult or standard values. Wikidata's mass data was tried for bulk import on 15 Dec and rejected: it mixes
birth and adult weights (tiger 1.2 kg, Asian elephant 95 kg), so every added thing must be checked by hand.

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
- Blinks while looking at a screen: about 7 a minute (studies give roughly 4-9; relaxed blinking is 15-20).
- Climb: lifting work = tonnage × 0.5 m mean bar travel; height = that ÷ body weight. Worldwide: Leaning Tower of Pisa 56 m,
  Statue of Liberty 93, Great Pyramid 139, Eiffel Tower 330, Empire State 443, Burj Khalifa 828, Mont Blanc 4,808, Everest 8,849.
  UK: Big Ben's tower 96, the Shard 310, Ben Nevis 1,345. US: Washington Monument 169. India: Qutub Minar 73, Statue of Unity 182.
- Steps: 0.75 m a step (typical adult walking stride; the line says so). Steps come from the daily steps column.
  Routes (km), worldwide: Sydney Harbour Bridge 1.149, marathon 42.195, Panama Canal 82, Grand Canyon 446, Nile 6,650,
  Great Wall main wall 8,850, equator 40,075, Moon 384,400. UK: Tower Bridge 0.244, Loch Ness 36.2, Hadrian's Wall 117.5,
  Thames 346, Land's End to John o' Groats by road about 1,400. US: Golden Gate Bridge 2.737, Central Park 4.0, Route 66
  3,940. India: Bandra-Worli Sea Link 5.6, Ganges 2,525.
  A route is shown done (1-10 times) or as a part ("48% of the way"), never as more than was walked.
