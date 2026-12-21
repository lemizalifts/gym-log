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
Siberian tiger|Siberian tigers|250|a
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
hammerhead shark|hammerhead sharks|450|a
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
