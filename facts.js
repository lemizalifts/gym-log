/* Gym Nut post-session facts: things to compare with, and sentence formulas (Kyle 15 Dec).
   things: one per line, name|plural|kg|kind|region|how to say "one". kind: a animal, p person, o object, v vehicle, l landmark.
   region: empty = known worldwide; gb, us, in = only users in that country. kg = typical adult or standard weight.
   templates: [id, metric, text, kinds]. A line is one template + one thing, 1 to 5 of it. The pair is stored, so a user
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
Thanksgiving turkey|Thanksgiving turkeys|7|o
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
zebra|zebras|380|a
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
eland|elands|600|a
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
minibus|minibuses|5000|v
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
aardvark|aardvarks|60|a
giant anteater|giant anteaters|35|a
porcupine|porcupines|12|a
raccoon|raccoons|8|a
coyote|coyotes|14|a
lynx|lynxes|20|a
warthog|warthogs|80|a
tapir|tapirs|250|a
okapi|okapis|250|a
wildebeest|wildebeest|250|a
musk ox|musk oxen|350|a
elk|elk|320|a
anaconda|anacondas|70|a
alligator|alligators|360|a
Nile crocodile|Nile crocodiles|410|a
leatherback turtle|leatherback turtles|500|a
dolphin|dolphins|200|a
beluga whale|beluga whales|1400|a
narwhal|narwhals|1200|a
elephant seal|elephant seals|2500|a
basking shark|basking sharks|5000|a
giant squid|giant squids|275|a
bluefin tuna|bluefin tuna|250|a
marlin|marlin|200|a
emu|emus|40|a
cassowary|cassowaries|50|a
baby gorilla|baby gorillas|2|a
baby elephant|baby elephants|110|a
baby giraffe|baby giraffes|70|a
foal|foals|50|a
calf|calves|40|a
piglet|piglets|2|a
garden tortoise|garden tortoises|2|a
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
log for log press|strongman logs|100|o
real Christmas tree|real Christmas trees|30|o
canoe|canoes|30|v
kayak|kayaks|25|v
rowing boat|rowing boats|100|v
speedboat|speedboats|1500|v
small sailing yacht|small sailing yachts|3000|v
RNLI lifeboat|RNLI lifeboats|18000|v|gb
fishing trawler|fishing trawlers|200000|v
tugboat|tugboats|300000|v
moped|mopeds|100|v
e-bike|e-bikes|25|v
racing bike|racing bikes|8|v
Harley-Davidson|Harley-Davidsons|340|v
sports car|sports cars|1500|v
Land Rover Defender|Land Rover Defenders|2300|v
VW camper van|VW camper vans|1600|v
classic VW Beetle|classic VW Beetles|800|v
Ford Transit van|Ford Transit vans|2100|v
horsebox lorry|horsebox lorries|7500|v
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
dodo|dodos|12|a
wild turkey|wild turkeys|8|a
Canada goose|Canada geese|4|a
golden eagle|golden eagles|5|a
flamingo|flamingos|3|a
pelican|pelicans|9|a
albatross|albatrosses|9|a
king penguin|king penguins|14|a
red panda|red pandas|5|a
sloth|sloths|5|a
armadillo|armadillos|5|a
honey badger|honey badgers|10|a
wolverine|wolverines|14|a
Tasmanian devil|Tasmanian devils|8|a
dingo|dingoes|15|a
African wild dog|African wild dogs|25|a
spotted hyena|spotted hyenas|60|a
baboon|baboons|25|a
mandrill|mandrills|30|a
bonobo|bonobos|40|a
howler monkey|howler monkeys|7|a
gibbon|gibbons|7|a
lemur|lemurs|3|a
impala|impalas|55|a
gazelle|gazelles|25|a
springbok|springboks|40|a
fallow deer|fallow deer|60|a
roe deer|roe deer|25|a
white-tailed deer|white-tailed deer|70|a|us
mule deer|mule deer|80|a|us
bighorn sheep|bighorn sheep|100|a|us
mountain goat|mountain goats|85|a
ibex|ibexes|80|a
kudu|kudus|250|a
oryx|oryxes|200|a
Cape buffalo|Cape buffalo|700|a
gaur|gaur|1000|a
banteng|bantengs|700|a
Texas longhorn|Texas longhorns|700|a|us
Highland pony|Highland ponies|400|a|gb
Arabian horse|Arabian horses|450|a
Belgian draft horse|Belgian draft horses|900|a
mule|mules|400|a
pony|ponies|250|a
miniature horse|miniature horses|90|a
Vietnamese pot-bellied pig|pot-bellied pigs|60|a
green sea turtle|green sea turtles|160|a
loggerhead turtle|loggerhead turtles|135|a
hammerhead shark|hammerhead sharks|450|a
tiger shark|tiger sharks|500|a
ocean sunfish|ocean sunfish|1000|a
swordfish|swordfish|90|a
Atlantic salmon|Atlantic salmon|5|a
giant Pacific octopus|giant Pacific octopuses|15|a
harbour seal|harbour seals|100|a
leopard seal|leopard seals|450|a
fur seal|fur seals|150|a
bottlenose dolphin|bottlenose dolphins|200|a
minke whale|minke whales|8000|a
pilot whale|pilot whales|2500|a
fin whale|fin whales|60000|a
bowhead whale|bowhead whales|80000|a
right whale|right whales|60000|a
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
pinball machine|pinball machines|110|o
jukebox|jukeboxes|150|o
piano stool|piano stools|10|o
double bed mattress|double bed mattresses|30|o
bunk bed|bunk beds|80|o
oak dining table|oak dining tables|80|o
under-counter fridge|under-counter fridges|30|o
tumble dryer|tumble dryers|40|o
range cooker|range cookers|150|o
cast-iron radiator|cast-iron radiators|70|o
boiler|boilers|40|o
ride-on lawn mower|ride-on lawn mowers|200|v
Segway|Segways|50|v
BMX bike|BMX bikes|11|v
tandem bike|tandem bikes|20|v
go-kart|go-karts|80|v
snowmobile|snowmobiles|250|v
dirt bike|dirt bikes|110|v
Vespa scooter|Vespa scooters|130|v
tuk-tuk|tuk-tuks|350|v
golf cart|golf carts|400|v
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
camper van|camper vans|3500|v
milk float|milk floats|2000|v|gb
ice cream van|ice cream vans|3500|v
food truck|food trucks|6000|v
bulldozer|bulldozers|20000|v
steamroller|steamrollers|10000|v
small hovercraft|small hovercraft|1500|v
jet boat|jet boats|2000|v
small fishing boat|small fishing boats|2000|v
glider|gliders|300|v
hot air balloon|hot air balloons|300|v
microlight|microlights|200|v
Piper Cub|Piper Cubs|350|v
light helicopter|light helicopters|700|v
air ambulance helicopter|air ambulance helicopters|3000|v
seaplane|seaplanes|2500|v
Lear jet|Lear jets|6000|v
Red Arrows Hawk jet|Red Arrows Hawk jets|4500|v|gb
F-35 fighter jet|F-35 fighter jets|13000|v
Harrier jump jet|Harrier jump jets|6300|v
Lancaster bomber|Lancaster bombers|17000|v|gb
empty Hercules plane|empty Hercules planes|34000|v
Apollo command module|Apollo command modules|5800|v
lunar lander|lunar landers|15000|v
Hubble Space Telescope|Hubble Space Telescopes|11000|v||the Hubble Space Telescope
Stonehenge bluestone|Stonehenge bluestones|3000|l|gb
Easter Island statue|Easter Island statues|12000|l
Great Pyramid block|Great Pyramid blocks|2500|l
giant manta ray|giant manta rays|1300|a
caracal|caracals|14|a
serval|servals|12|a
golden jackal|golden jackals|11|a
black-backed jackal|black-backed jackals|8|a
white stork|white storks|3.5|a
griffon vulture|griffon vultures|7.5|a
Andean condor|Andean condors|10|a
California condor|California condors|9|a|us
Tasmanian tiger|Tasmanian tigers|25|a
ocelot|ocelots|10|a
Asian black bear|Asian black bears|100|a
chamois|chamois|35|a
black swan|black swans|5.5|a
shoebill stork|shoebill storks|5.5|a
dugong|dugongs|360|a
sun bear|sun bears|46|a
Iberian lynx|Iberian lynxes|10|a
vicuña|vicuñas|50|a
saiga antelope|saiga antelopes|38|a
rhesus macaque|rhesus macaques|6.5|a
Indian rhino|Indian rhinos|1600|a
striped hyena|striped hyenas|35|a
blackbuck|blackbucks|38|a|in
sika deer|sika deer|53|a
spectacled bear|spectacled bears|110|a
sloth bear|sloth bears|100|a
fossa|fossas|9.5|a
binturong|binturongs|13|a
quokka|quokkas|3|a
proboscis monkey|proboscis monkeys|13|a
sambar deer|sambar deer|180|a|in
pronghorn|pronghorns|45|a|us
maned wolf|maned wolves|22|a
Japanese snow monkey|Japanese snow monkeys|9|a
sei whale|sei whales|20000|a
African penguin|African penguins|3.5|a
hawksbill turtle|hawksbill turtles|67|a
bat-eared fox|bat-eared foxes|4|a
waterbuck|waterbucks|180|a
harbour porpoise|harbour porpoises|53|a
hartebeest|hartebeests|160|a
gerenuk|gerenuks|41|a
gentoo penguin|gentoo penguins|6|a
Ethiopian wolf|Ethiopian wolves|14|a
bongo antelope|bongo antelopes|270|a
giant otter|giant otters|24|a
rhea|rheas|23|a
sable antelope|sable antelopes|220|a
Asian small-clawed otter|Asian small-clawed otters|3|a
muntjac deer|muntjac deer|18|a
rock hyrax|rock hyraxes|3|a
Alpine marmot|Alpine marmots|3.5|a
goliath heron|goliath herons|4.5|a
coati|coatis|4|a
groundhog|groundhogs|3.5|a|us
klipspringer|klipspringers|13|a
Weddell seal|Weddell seals|410|a
spider monkey|spider monkeys|7.5|a
dik-dik|dik-diks|5|a
tree kangaroo|tree kangaroos|7.5|a
red-necked wallaby|red-necked wallabies|16|a
wallaroo|wallaroos|30|a
collared peccary|collared peccaries|20|a
babirusa|babirusas|93|a
Bryde's whale|Bryde's whales|20000|a
Dall sheep|Dall sheep|70|a|us
red river hog|red river hogs|71|a
Hanuman langur|Hanuman langurs|13|a|in
paca|pacas|9|a
pudu|pudus|9.5|a
nilgai|nilgai|180|a|in
European bison|European bison|620|a
clouded leopard|clouded leopards|20|a
fishing cat|fishing cats|11|a
ring-tailed lemur|ring-tailed lemurs|2.5|a
aye-aye|aye-ayes|2.5|a
Philippine eagle|Philippine eagles|5.5|a
harpy eagle|harpy eagles|5|a
gannet|gannets|3|a|gb
Grévy's zebra|Grévy's zebras|380|a
mountain zebra|mountain zebras|300|a
hamadryas baboon|hamadryas baboons|18|a
gelada|geladas|16|a
bush dog|bush dogs|6|a
gray fox|gray foxes|4|a|us
Malayan tapir|Malayan tapirs|300|a
Arctic fox|Arctic foxes|3.5|a
bobcat|bobcats|9.5|a|us
striped skunk|striped skunks|3|a|us
echidna|echidnas|3|a
takin|takins|290|a
chital deer|chital deer|46|a|in
eastern grey kangaroo|eastern grey kangaroos|42|a
nyala|nyalas|100|a
crested porcupine|crested porcupines|19|a
giant armadillo|giant armadillos|45|a
Spanish ibex|Spanish ibexes|61|a
argali sheep|argali sheep|160|a`,
  templates: [
    [
    "t1",
    "top",
    "You just moved {thing}. {reps} times. That was your {lift} at {load}."
    ],
    [
    "t2",
    "top",
    "{load} on {lift}? That's {thing}. Casual."
    ],
    [
    "t3",
    "top",
    "{load} on {lift} today. That's {thing}. Go on, flex."
    ],
    [
    "t4",
    "top",
    "Picture {thing}. Now picture lifting it {reps} times. You did that on {lift}."
    ],
    [
    "t5",
    "top",
    "Your {lift} today was {load}. That's {thing}, and you did it {reps} times."
    ],
    [
    "t6",
    "top",
    "Fun fact: at {load}, your {lift} was {thing}. You moved it {reps} times."
    ],
    [
    "t7",
    "top",
    "If {thing} ever needs lifting, you're qualified. {load} on {lift} today."
    ],
    [
    "t8",
    "top",
    "{reps} reps on {lift}, and every single one was {thing}. Wild."
    ],
    [
    "s1",
    "set",
    "One set of {lift} ({setdesc}) moved {total}. That's {thing}. In one set!"
    ],
    [
    "s2",
    "set",
    "Your best set today moved {total} on {lift}. Honestly, that's {thing}."
    ],
    [
    "s3",
    "set",
    "One set of {lift}, start to finish: {total}. That's {thing} before you even sat up."
    ],
    [
    "s4",
    "set",
    "{setdesc} on {lift} comes to {total}. You moved {thing} without leaving the machine."
    ],
    [
    "s5",
    "set",
    "One set. {total}. Picture {thing}, because that's what {lift} just was."
    ],
    [
    "l1",
    "lift",
    "{lift} alone came to {total} today ({sets} sets, {reps} reps). That's {thing}!"
    ],
    [
    "l2",
    "lift",
    "Add up your {lift} sets and you moved {total}. In real life that's {thing}."
    ],
    [
    "l3",
    "lift",
    "{sets} sets of {lift} and you've shifted {total}. That's {thing}. Not bad for one exercise."
    ],
    [
    "l4",
    "lift",
    "Your {lift} today weighed in at {total}. That's {thing}. On one exercise."
    ],
    [
    "l5",
    "lift",
    "{lift}, {sets} sets, {total}. You just moved {thing}. Let that land."
    ],
    [
    "n1",
    "ton",
    "You moved {total} today. That's {thing}. Let that sink in."
    ],
    [
    "n2",
    "ton",
    "Today you lifted {thing}. Not at once, but all {total} of it was you."
    ],
    [
    "n3",
    "ton",
    "{total} today. If {thing} ever gets stuck somewhere, call yourself."
    ],
    [
    "n4",
    "ton",
    "Add up every rep from today: {total}. You moved {thing}. In one session."
    ],
    [
    "n5",
    "ton",
    "Picture {thing}. That's today's session: {total}, all moved by you."
    ],
    [
    "n6",
    "ton",
    "{total} in one session. That's {thing}, one rep at a time."
    ],
    [
    "w1",
    "week",
    "This week you've moved {total} so far. That's {thing}, and the week isn't over."
    ],
    [
    "w2",
    "week",
    "Your week so far: {total}. That's {thing} you've shifted since Monday."
    ],
    [
    "w3",
    "week",
    "{total} this week already. You've lifted {thing} and still have sessions left."
    ],
    [
    "f1",
    "life",
    "Everything you've logged so far adds up to {total}. That's {thing}. You built that."
    ],
    [
    "f2",
    "life",
    "Since you started, you've moved {total}. That's {thing}, and counting."
    ],
    [
    "m1",
    "moon",
    "On the Moon, the push you put into {lift} ({load}) would lift {total}. That's {thing}. Gravity there is a sixth of ours."
    ],
    [
    "m2",
    "moon",
    "Take today's {lift} to the Moon and you'd be lifting {thing} ({total}) with the same effort."
    ],
    [
    "m3",
    "moon",
    "Moon you is terrifying. The same {lift} push ({load}) lifts {total} up there: {thing}."
    ],
    [
    "r1",
    "mars",
    "On Mars, the push you put into {lift} ({load}) would lift {total}. That's {thing}."
    ],
    [
    "r2",
    "mars",
    "Mars has about 38% of our gravity, so your {lift} push ({load}) moves {total} there: {thing}."
    ],
    [
    "r3",
    "mars",
    "Mars you just lifted {thing}. Same {lift}, same effort, {total}."
    ],
    [
    "a1",
    "rep",
    "Your average rep today moved {load}. So every rep, all {reps} of them, was {thing}."
    ],
    [
    "a2",
    "rep",
    "{reps} reps at about {load} each. That's {thing}, again and again and again."
    ],
    [
    "t9",
    "top",
    "Imagine picking up {thing}. Now do it {reps} times. That's your {lift} at {load}."
    ],
    [
    "t10",
    "top",
    "Heaviest thing you touched today: {load} on {lift}. In other words, {thing}."
    ],
    [
    "t11",
    "top",
    "{load} on {lift}. You basically picked up {thing} for fun."
    ],
    [
    "s6",
    "set",
    "You didn't put {lift} down until you'd moved {total}. That's {thing}."
    ],
    [
    "s7",
    "set",
    "One set of {lift}: {total}. Yes, really. That's {thing}."
    ],
    [
    "s8",
    "set",
    "Best set of the day goes to {lift}: {total}, the weight of {thing}."
    ],
    [
    "l6",
    "lift",
    "Every rep of {lift} today, added up: {total}. Say hello to {thing}."
    ],
    [
    "l7",
    "lift",
    "{reps} reps of {lift} later, you've moved {total}. That's {thing}."
    ],
    [
    "l8",
    "lift",
    "{lift} did the heavy lifting today: {total}. Picture {thing}."
    ],
    [
    "n8",
    "ton",
    "Today's total: {total}. One person. {thing}. That's you."
    ],
    [
    "n9",
    "ton",
    "You walked in, moved {thing} ({total}), and walked out. Normal day."
    ],
    [
    "w4",
    "week",
    "Week check: {total}. You've now moved {thing}. Keep stacking."
    ],
    [
    "w5",
    "week",
    "Put this week's sessions on a scale and you get {total}: {thing}."
    ],
    [
    "f3",
    "life",
    "All your sessions together: {total}. You have now lifted {thing}. Seriously."
    ],
    [
    "f4",
    "life",
    "Your all-time total just hit {total}: {thing}. It only goes up from here."
    ],
    [
    "m4",
    "moon",
    "On the Moon, your {lift} today would have moved {thing}. Same push, {total}."
    ],
    [
    "m5",
    "moon",
    "Your {load} {lift} is a {total} lift on the Moon. That's {thing}, space-style."
    ],
    [
    "r4",
    "mars",
    "Take today's {lift} to Mars and the same push moves {thing} ({total})."
    ],
    [
    "r5",
    "mars",
    "Your {load} {lift} is a {total} lift on Mars. That's {thing}."
    ],
    [
    "a3",
    "rep",
    "Think about it: {reps} times today you moved {thing} ({load} a rep on average)."
    ],
    [
    "p1",
    "min",
    "{mins} minutes in the gym, and every single minute you moved {thing} ({total} a minute)."
    ],
    [
    "p2",
    "min",
    "Your pace today: {total} a minute for {mins} minutes. That's {thing}, every 60 seconds."
    ],
    [
    "p3",
    "min",
    "For {mins} minutes straight you averaged {thing} a minute. That's {total}, on repeat."
    ],
    [
    "p4",
    "min",
    "Every minute of today's {mins}, you shifted {total}. Picture {thing}, once a minute."
    ]
    ]
};
