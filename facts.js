/* Gym Nut post-session facts: things to compare with, and sentence formulas (Kyle 15 Dec).
   things: one per line, name|plural|kg|kind|region|how to say "one". kind: a animal, p person, o object, v vehicle, l landmark.
   region: empty = known worldwide; gb, us, in = only users in that country. kg = typical adult or standard weight.
   templates: [id, metric, text, kinds]. {wt} = "the weight of 2 elephants" or "almost the weight of a bear". Every
   template says whether it means today, this week or all-time (Kyle 21 Dec). A line is one template + one thing, 1 to 5 of it. The pair is stored, so a user
   does not see the same pair twice. Add things or templates here; the app picks them up with no other change. */
window.GN_FACTS = {
  things: `chicken|chickens|2.5|a
rabbit|rabbits|2|a
Chihuahua|Chihuahuas|2|a
pineapple|pineapples|1.5|o
house cat|house cats|4.5|a
Maine Coon cat|Maine Coon cats|7|a
bowling ball|bowling balls|7|o
red fox|red foxes|6|a
Jack Russell|Jack Russells|6|a
watermelon|watermelons|8|o
newborn baby|newborn babies|3.5|p
Thanksgiving turkey|Thanksgiving turkeys|7|o|us
car tyre|car tyres|10|o
beagle|beagles|10|a
koala|koalas|9|a
pug|pugs|8|a
Corgi|Corgis|12|a
microwave|microwaves|15|o
badger|badgers|12|a
otter|otters|10|a
Border Collie|Border Collies|18|a
beaver|beavers|20|a
Dalmatian|Dalmatians|25|a
bulldog|bulldogs|23|a
bag of cement|bags of cement|25|o
toddler|toddlers|12|p
full checked suitcase|full checked suitcases|23|o
car battery|car batteries|20|o
Olympic barbell|Olympic barbells|20|o
emperor penguin|emperor penguins|30|a
Labrador|Labradors|32|a
golden retriever|golden retrievers|32|a
German Shepherd|German Shepherds|35|a
Husky|Huskies|23|a
Rottweiler|Rottweilers|50|a
grey wolf|grey wolves|40|a
hyena|hyenas|55|a
cheetah|cheetahs|50|a
leopard|leopards|60|a
snow leopard|snow leopards|45|a
chimpanzee|chimpanzees|50|a
orangutan|orangutans|80|a
capybara|capybaras|50|a
goat|goats|60|a
alpaca|alpacas|65|a
Great Dane|Great Danes|65|a
sheep|sheep|70|a
washing machine|washing machines|70|o
dishwasher|dishwashers|45|o
mountain bike|mountain bikes|14|o
St Bernard|St Bernards|75|a
Newfoundland dog|Newfoundland dogs|65|a
Mastiff|Mastiffs|80|a
adult man|adult men|80|p
adult woman|adult women|70|p
fridge-freezer|fridge-freezers|80|o
red kangaroo|red kangaroos|85|a
jaguar|jaguars|90|a
giant panda|giant pandas|100|a
king-size bed|king-size beds|100|o
wild boar|wild boars|100|a
mountain lion|mountain lions|65|a
ostrich|ostriches|120|a
reindeer|reindeer|120|a
rugby prop|rugby props|120|p
NFL lineman|NFL linemen|140|p
heavyweight boxer|heavyweight boxers|110|p
pig|pigs|120|a
female gorilla|female gorillas|90|a
llama|llamas|150|a
sumo wrestler|sumo wrestlers|160|p
silverback gorilla|silverback gorillas|160|a
Komodo dragon|Komodo dragons|80|a
grey seal|grey seals|230|a
male lion|male lions|190|a
lioness|lionesses|130|a
red deer stag|red deer stags|190|a
motorbike|motorbikes|200|o
Bengal tiger|Bengal tigers|220|a
Siberian tiger|Siberian tigers|176|a
black bear|black bears|150|a
donkey|donkeys|250|a
upright piano|upright pianos|250|o
giant tortoise|giant tortoises|250|a
grizzly bear|grizzly bears|270|a
vending machine|vending machines|300|o
sea lion|sea lions|300|a
quad bike|quad bikes|300|o
jet ski|jet skis|350|o
Shetland pony|Shetland ponies|180|a
zebra|zebras|300|a
saltwater crocodile|saltwater crocodiles|450|a
polar bear|polar bears|450|a
Kodiak bear|Kodiak bears|500|a
grand piano|grand pianos|480|o
horse|horses|500|a
racehorse|racehorses|500|a
moose|moose|500|a
manatee|manatees|500|a
camel|camels|600|a
cow|cows|650|a
water buffalo|water buffalo|700|a
Highland cow|Highland cows|550|a
yak|yaks|580|a
red phone box|red phone boxes|750|o|gb
Cessna light aircraft|Cessna light aircraft|750|v
classic Mini|classic Minis|650|v
golf buggy|golf buggies|400|v
Smart car|Smart cars|900|v
bison|bison|900|a
Shire horse|Shire horses|900|a
Clydesdale|Clydesdales|900|a
dairy bull|dairy bulls|1000|a
Formula 1 car|Formula 1 cars|800|v
great white shark|great white sharks|1100|a
giraffe|giraffes|1200|a
walrus|walruses|1200|a
small hatchback|small hatchbacks|1100|v
family car|family cars|1300|v
hippo|hippos|1500|a
Tesla Model 3|Tesla Model 3s|1800|v
delivery van|delivery vans|2000|v
pickup truck|pickup trucks|2300|v
white rhino|white rhinos|2300|a
SUV|SUVs|2200|v
black rhino|black rhinos|1100|a
Range Rover|Range Rovers|2500|v
stretch limousine|stretch limousines|4000|v
Asian elephant|Asian elephants|4000|a
ambulance|ambulances|4500|v
Black Hawk helicopter|Black Hawk helicopters|4800|v
tractor|tractors|5000|v
orca|orcas|5500|a
African elephant|African elephants|6000|a
minibus|minibuses|4000|v
Triceratops|Triceratops|7000|a
T. rex|T. rexes|8000|a
Stegosaurus|Stegosaurus|5000|a
city bus|city buses|11000|v
long-distance coach|long-distance coaches|13000|v
fire engine|fire engines|14000|v
whale shark|whale sharks|15000|a
bin lorry|bin lorries|15000|v|gb
garbage truck|garbage trucks|15000|v|us
grey whale|grey whales|30000|a
sperm whale|sperm whales|40000|a
humpback whale|humpback whales|30000|a
cement mixer truck|cement mixer trucks|12000|v
excavator|excavators|20000|v
train carriage|train carriages|45000|v
empty Boeing 737|empty Boeing 737s|41000|v
battle tank|battle tanks|60000|v
Space Shuttle|Space Shuttles|78000|v
Brachiosaurus|Brachiosaurus|40000|a
Argentinosaurus|Argentinosaurus|70000|a
diesel train engine|diesel train engines|120000|v
empty Boeing 747|empty Boeing 747s|180000|v
blue whale|blue whales|150000|a
Statue of Liberty|Statues of Liberty|225000|l||the Statue of Liberty
empty Airbus A380|empty Airbus A380s|277000|v
International Space Station|International Space Stations|420000|v||the International Space Station
Christ the Redeemer statue|Christ the Redeemer statues|635000|l||Christ the Redeemer
Eiffel Tower|Eiffel Towers|10100000|l||the Eiffel Tower
Saturn V rocket ready to launch|Saturn V rockets ready to launch|2970000|v
Space Shuttle ready to launch|Space Shuttles ready to launch|2030000|v
London double-decker bus|London double-decker buses|12000|v|gb
London black cab|London black cabs|2200|v|gb
Great Bell of Big Ben|Great Bells of Big Ben|13700|l|gb|Big Ben's Great Bell
canal narrowboat|canal narrowboats|15000|v|gb
Angel of the North|Angels of the North|200000|l|gb|the Angel of the North
yellow school bus|yellow school buses|11000|v|us
monster truck|monster trucks|5400|v|us
Liberty Bell|Liberty Bells|943|l|us|the Liberty Bell
auto rickshaw|auto rickshaws|350|v|in
Royal Enfield motorbike|Royal Enfield motorbikes|195|v|in
Indian elephant|Indian elephants|4000|a|in
Labrador puppy|Labrador puppies|10|a
lamb|lambs|30|a
fawn|fawns|5|a
peacock|peacocks|5|a
swan|swans|11|a
bald eagle|bald eagles|5|a|us
wombat|wombats|30|a
raccoon|raccoons|8|a
coyote|coyotes|14|a
warthog|warthogs|80|a
wildebeest|wildebeest|250|a
elk|elk|320|a
alligator|alligators|360|a
Nile crocodile|Nile crocodiles|410|a
leatherback turtle|leatherback turtles|500|a
dolphin|dolphins|200|a
beluga whale|beluga whales|1400|a
emu|emus|40|a
baby elephant|baby elephants|110|a
baby giraffe|baby giraffes|70|a
foal|foals|50|a
calf|calves|40|a
Dachshund|Dachshunds|10|a
standard Poodle|standard Poodles|25|a
Greyhound|Greyhounds|30|a
Doberman|Dobermans|40|a
Irish Wolfhound|Irish Wolfhounds|60|a
gaming PC|gaming PCs|15|o
65-inch TV|65-inch TVs|25|o
office chair|office chairs|18|o
three-seat sofa|three-seat sofas|70|o
double wardrobe|double wardrobes|90|o
chest freezer|chest freezers|60|o
American fridge-freezer|American fridge-freezers|120|o
cast-iron bath|cast-iron baths|150|o
empty hot tub|empty hot tubs|400|o
pool table|pool tables|350|o
snooker table|snooker tables|600|o
large safe|large safes|500|o
anvil|anvils|100|o
full beer keg|full beer kegs|60|o
full oak barrel|full oak barrels|250|o
pallet of bricks|pallets of bricks|1000|o
tonne bag of sand|tonne bags of sand|1000|o
upright freezer|upright freezers|70|o
treadmill|treadmills|120|o
rowing machine|rowing machines|30|o
squat rack|squat racks|150|o
Smith machine|Smith machines|250|o
cable crossover machine|cable crossover machines|450|o
leg press machine|leg press machines|500|o
big Atlas stone|big Atlas stones|160|o
real Christmas tree|real Christmas trees|30|o
canoe|canoes|30|v
kayak|kayaks|25|v
rowing boat|rowing boats|100|v
speedboat|speedboats|1500|v
small sailing yacht|small sailing yachts|3000|v
RNLI lifeboat|RNLI lifeboats|18000|v|gb
fishing trawler|fishing trawlers|200000|v
moped|mopeds|100|v
e-bike|e-bikes|25|v
racing bike|racing bikes|8|v
Harley-Davidson|Harley-Davidsons|340|v
sports car|sports cars|1500|v
Land Rover Defender|Land Rover Defenders|2300|v
VW camper van|VW camper vans|1600|v
classic VW Beetle|classic VW Beetles|800|v
Ford Transit van|Ford Transit vans|2100|v
giant mining dump truck|giant mining dump trucks|200000|v
empty articulated lorry|empty articulated lorries|15000|v
empty semi-truck|empty semi-trucks|15000|v|us
forklift|forklifts|4000|v
combine harvester|combine harvesters|16000|v
JCB digger|JCB diggers|8000|v|gb
road roller|road rollers|10000|v
small helicopter|small helicopters|700|v
Spitfire|Spitfires|2300|v|gb
Apache helicopter|Apache helicopters|5200|v
small private jet|small private jets|5000|v
F-16 fighter jet|F-16 fighter jets|8600|v
Chinook helicopter|Chinook helicopters|10000|v
London Tube carriage|London Tube carriages|27000|v|gb
tram|trams|35000|v
steam locomotive|steam locomotives|100000|v
wild turkey|wild turkeys|8|a
Canada goose|Canada geese|4|a
golden eagle|golden eagles|5|a
flamingo|flamingos|3|a
king penguin|king penguins|14|a
red panda|red pandas|5|a
sloth|sloths|5|a
honey badger|honey badgers|10|a
dingo|dingoes|15|a
baboon|baboons|25|a
lemur|lemurs|3|a
impala|impalas|55|a
gazelle|gazelles|25|a
white-tailed deer|white-tailed deer|70|a|us
Highland pony|Highland ponies|400|a|gb
mule|mules|400|a
pony|ponies|250|a
miniature horse|miniature horses|90|a
hammerhead shark|hammerhead sharks|230|a
tiger shark|tiger sharks|500|a
swordfish|swordfish|90|a
Atlantic salmon|Atlantic salmon|5|a
giant Pacific octopus|giant Pacific octopuses|15|a
harbour seal|harbour seals|100|a
fin whale|fin whales|60000|a
Velociraptor|Velociraptors|15|a
Spinosaurus|Spinosaurus|7000|a
woolly mammoth|woolly mammoths|6000|a
sabre-toothed cat|sabre-toothed cats|300|a
megalodon|megalodons|50000|a
breeze block|breeze blocks|20|o|gb
cinder block|cinder blocks|17|o|us
paving slab|paving slabs|25|o
big sack of potatoes|big sacks of potatoes|25|o
crate of beer|crates of beer|14|o
full water cooler bottle|full water cooler bottles|19|o
fire extinguisher|fire extinguishers|14|o
traffic cone|traffic cones|4|o
manhole cover|manhole covers|50|o
grandfather clock|grandfather clocks|90|o
arcade machine|arcade machines|120|o
double bed mattress|double bed mattresses|30|o
bunk bed|bunk beds|80|o
oak dining table|oak dining tables|80|o
tumble dryer|tumble dryers|40|o
ride-on lawn mower|ride-on lawn mowers|200|v
BMX bike|BMX bikes|11|v
tandem bike|tandem bikes|20|v
go-kart|go-karts|80|v
snowmobile|snowmobiles|250|v
dirt bike|dirt bikes|110|v
Vespa scooter|Vespa scooters|130|v
tuk-tuk|tuk-tuks|350|v
Fiat 500|Fiat 500s|900|v
Mini Cooper|Mini Coopers|1200|v
Ford Mustang|Ford Mustangs|1700|v
Toyota Prius|Toyota Priuses|1400|v
Jeep Wrangler|Jeep Wranglers|2000|v
Hummer H1|Hummer H1s|3500|v
New York yellow cab|New York yellow cabs|1800|v|us
police car|police cars|1800|v
horse trailer|horse trailers|1000|v
caravan|caravans|1300|v
milk float|milk floats|2000|v|gb
ice cream van|ice cream vans|3500|v
food truck|food trucks|6000|v
bulldozer|bulldozers|20000|v
small fishing boat|small fishing boats|2000|v
air ambulance helicopter|air ambulance helicopters|3000|v
Red Arrows Hawk jet|Red Arrows Hawk jets|4500|v|gb
F-35 fighter jet|F-35 fighter jets|13000|v
Stonehenge bluestone|Stonehenge bluestones|3000|l|gb
Easter Island statue|Easter Island statues|12000|l
Great Pyramid block|Great Pyramid blocks|2500|l
blackbuck|blackbucks|38|a|in
quokka|quokkas|3|a
sambar deer|sambar deer|180|a|in
pronghorn|pronghorns|45|a|us
groundhog|groundhogs|3.5|a|us
spider monkey|spider monkeys|7.5|a
Arctic fox|Arctic foxes|3.5|a
bobcat|bobcats|9.5|a|us`,
  templates: [
    ["t1", "top", "Your heaviest lift today was {lift} at {load}. That is {wt}."],
    ["t2", "top", "You lifted {load} on {lift} today, {reps} times. {load} is {wt}."],
    ["t3", "top", "Today's heaviest weight was {load} on {lift}, for {reps} reps. That is {wt}."],
    ["s1", "set", "Your biggest set today was {lift} at {setdesc}. That set moved {total} in total, which is {wt}."],
    ["s2", "set", "One set of {lift} today moved {total} in total ({setdesc}). That is {wt}."],
    ["l1", "lift", "Your {lift} sets today moved {total} in total ({sets} sets, {reps} reps). That is {wt}."],
    ["l2", "lift", "All your {lift} reps today add up to {total}. That is {wt}."],
    ["n1", "ton", "You moved {total} in total today. That is {wt}."],
    ["n2", "ton", "All your sets today add up to {total}, which is {wt}."],
    ["n3", "ton", "Today's session moved {total} in total. That is {wt}."],
    ["w1", "week", "You have moved {total} this week so far. That is {wt}."],
    ["w2", "week", "This week's sessions add up to {total} so far, which is {wt}."],
    ["f1", "life", "Your all-time total is now {total}. That is {wt}."],
    ["f2", "life", "Everything you have logged since you started adds up to {total}, which is {wt}."],
    ["m1", "moon", "The Moon has about one sixth of Earth's gravity. With the same effort as your {load} {lift} today, you could lift {total} there. That is {wt}."],
    ["m2", "moon", "Your {load} {lift} today would lift {total} on the Moon with the same effort. That is {wt}."],
    ["r1", "mars", "Mars has about 38% of Earth's gravity. With the same effort as your {load} {lift} today, you could lift {total} there. That is {wt}."],
    ["r2", "mars", "Your {load} {lift} today would lift {total} on Mars with the same effort. That is {wt}."]
  ]
};
/* The fact engine (moved out of app.js 21 Dec to keep app.js inside its size budget). This file loads when a session
   starts or the session summary opens (loadFacts() in app.js), not with the app. It takes these helpers from app.js
   (window.GN_APP, set by loadFacts()): fmtKg, nfmt, cap, one, pct, settings. */
const { fmtKg, nfmt, cap, one, pct, settings } = window.GN_APP || {};
const FX = window.GN_FACTS || { things: "", templates: [] };
const ALL = FX.things.split("\n").map(r => r.trim()).filter(Boolean).map(r => { const p = r.split("|"); return { s: p[0], p: p[1], v: +p[2], k: p[3] || "o", rg: p[4] || "w", one: p[5] || 0, th: p[0] }; }).filter(it => it.v > 0);
const TPL = FX.templates.map(([id, m, t, k]) => ({ id, m, t, k }));
const G = { Moon: 1.62, Mars: 3.71 }, EARTH_G = 9.81;
// [route, km, theme, partial wording, region]   walking routes, short to very long
const ROUTES = [["a marathon's distance", 42.195, "marathon", "of the way through a marathon"], ["along the Panama Canal", 82, "panama"], ["along the Grand Canyon", 446, "canyon"],
  ["along the River Nile", 6650, "nile"], ["along the Great Wall of China's main wall", 8850, "greatwall"], ["round the equator", 40075, "equator"], ["to the Moon", 384400, "moon"],
  ["across Sydney Harbour Bridge", 1.149, "sydney"],
  ["across Tower Bridge", 0.244, "towerbridge", 0, "gb"], ["along Loch Ness", 36.2, "lochness", 0, "gb"], ["along Hadrian's Wall", 117.5, "hadrian", 0, "gb"],
  ["along the River Thames", 346, "thames", 0, "gb"], ["from Land's End to John o' Groats by road", 1400, "lejog", 0, "gb"],
  ["across the Golden Gate Bridge", 2.737, "goldengate", 0, "us"], ["along Central Park", 4.0, "centralpark", 0, "us"], ["along Route 66", 3940, "route66", 0, "us"],
  ["across the Bandra-Worli Sea Link", 5.6, "sealink", 0, "in"], ["along the Ganges", 2525, "ganges", 0, "in"]].map(([go, km, th, part, rg]) => ({ go, km, th, part, rg: rg || "w" }));
// coins: [name, g, value in that money, how the sum is written]
const COINS = { gb: ["£1 coins", 8.75, 1, v => "£" + v], us: ["quarters", 5.67, 0.25, v => "$" + v] };
function eqRegion() {   // settings.region wins; else the phone's language, then its time zone
  if (settings.region) return settings.region;
  const l = (navigator.language || "").split("-")[1] || "", tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || "");
  const r = { GB: "gb", US: "us", IN: "in" }[l.toUpperCase()];
  return r || (tz === "Europe/London" ? "gb" : tz === "Asia/Kolkata" || tz === "Asia/Calcutta" ? "in" : /^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Indiana|Boise)/.test(tz) || tz.startsWith("Pacific/Honolulu") ? "us" : "w");
}
const STEP_M = 0.75, BLOCK_T = 2.5, PYR = k => k * (k + 1) * (2 * k + 1) / 6;   // blocks in a k-layer square pyramid
// a count in words that never claims more than the true number: "2 elephants", "almost 3 buses", "1½ hippos", "more than 4 ..."
function howMany(n, it) {
  const k = Math.round(n), f = Math.floor(n), c = Math.ceil(n), w = m => (m === 1 ? one(it) : m + " " + it.p);
  if (n >= 10) return nfmt(n) + " " + it.p;
  if (n >= k && n - k < 0.08) return w(k);
  if (f >= 1 && n >= f + 0.5 && n - f - 0.5 < 0.08) return f + "½ " + it.p;
  if (c - n <= Math.min(0.25, 0.15 * c) + 1e-9) return "almost " + w(c);
  return "more than " + w(f);
}
const weightOf = (n, it) => howMany(n, it).replace(/^(almost |more than )?/, "$1the weight of ");
const ord = n => n + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
/* Pure: the fact lines from the numbers. f = sessionFacts, L = lifeFacts + { rg: region, only: [families] (tests and demos) },
   nm = lift name, rnd = seeded random, seen = { blk: Set, wk: Set } of themes already shown. Returns [{ t, th: [themes], fam }]. */
function factLines(f, L, nm, rnd, seen, key) {
  const used = new Set(), out = [], rg = L.rg || "w", P = list => list.filter(i => i.rg === "w" || i.rg === rg);
  // a line shown word for word before never comes back (Kyle 21 Dec: same weights for weeks); this session's new best or failure line may
  const take = (cands, best) => { cands = cands.filter(c => c && (!seen.texts || !seen.texts.has(c.t) || c.th.some(t => t.endsWith("|" + key))));
    for (const bad of [seen.blk, seen.wk, new Set()]) { const ok = cands.filter(c => c.th.every(t => !used.has(t) && !bad.has(t))); if (ok.length) { const pool = best ? ok.slice(0, 3) : ok, c = pool[Math.floor(rnd() * pool.length)]; c.th.forEach(t => used.add(t)); return c; } }
    return null; };
  const T = f.ton / 1000, lb = settings.units && settings.units.w === "lb", kg = v => lb ? Math.round(v / 0.45359237) + " lb" : fmtKg(v) + " kg", tn = v => lb ? Math.round(v / 0.45359237).toLocaleString("en-GB") + " lb" : v >= 1000 ? nfmt(v / 1000) + " tonnes" : Math.round(v) + " kg";
  const fits = (list, n, lo = 0.85, hi = 5.08) => P(list).filter(it => n / it.v >= lo && n / it.v <= hi).sort((a, b) => b.v - a.v);
  const coin = COINS[rg], pairs = seen.pairs || new Set();
  const M = { top: f.top && f.top.w, set: f.bigSet && f.bigSet.v, lift: f.bigLift && f.bigLift.v, ton: f.ton, week: L.wk, life: L.life, moon: f.top && f.top.w * EARTH_G / G.Moon, mars: f.top && f.top.w * EARTH_G / G.Mars };
  const slot = (m, it) => { const n = M[m] / it.v, x = m === "moon" || m === "mars" ? nfmt(EARTH_G / G[m === "moon" ? "Moon" : "Mars"]) : "";
    const lift = m === "top" || m === "moon" || m === "mars" ? f.top : m === "set" ? f.bigSet : m === "lift" ? f.bigLift : null;
    return { wt: weightOf(n, it), lift: lift ? nm(lift.x) : "", load: f.top ? kg(f.top.w) : "", total: tn(M[m]), x,
      reps: m === "lift" ? f.bigLift.reps : m === "set" ? f.bigSet.r : f.top ? f.top.r : "", sets: f.bigLift ? f.bigLift.sets : "",
      setdesc: f.bigSet ? (f.bigSet.uni ? kg(f.bigSet.w / 2) + " each arm" : kg(f.bigSet.w)) + " × " + f.bigSet.r : "" }; };
  // every template for this metric × every thing that fits (1 to 5 of it); pairs the user has seen go last
  const mass = m => { if (!M[m]) return null; const ts = TPL.filter(t => t.m === m), its = fits(ALL, M[m]); const c = [];
    for (const t of ts) for (const it of its) if (!t.k || t.k.includes(it.k)) c.push({ th: [it.th], pair: t.id + "|" + it.s, t: cap(t.t.replace(/\{(\w+)\}/g, (_, k) => String(slot(m, it)[k] ?? "")).replace(/\b1 (set|rep)s\b/g, "1 $1")) });
    const fresh = c.filter(x => !pairs.has(x.pair)); return take(fresh.length ? fresh : c); };
  const F = {
    passed: () => take(P(ALL).filter(it => it.v >= 10000 && L.life >= it.v && L.life - f.ton < it.v).sort((a, b) => b.v - a.v).map(it => ({ th: [it.th], t: `Your all-time total is now ${nfmt(L.life / 1000)} tonnes. Today it passed the weight of ${one(it)} (${nfmt(it.v / 1000)} tonnes).` })), true),
    ton: () => mass("ton"), lift: () => mass("lift"), set: () => mass("set"), top: () => mass("top"), week: () => L.wk > f.ton * 1.05 && mass("week"),
    life: () => mass("life"), space: () => mass(rnd() < 0.5 ? "moon" : "mars") || mass("moon") || mass("mars"),
    coins: () => coin && take([{ th: ["coins"], t: `You moved ${tn(f.ton)} today. That is the weight of ${coin[0]} worth ${(v => coin[3](v >= 1e6 ? nfmt(v / 1e6) + " million" : v >= 1000 ? Number(v.toPrecision(2)).toLocaleString("en-GB") : nfmt(v)))(f.ton * 1000 / coin[1] * coin[2])}.` }]),
    next: () => { const it = P(ALL).filter(i => i.v >= 10000 && i.v > L.life).sort((a, b) => a.v - b.v)[0]; if (!it || !(f.ton > 0)) return null; const s = Math.ceil((it.v - L.life) / f.ton); return s <= 150 && take([{ th: [it.th], t: `Your all-time total is ${tn(L.life)}. After ${s} more session${s > 1 ? "s" : ""} like today, it will pass the weight of ${one(it)} (${nfmt(it.v / 1000)} tonnes).` }]); },
    pyramid: () => { const b = L.life / 1000 / BLOCK_T; let k = 0; while (PYR(k + 1) <= b) k++; if (!k || !(f.ton > 0)) return null; const s = Math.ceil((PYR(k + 1) - b) * BLOCK_T * 1000 / f.ton);
      return take([{ th: ["pyramid"], t: `Your all-time total is the weight of ${nfmt(b)} Great Pyramid blocks (about ${BLOCK_T} tonnes each). That is enough for a pyramid of ${k} layer${k === 1 ? "" : "s"}, and ${s} more session${s > 1 ? "s" : ""} like today would add layer ${k + 1}.` }]); },
    walk: (km, scope) => take(P(ROUTES).flatMap(({ go, km: len, th, part }) => { const r = km / len, head = `${scope} about ${nfmt(km)} km. `;
      if (r >= 1 && r <= 10) return [{ th: [th], v: len, t: head + `That is the same as walking ${go} ${r < 1.08 ? "once" : Math.abs(r - 2) < 0.08 ? "twice" : howMany(r, { s: "time", p: "times" })}.` }];
      if (r >= 0.1 && r < 1) return [{ th: [th], v: len, t: head + `That is ${pct(r)} ${part || "of the way " + go}.` }];
      return []; }).sort((a, b) => b.v - a.v), true),
    stepsDay: () => L.steps >= 1000 && F.walk(L.steps * STEP_M / 1000, `Your ${L.steps.toLocaleString("en-GB")} steps today cover`),
    stepsLife: () => L.stepsLife >= 20000 && F.walk(L.stepsLife * STEP_M / 1000, `All the steps you have logged since you started cover`),
    // this session against itself and the same session last week (Kyle 21 Dec: use the session's own details)
    vsLast: () => { const p = L.prev; if (!p || !p.ton || !f.ton) return null; const d = f.ton - p.ton, r = Math.abs(d) / p.ton;
      return take([{ th: ["vsLast"], t: r < 0.02 ? `You moved about the same weight today as in the same session last week (${tn(p.ton)}).` : `You moved ${tn(Math.abs(d))} ${d > 0 ? "more" : "less"} today than in the same session last week (${tn(f.ton)} against ${tn(p.ton)}).` }]); },
    repsLast: () => { const p = L.prev; if (!p || !p.reps || !f.reps || p.reps === f.reps) return null; const d = f.reps - p.reps;
      return take([{ th: ["repsLast"], t: `You did ${f.reps} reps today, ${Math.abs(d)} ${d > 0 ? "more" : "fewer"} than in the same session last week.` }]); },
    time: () => { if (!(L.mins >= 10) || !(f.sets >= 4)) return null; const per = Math.round(L.mins / f.sets * 2) / 2;
      return take([{ th: ["time"], t: `Today's session took ${L.mins} minutes for ${f.sets} sets, which is about one set every ${per} minute${per === 1 ? "" : "s"}.` }]); },
    timeLast: () => { if (!(L.mins >= 10) || !(L.prevMins >= 10)) return null; const d = L.mins - L.prevMins;
      return take([{ th: ["timeLast"], t: Math.abs(d) <= 1 ? `Today's session took ${L.mins} minutes, about the same as the same session last week.` : `Today's session took ${L.mins} minutes, ${Math.abs(d)} minutes ${d < 0 ? "less" : "more"} than the same session last week.` }]); },
    topUp: () => { const p = L.prev; if (!p) return null; const up = Object.entries(f.tops).filter(([n, t]) => p.tops[n] && t.w > p.tops[n].w).map(([n, t]) => ({ x: t.x, a: p.tops[n].w, b: t.w })).sort((u, v) => (v.b - v.a) - (u.b - u.a))[0];
      return up && take([{ th: ["topUp"], t: `Your top weight on ${nm(up.x)} today was ${kg(up.b)}, which is ${kg(up.b - up.a)} more than in the same session last week.` }]); },
    effort: () => f.rirN >= 4 && f.near && take([{ th: ["effort"], t: `${f.near} of your ${f.rirN} sets today ended 2 reps or fewer from failure.` }]),
    count: () => L.n >= 2 && take([{ th: ["count"], t: `Today was your ${ord(L.n)} session since you started.` }]),
    bwx: () => { if (!f.top || !(f.bw > 30) || !(f.top.w > 0)) return null; const r = f.top.w / f.bw; if (r < 0.5) return null;
      return take([{ th: ["bwx"], t: r < 0.95 ? `Your ${kg(f.top.w)} ${nm(f.top.x)} today is ${Math.round(r * 100)}% of your body weight.` : `Your ${kg(f.top.w)} ${nm(f.top.x)} today is ${nfmt(r)} times your body weight.` }]); },
    e1: () => L.e1 && take([{ th: ["e1"], t: `Your estimated one-rep max on ${nm(L.e1.x)} is ${kg(Math.round(L.e1.b))} today, up from ${kg(Math.round(L.e1.a))} in your first session of it.` }]),
    repBest: () => L.repBest && take([{ th: ["repBest"], t: `Your ${L.repBest.r} reps at ${kg(L.repBest.w)} on ${nm(L.repBest.x)} today are the most you have done at that weight. Your best before was ${L.repBest.p}.` }]),
    ago: () => L.ago && take([{ th: ["ago"], t: `Four weeks ago your top weight on ${nm(L.ago.x)} was ${kg(L.ago.a)}. Today it was ${kg(L.ago.b)}.` }]),
    lifeReps: () => L.repsLife >= 1000 && take([{ th: ["lifeReps"], t: `With today's session, you have done ${L.repsLife.toLocaleString("en-GB")} reps since you started.` }]),
    lifeHours: () => L.minsLife >= 600 && take([{ th: ["lifeHours"], t: `Your timed sessions add up to ${nfmt(L.minsLife / 60)} hours since you started.` }]),
    streak: () => L.streak >= 2 && take([{ th: ["streak"], t: `With today's session, you have been on target for ${L.streak} weeks in a row.` }]),
    startT: () => L.early && take([{ th: ["startT"], t: `You started today's session at ${L.start}, your ${L.early} start in the last 30 days.` }]),
    gym: () => L.gym && L.gym.n >= 2 && take([{ th: ["gym"], t: `Today was your ${ord(L.gym.n)} session at ${L.gym.name}.` }]),
    // milestones (Kyle 21 Dec): round session, rep and hour counts reached today come first
    mile: () => { const M2 = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 750, 1000], RP = [1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000], HR = [10, 25, 50, 100, 250, 500, 1000];
      const c = [], before = L.repsLife - (L.repsToday || 0), hrs = L.minsLife / 60, hrs0 = (L.minsLife - (L.mins || 0)) / 60;
      if (M2.includes(L.n) || (L.n > 1000 && L.n % 250 === 0)) c.push({ th: ["count"], t: `Today was your ${ord(L.n)} session since you started.` });
      const rp = RP.filter(v => before < v && L.repsLife >= v).pop(); if (rp) c.push({ th: ["lifeReps"], t: `You passed ${rp.toLocaleString("en-GB")} reps since you started today. Your total is now ${L.repsLife.toLocaleString("en-GB")}.` });
      const hr = HR.filter(v => hrs0 < v && hrs >= v).pop(); if (hr && L.mins) c.push({ th: ["lifeHours"], t: `Your timed sessions passed ${hr} hours since you started today.` });
      return take(c); },
    pr: () => f.prs.length && take([{ th: ["pr|" + key], t: `You set a new best today on ${(a => a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0])(f.prs.map(nm))}.` }]),
    fail: () => f.fail && take([{ th: ["fail|" + key], t: `You took ${nm(f.fail.x)} to failure today, with ${f.fail.r} reps at ${kg(f.fail.w)}.` }]),
    part: () => f.parts && take([{ th: ["part|" + key], t: `You did ${f.parts} partial rep${f.parts > 1 ? "s" : ""} today after your full reps ran out.` }])
  };
  const usedF = new Set(), first = (names) => { for (const n of names) { if (usedF.has(n) || (L.only && !L.only.includes(n))) continue; const c = F[n](); if (c) { usedF.add(n); c.fam = n; return c; } } return null; };
  const shuf = a => a.map(v => [rnd(), v]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
  // 1 headline (a milestone passed today beats tonnage), 2 this session against last week or its time, 3 a comparison or a journey, 4 a moment from the session, else one more of 2 or 3
  const sess = shuf(["vsLast", "repsLast", "time", "timeLast", "topUp", "effort", "count", "bwx", "e1", "repBest", "ago", "lifeReps", "lifeHours", "streak", "startT", "gym"]), odd = shuf(["lift", "set", "top", "space", "week", "coins", "next", "pyramid", "stepsDay", "stepsLife", "life"]);
  for (const slot of [["mile", "passed", "ton"], sess, odd, ["passed", "pr", "fail", "part", ...sess, ...odd]]) { const c = first(slot); if (c) out.push(c); }
  return out;
}
