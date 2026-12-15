# Post-session facts: reference values

The "in a nutshell" sheet compares a session with things people can picture (`factLines()` in `app.js`).
Every value is a typical or official figure, rounded. Where sizes vary (animals), the app says "a" (one typical animal), and
counts never round up past the true number ("almost 2", "more than 3", "1½").
Confidence: **C** = official or measured figure, **T** = typical adult, varies by animal, **E** = scientific estimate.

## Regions
Every item is tagged worldwide ("w") or local: "gb", "us", "in". A user sees worldwide items plus their own country's
(`eqRegion()`: settings.region, else the phone's language region, else its time zone). Coins only show where the coin is
known: UK (£1 coins, 8.75 g) and US (quarters, 5.67 g, $0.25).

## Things to compare with (`ALL` in app.js)
One list of about 90 animals and heavy objects, 2 kg to 10,100 t (typical adult or standard weights, rounded), from
chickens, foxes and Labradors through sumo wrestlers, lions, horses, cars, hippos, elephants, buses, whales and planes to the
Statue of Liberty and the Eiffel Tower. Each line uses 1 to 5 of one thing (Kyle 15 Dec), so every lift finds things that fit
its size: a 120 kg set is a sumo wrestler, a 7 t leg press total is an orca. Local extras: UK (London bus and cab, Big Ben's
Great Bell 13,700, narrowboat, Angel of the North), US (school bus, monster truck, Liberty Bell 943), India (auto rickshaw).
Estimates that vary a lot are marked in the list's comment: T. rex 8 t (E), king-size bed with frame 100 kg (T), train
carriage 45 t (T), diesel train engine 120 t (T, class 66 is 127 t).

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
