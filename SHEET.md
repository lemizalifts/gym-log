# Sheet data dictionary

Built by `tools/make-dictionary.py` from `template.json` and the columns the app adds. Do not edit by hand.

Kind: **input** = you or the app type a value; **formula** = worked out in the sheet, do not type over it; **app** = written by the app.

## Log

Header row 4. Data starts on row 5.

| Column | Header | Kind |
|---|---|---|
| A | Week | input |
| B | Day | input |
| C | Exercise | input |
| D | Sets | input |
| E | Reps | input |
| F | RIR | input |
| G | Last week | formula |
| H | Load kg | input |
| I | S1 reps | input |
| J | S1 RIR | input |
| K | S2 reps | input |
| L | S2 RIR | input |
| M | S3 reps | input |
| N | S3 RIR | input |
| O | S4 reps | input |
| P | S4 RIR | input |
| Q | S5 reps | input |
| R | S5 RIR | input |
| S | Flag | input |
| T | Notes | input |
| U | vs last week | formula |
| V | Set-1 index | formula |
| W | Hard sets | formula |
| X | Key | formula |
| Y | Prev row | formula |
| Z | Key2 | formula |
| AA | Plain name | input |
| AB | Prog idx | input |
| AC | Group idx | input |
| AD | S1 load | input |
| AE | S2 load | input |
| AF | S3 load | input |
| AG | S4 load | input |
| AH | S5 load | input |
| AI | S1 split B/M/E | input |
| AJ | S2 split B/M/E | input |
| AK | S3 split B/M/E | input |
| AL | S4 split B/M/E | input |
| AM | S5 split B/M/E | input |
| AN | S1 partial reps | input |
| AO | S2 partial reps | input |
| AP | S3 partial reps | input |
| AQ | S4 partial reps | input |
| AR | S5 partial reps | input |
| AS | Side reps L/R per set | input |
| AT | Machine variant | app |
| AU | Set variants (paused, closegrip ...) | app |
| AV | Done at (first set) | app |

## Daily

Header row 5. Data starts on row 6.

| Column | Header | Kind |
|---|---|---|
| A | Date | formula |
| B | Day | formula |
| C | Week | formula |
| D | Block | formula |
| E | Phase | formula |
| F | Plan session | input |
| G | Session done | input |
| H | Short session (Y) | input |
| I | BW morning kg | input |
| J | BW 7-day avg | formula |
| K | Calories kcal | input |
| L | Protein g | input |
| M | Carbs g | input |
| N | Fat g | input |
| O | Fibre g | input |
| P | Water L | input |
| Q | Caffeine mg | input |
| R | Last caffeine (time) | input |
| S | Creatine (Y/N) | input |
| T | Recovery % | input |
| U | HRV (sleep) ms | input |
| V | RHR (sleep) bpm | input |
| W | Respiratory rate | input |
| X | SpO2 % | input |
| Y | Skin temp dev C | input |
| Z | Bedtime | input |
| AA | Wake time | input |
| AB | Time in bed h | input |
| AC | Hours of sleep h | input |
| AD | Sleep needed h | input |
| AE | Sleep shortfall h | formula |
| AF | Sleep performance % | input |
| AG | Sleep efficiency % | input |
| AH | Sleep consistency % | input |
| AI | Light h | input |
| AJ | Deep (SWS) h | input |
| AK | REM h | input |
| AL | Restorative h | formula |
| AM | Awake h | input |
| AN | Disturbances | input |
| AO | Day strain (end of day) | input |
| AP | Workout strain | input |
| AQ | Workout minutes | input |
| AR | Workout avg HR | input |
| AS | Workout max HR | input |
| AT | Workout kcal | input |
| AU | HR zones 1-3 min | input |
| AV | HR zones 4-5 min | input |
| AW | Day kcal burned | input |
| AX | Steps | input |
| AY | Whoop stress (0-3) | input |
| AZ | Readiness 1-5 | input |
| BA | Session RPE 1-10 | input |
| BB | Soreness chest 1-5 | input |
| BC | Soreness quads 1-5 | input |
| BD | Soreness back 1-5 | input |
| BE | Stress 1-5 | input |
| BF | Joint pain 0-10 | input |
| BG | Hard sets done | formula |
| BH | Session performance vs last week | formula |
| BI | Yesterday day strain | formula |
| BJ | Tomorrow recovery % | formula |
| BK | Notes | input |
| BL | Hunger 1-5 | app |
| BM | Day marks (app) | app |
| BN | Enjoyment (1-5, app) | app |

## Weekly Review

Header row 6. Data starts on row 7.

| Column | Header | Kind |
|---|---|---|
| A | Week | input |
| B | Week start | formula |
| C | BW avg kg | formula |
| D | Change kg | formula |
| E | Calories avg | formula |
| F | Protein avg g | formula |
| G | Steps avg | formula |
| H | Sleep h avg | formula |
| I | Restorative h avg | formula |
| J | Recovery % avg | formula |
| K | HRV avg | formula |
| L | RHR avg | formula |
| M | Day strain avg | formula |
| N | Workout strain avg | formula |
| O | Whoop stress avg | formula |
| P | Readiness avg | formula |
| Q | Session RPE avg | formula |
| R | Stress avg | formula |
| S | Soreness chest avg | formula |
| T | Soreness quads avg | formula |
| U | Soreness back avg | formula |
| V | Session performance avg | formula |
| W | Joint pain max (0-10) | formula |
| X | Sessions done | formula |
| Y | Sets: Chest - upper | formula |
| Z | Sets: Chest - mid/lower | formula |
| AA | Sets: Quads - vasti | formula |
| AB | Sets: Quads - rectus femoris | formula |
| AC | Sets: Hamstrings | formula |
| AD | Sets: Adductors | formula |
| AE | Sets: Glutes | formula |
| AF | Sets: Calves - gastrocnemius | formula |
| AG | Sets: Front delts | formula |
| AH | Sets: Side delts | formula |
| AI | Sets: Rear delts | formula |
| AJ | Sets: Lats | formula |
| AK | Sets: Upper back | formula |
| AL | Sets: Traps | formula |
| AM | Sets: Biceps | formula |
| AN | Sets: Triceps - long head | formula |
| AO | Sets: Triceps - lateral/medial | formula |
| AP | Sets: Forearms | formula |
| AQ | Sets: Abs | formula |
| AR | Pendulum squat (D1) | formula |
| AS | Incline press machine (30 deg) (D2) | formula |
| AT | Chest-supported T-bar row (wide) (D2) | formula |
| AU | Lat pulldown - neutral close grip (D2) | formula |
| AV | Romanian deadlift (D3) | formula |
| AW | Hack squat (D3) | formula |
| AX | Converging chest press machine (D4) | formula |
| AY | Chest index | formula |
| AZ | Chest vs last week | formula |
| BA | Chest vs 2 weeks ago | formula |
| BB | SUGGESTED: Chest | formula |
| BC | DECISION: Chest | input |
| BD | Quads index | formula |
| BE | Quads vs last week | formula |
| BF | Quads vs 2 weeks ago | formula |
| BG | SUGGESTED: Quads | formula |
| BH | DECISION: Quads | input |
| BI | Back index | formula |
| BJ | Back vs last week | formula |
| BK | Back vs 2 weeks ago | formula |
| BL | SUGGESTED: Back | formula |
| BM | DECISION: Back | input |
| BN | SUGGESTED: Everything else | formula |
| BO | DECISION: Everything else | input |
| BP | Notes | input |
| BQ | Sets: Lower back | app |
| BR | Sets: Neck | app |
| BS | Sets: Hip flexors | app |
| BT | Sets: Shins | app |
| BU | Sets: Calves - soleus | app |

## Program

Header row 4. Data starts on row 5.

Cell A3: the app writes "Plan saved" and the time each time it saves a complete plan, or a plan with another exercise. Another phone then knows that its waiting changes were made for an older plan.

| Column | Header | Kind |
|---|---|---|
| A | Day | input |
| B | Weekday | input |
| C | Session | input |
| D | Exercise | input |
| E | Alt 1 (closest) | input |
| F | Alt 2 | input |
| G | Sets W1-2 | input |
| H | Sets W3-4 | input |
| I | Sets W5-6 | input |
| J | Sets W7-8 | input |
| K | Sets W9 deload | input |
| L | Reps | input |
| M | RIR | input |
| N | Rest | input |
| O | Cue | input |
| P | Machine settings (seat, pad, pin, slot) | input |
| Q | Plain name | input |
| R | Group | input |
| S | Anchor | input |
| T | Profile | input |
| U | Chest - upper | input |
| V | Chest - mid/lower | input |
| W | Quads - vasti | input |
| X | Quads - rectus femoris | input |
| Y | Hamstrings | input |
| Z | Adductors | input |
| AA | Glutes | input |
| AB | Calves | input |
| AC | Front delts | input |
| AD | Side delts | input |
| AE | Rear delts | input |
| AF | Lats | input |
| AG | Upper back | input |
| AH | Traps | input |
| AI | Biceps | input |
| AJ | Triceps - long head | input |
| AK | Triceps - lateral/medial | input |
| AL | Forearms | input |
| AM | Abs | input |

## Insights

Header row 4. Data starts on row 5.

| Column | Header | Kind |
|---|---|---|
| A | Outcome | input |
| B | Compared with | input |
| C | Pairs (n) | formula |
| D | Correlation r | formula |
| E | Reading | formula |

## Tape

Header row 4. Data starts on row 5.

| Column | Header | Kind |
|---|---|---|
| A | Week | input |
| B | Date | input |
| C | Site | input |
| D | Reading 1 | input |
| E | Reading 2 | input |
| F | Reading 3 | input |
| G | Mean | formula |
| H | Spread (SD) | formula |

## Tape Summary

Header row 4. Data starts on row 5.

| Column | Header | Kind |
|---|---|---|
| A | Site | input |
| B | Typical error cm | formula |
| C | Real change cm | formula |
| D | Week 0 mean | formula |
| E | Week 2 mean | formula |
| F | Week 4 mean | formula |
| G | Week 6 mean | formula |
| H | Week 8 mean | formula |
| I | Week 9 mean | formula |
| J | Week 10 mean | formula |
| K | Week 12 mean | formula |
| L | Change wk 2 | formula |
| M | Change wk 4 | formula |
| N | Change wk 6 | formula |
| O | Change wk 8 | formula |
| P | Change wk 9 | formula |
| Q | Change wk 10 | formula |
| R | Change wk 12 | formula |
| S | Real? wk 2 | formula |
| T | Real? wk 4 | formula |
| U | Real? wk 6 | formula |
| V | Real? wk 8 | formula |
| W | Real? wk 9 | formula |
| X | Real? wk 10 | formula |
| Y | Real? wk 12 | formula |

## Targets

Header row 4. Data starts on row 5.

| Column | Header | Kind |
|---|---|---|
| A | Item | input |
| B | Value | input |
| C | Unit | input |
| D | Note | input |

## Library

Header row 4. Data starts on row 5.

| Column | Header | Kind |
|---|---|---|
| A | Exercise | input |
| B | Chest - upper | formula |
| C | Chest - mid/lower | formula |
| D | Quads - vasti | formula |
| E | Quads - rectus femoris | formula |
| F | Hamstrings | formula |
| G | Adductors | formula |
| H | Glutes | formula |
| I | Calves - gastrocnemius | formula |
| J | Front delts | formula |
| K | Side delts | formula |
| L | Rear delts | formula |
| M | Lats | formula |
| N | Upper back | formula |
| O | Traps | formula |
| P | Biceps | formula |
| Q | Triceps - long head | formula |
| R | Triceps - lateral/medial | formula |
| S | Forearms | formula |
| T | Abs | formula |
| U | Torque arm | input |
| AH | Lower back | app |
| AI | Neck | app |
| AJ | Hip flexors | app |
| AK | Shins | app |
| AL | Calves - soleus | app |

## Stages

Header row 4. Data starts on row 5.

| Column | Header | Kind |
|---|---|---|
| A | Week | input |
| B | Level Chest | formula |
| C | Level Quads | formula |
| D | Level Back | formula |
| E | Level Other | formula |
| F | Mode Chest | formula |
| G | Mode Quads | formula |
| H | Mode Back | formula |
| I | Mode Other | formula |

## Machines

Header row 1. Data starts on row 2.

| Column | Header | Kind |
|---|---|---|
| A | Exercise | input |
| B | Pulley ratio (resistance per kg on stack) | input |
| C | Start / sled kg | input |
| D | Smallest step kg | input |
| E | Bar kg | input |
| F | Demo video URL | input |
| G | Notes | input |
| H | Calibration (scale = measured with a luggage scale) | input |
| I | Load is (blank = total, each = per side both move, uni = per side one at a time) | input |

## Feedback

Header row 1. Data starts on row 2.

| Column | Header | Kind |
|---|---|---|
| A | When | input |
| B | Version | input |
| C | Screen | input |
| D | Kind | input |
| E | Note | input |

## App settings

Made by the app. Header row 1.

| Column | Header | Kind |
|---|---|---|
| A | Setting (app) | app |
| B | Value (JSON) | app |
| C | Changed at | app |
| E | Lowest app layout that may write | app |

## Gyms

Made by the app. Header row 1.

| Column | Header | Kind |
|---|---|---|
| A | Id | app |
| B | Name | app |
| C | Main gym (1) | app |
| D | Places (lat,lon; lat,lon) | app |
| E | Kit (JSON) | app |
| F | Swaps (JSON) | app |
| G | Changed | app |

## Cards

Made by the app. Header row 1.

| Column | Header | Kind |
|---|---|---|
| A | Card | app |
| B | Locked at | app |
| C | Session date | app |
| D | Plan day | app |
| E | Type | app |
| F | Art | app |
| G | Rarity | app |
| H | Modifiers | app |
| I | Wear | app |
| J | Misprint | app |
| K | Signed | app |
| L | Grade | app |
| M | Edition | app |
| N | Serial | app |
| O | Card text (JSON) | app |
| P | Flags | app |
| Q | Rules version | app |
| R | Pieces version | app |
| U | Seed (row 1): fixes the order of the cards, do not change | app |

## Strength log

Made by the app. Header row 1.

| Column | Header | Kind |
|---|---|---|
| A | Date | app |
| B | Lift | app |
| C | Paused | app |
| D | Max kg | app |
| E | Felt | app |
| F | Notes | app |
| G | Done at | app |
| H to W | S1 kg, S1 reps ... S8 kg, S8 reps | app |
