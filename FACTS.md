# Post-session facts: reference values

The "in a nutshell" sheet compares a session with things people can picture (`factLines()` in `app.js`).
Every value is a typical or official figure, rounded. Where sizes vary (animals), the app says "a" (one typical animal), and
counts never round up past the true number ("almost 2", "more than 3", "1½").
Confidence: **C** = official or measured figure, **T** = typical adult, varies by animal, **E** = scientific estimate.

## Regions
Every item is tagged worldwide ("w") or local: "gb", "us", "in". A user sees worldwide items plus their own country's
(`eqRegion()`: settings.region, else the phone's language region, else its time zone). Coins only show where the coin is
known: UK (£1 coins, 8.75 g) and US (quarters, 5.67 g, $0.25).

## Big things (tonnage, one lift's total)
Worldwide (kg): family car 1,300 (T), giraffe 1,200 (T), hippo 1,500 (T), white rhino 2,300 (T), orca 5,500 (T), African
elephant 6,000 (T, adult bull), T. rex 8,000 (E), city bus 11,000 (T, 12 m single deck), humpback whale 30,000 (T), empty
Boeing 737 41,000 (C), Space Shuttle orbiter 78,000 (C), blue whale 150,000 (T), Statue of Liberty 225,000 (C), empty Airbus
A380 277,000 (C), Christ the Redeemer 635,000 (C), Eiffel Tower 10,100,000 (C).
UK: London double-decker bus 12,000 (T), London black cab 2,200 (C), Big Ben's Great Bell 13,700 (C), Angel of the North 200,000 (C).
US: yellow school bus 11,000 (T), monster truck 5,400 (C, Monster Jam minimum), Liberty Bell 943 (C).

## One heavy set
Adult man 80, giant panda 100, sumo wrestler 160, silverback gorilla 160, male lion 190, motorbike 200, grizzly bear 270,
polar bear 450, grand piano 480, horse 500, cow 650 (all T, kg).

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
