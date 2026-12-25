# Test harness

Runs the app in a headless browser with no Google sign-in and no real sheet.

1. `python3 tools/test/make-seed.py` builds `seed.json` (a new block, made from `template.json`). Run it again when `template.json` changes.
2. `node tools/test/smoke.js` opens every page, logs one set and reports page errors.

Needs Node with Playwright (`require("playwright")`) and Chromium.

To test a change, copy `smoke.js` and use `open()` from `lib.js`. The options and the returned tools are described at the top of `lib.js`. Three things to know:
- `ev("code")` runs inside the app's own scope, so a test can call the app's functions and read its data.
- `mut` changes the seed before the app starts (for example, a logged week 1 so the coach has history).
- Click by script (`logSet`, or `el.click()` in `page.evaluate`). A mouse click on a Train card can land on the header or the tab bar.

## Break-it sample

`node tools/test/break-it.js monkey 1/3` (shares 1/3 to 3/3) runs the monkey on 3 of the 9 app areas, 200 random steps each. `node tools/test/break-it.js year 1/2` (and 2/2) runs 2 made-up lifters for 20 weeks each. The Break-it workflow runs all five shares on every pull request with the PR number as `SEED`, and a failed share prints the replay command. A share whose tool is not on the branch yet (`monkey.js`, `year/`) is skipped with a note.

## Feature tests

`node tools/test/all.js` runs the smoke test and every file in `cases/` (about 4 minutes), and prints one line per file. `node tools/test/all.js cardio` runs only the files whose name holds that word. Each file in `cases/` tests one feature against its rule:

| File | Feature |
|---|---|
| smart-rest | rest timer from the set just logged |
| last-note | last session's note on the card, coach push-back |
| asymmetry | "One side behind" card in Progress |
| pending-state | "On this phone" / "In your sheet" per card, hung write |
| muscle-ranking | ranking editor in Me > Profile |
| kit-filter | kit chips in Add exercise and Swap |
| rest-reload | rest timer after a reload |
| years-caps-days | data that lasts for years, part 1, on a Google Sheet kept in memory (`years.js`): a write past a tab's last row (cardio session 1,000, machine 200) gets its rows and does not hold later saves; Machines and Cardio are read to their end; a date the block has no Daily row for saves nothing into another day; a typed value goes to the day it was typed on |
| qa-queue-reload | sets waiting in the write queue stay on Train and in the phone copy when a refresh reads the sheet; a refresh does not queue the same App settings write again |
| colour-vision | colour-blind safe and greyscale colours |
| colour-vision-types | a colour set per type of colour blindness, checked with a simulation of each type |
| goal-rules | goals change the coach |
| cardio-rules | coach reads the Cardio tab: Type x Effort energy table with 75% credit, dose text, three-condition "cut cardio first", leg-day line triggers, session time, workload, Hot and "legs worked hard" in columns G to J (Conditioning Part 23.1, 23.4, 23.5) |
| attendance-rules | Attendance and Nudges Part 8: weeks on target (ill days leave the target, the week in progress never ends it, quiet under 2, none under 18 or in calm mode), RI5 shows planned sessions done and never "missed", no weigh-in streak badges |
| text-claims | evidence texts and grades match the 22 Dec evidence audit: no "at least as well", "best sign", "usually acceptable", "Mission missed" or "lowest the research supports"; chip grades as in the Hypertrophy Encyclopedia 2026.3; 7 exercise evidence rows (file check, no browser) |
| big-facts | post-session facts: true counts, no theme twice in a session, nutshell lines |
| machine-link | machine profile link, QR code, import sheet (QR read-back needs `npm i jsqr`; skipped without it) |
| baseline | shared baseline function (Recovery 24.2), Readiness against the own normal, autonomic second signal |
| any-wearable | import from any wearable file by column headers, daily data export |
| upload-files | bad files on every upload point (.exe renamed, empty, corrupt, PDF, 500-megapixel PNG): demo clips must be real video bytes before they reach Drive or the Machines tab; photos that are not images say so; data files and Me › Import refuse and write nothing |
| r2-sleep | rule R2 after the Recovery audit (MR48): sleep alone gives the effort cap with the main lift first, never the short session; low readiness with a short night still gives it |
| sleep-hold | rule R6: a week of short sleep or 2 weeks of raised stress holds the load |
| pain-actions | rule R11: pain 3 to 5 offers a lower load, 6+ stops the lift and offers a swap |
| feel-ill | rule R10: "I feel ill" on Today, effort cap or pause, steps back in, ill days leave the baselines |
| language-safety | app text audit 22 Dec: no "missed" wording, no health words in issue hints, no lifespan claim, no body comments in goal lines, Recovery trends card, calm mode hides a weigh-in mission |
| childrens-code | ICO Children's code, high privacy by default: no coach role or public clips under 18, no name in a teen's shared session link; a clip the demo library refused does not stay public |
| gyms-tab | gyms kept in a Gyms tab of the sheet, Me > Gyms, location turned on again after a no |
| xlsx-history | Excel files: Me › Import reads .xlsx tabs (dates, shared text, a title row above the headers); the setup picker can select every type Google Sheets imports and has an Upload tab |
| plan-tab-import | a plan tab with Day, Exercise, Sets and "Sets x Reps" columns: sets and reps kept, a swap list under the plan is not read as days, each lift goes to the right muscle; a plan file in Me › Import opens the plan review, Start / week N = first loads, swap list = Swap options, (SS B) pairs = supersets, a written-out week = training days |
| import-new-block | a plan file imported over a block with a logged set offers "Start a new block with this plan" (old block copied to Block N tabs first, confirm on Plan › Build, Train opens on the new day 1); a plan with more days than setup offers its own days |
| small-phone-fixes | SP1-SP10: gym question out of the sticky Train top and setup's gym page counts, Train top folds on scroll, muscle tiles at 320, sheet titles wrap, six Progress tabs on one row, first-day hints in the page, setup opens Train on lifting |
| strength-bodyweight | strength score: assisted lifts use bodyweight minus the stack, band tag gives no score |
| pinned-note | one pinned note per machine in Machines column N, shown on the card every week |
| session-done | 1.79.0: session-done screen, STR strength sets, competition looks a/b/c |
| powerlifting | 1.100.0: Progress > SBD: countdown home, top set, peaking blocks, forecast, milestones, points formulas, fatigue check, Prilepin and tonnage, overload dial, weight class, badges from true singles |
| feedback-15dec | 15 Dec feedback: Progress week, unscored lifts, guard per muscle, swap in later weeks, partials / hold strip, Cardio day detail, dumbbell label |
| recovery-steps | 1.90.0: night marks and the baseline, new device, deload suggestion (R7), maintenance week (R9), Hunger in a cut, ill days and the streak |
| next-block | 1.103.0: Start the next block: copy tabs first, one write for the clear and the new plan, stop when the copy differs, second press after a failed write |
| gap-return | 1.99.0: Log AV "Done at", rule R12 (back after a gap per muscle), time-of-day match of the first-set rule, Hunger moved to Daily BL |

Add a file to `cases/` with each new feature. Run only that file while you work, and `all.js` once before the pull request.
| warmup-ramp | 1.109.0: warm-up sets by rep range on the first exercise (Conditioning 17.3) |
| research-catalogue | full exercise catalogue from the Equipment and Exercises Encyclopedia: no name twice, credits use app codes, search finds other names |
| desktop-layout | 1.135.0: PC layout (html.dsk only on a wide screen with a mouse, in a browser tab): side bar with sub-pages, picked page layouts, phone gets none of it |
| rest-day-look | 1.152.0: D13 rest day = background only (dots, warm wash, soft shadows, blue-grey corner dots), Today only, default theme only |
| badge-tiles | 1.154.0: D15 = DB3 badges as family tiles (tier word, dots, next badge); every badge stays in the "See every badge" fold |
| desktop-train | D14 = DT1 + D2B notes: web Train side panel with setup, cue, sets/time/moved; compact gym question; Session tools link in the side bar |
| me-hunt | 22 Dec Me and Feedback hunt: name cleaned (length, zero-width, RTL, Zalgo, emoji initials), sheet link pasted, birth date refused with a reason, one Feedback row per tap, note kept before a slow send, 1 MB paste cut to fit a cell, draft kept, typed words kept while the mic listens, Sign out and clear asks first, CSV exports (closing quote, =formula), impossible History rows left out, zip bomb refused, sentence search in settings, fast Light/Dark taps |
| program-folds | D22 = DP1: Program days fold (today open), no trend line, phone rows in 2 lines fit one screen, web table adds Muscles, Rest, Best estimated max, Next target |
| cardio-week | D24 = DC3: Plan > Cardio opens with the plan and this week day by day (done, planned, leg day); hard cardio off leg days and the day before; Quick log second; web plan full width + 3 columns |
| tt14 | TT14 (Training Types Part 4): skill ladders pass/demote/min weeks/gates, Hybrid countdown phases, Riegel range and marathon +5%, 110% cap, timer total time per format, Foundations and progression, gains-only text, no health words, wearable gate, Plan › Week run and cardio days, 320 px and PC |
| today-me-web | Kyle 18 Dec web notes: rest-day Today in 2 wide columns with compact boxes (label left, 132 px box right); Me fills the page; PC wait screen centred with no side bar; phone unchanged |
| phone-layout-switch | D0 option A: on a PC, Me > Look and feel > "Layout on this computer" keeps the phone layout (kept on that computer only, survives a reload); no row on a phone |
| setup-steps | D27 = L2: the sheet setup wait lists the real steps (current one spins, finished ones ticked, real % on the plan step); updates in place; an error shows Try again |
| review-auto-apply | D20: a Sunday review not done by 04:00 on the first day of the next block week gets the suggestions for groups with no decision; once; decisions kept; untrained weeks skipped; the review says so |
| review-deload-week | the review of a deload week (sheet "Deload week", an accepted R7 week, or a group set to DELOAD): HOLD, never a second DELOAD; CUT only for joint pain 6+ (Recovery 23.1) |
| soreness-rir | Recovery 24 Soreness row: soreness 4+ today = 3 reps in reserve on Train for that muscle, matching the Today card |
| `deload-coach-audit.js` | Deload rules against Recovery 23.1, 23.7 and 24.3: short session and low energy keep the deload and the effort cap, a muscle group set to DELOAD is coached as one, the first session after a deload adds no load, no ADD right before a deload week, short sleep alone supports the deload offer |
| meet-links | D34: SBD links to the British Powerlifting, BDFPA and IPF calendars (new tab, no referrer) while no meet is set; a typed meet keeps date, name and federation; card shows name · federation and the countdown; empty federation removed |
| d36-review-web | D36: PC Today on a rest day: greeting headline above the practice card, privacy note at the bottom, review card beside the plan card with Continue in its header, logo in the side bar; phone unchanged |
| d37-review-cards | D37: the 14 review cards (RI1-RI14) under the Sunday review from real data: numbers, saved reason for an open day and focus, focus on Today, month review on the last Sunday, PC 2 columns, no-data lines |
| empty-strength-sbd | Kyle 18 Dec: empty Strength score shows the body map and every muscle "Not ranked yet"; SBD works without a logged session from typed bests (settings.pl.start) |
| strength-d16 | D16: Strength page with plateau finder, records calendar, forecast, lifetime totals, variants and gyms, anchor lifts from the log, competition place; phone tabs Lifts / Records / Compete / Totals; web shows every card |
| exercise-page | D23 = DE3: exercise page at #plan/ex from the history sheet: key numbers, estimated max by week with sets, rep maxes, history, muscles, setup, swaps; web 2 columns |
| review-day-card | D19 = DVD phone: Sunday review card on Today (6 steps, progress, next step), Continue full width at the bottom; opened steps count as done (gl.rvsteps) |
| body-charts | D18 = DY1-DY6: Body charts in own SVG (weigh-in calendar, load vs HRV, sleep vs HRV, food vs target, tape change, goal band on the weight chart); hidden with no data; Recovery trends (was Health trends) sleep average fixed (was NaN) |
| credit-update | EQ1: catalogue credits follow the encyclopedia (EQ2-EQ4, EQ6), Kyle's Library names find their catalogue entry, once-per-sheet Library credit update |
| eq5-muscles | EQ5: lower back, neck, hip flexors, shins and soleus as muscles (Library AH:AL, Weekly Review BQ:BU), catalogue split of the calves |
| ob-pc-setup | D43 (1.196.0): PC setup in 10 pages with every phone question (5 genders + standards, guardian tick under 18, full muscle order by drag or arrows, days count first, own plan, gym name + Find it, coaches page, this-computer page with the browser's own install steps), Today preview uses nutriPlan, finish saves like the phone; phone unchanged |
| qa-text-facts | 1.202.0: text that was wrong for the user: privacy date from PRIVACY_AT, "1 layer", patch note grammar, PC setup typo; first session (no "Same gym as last time?", no "next exercise" after the last set, no "No new bests"); builder with no plan; PC activity answers = OB_ACT; 82.5 kg chip; target 3,260 |
| qa-skip-link | phone setup (new friend, 390x844): "I have used it before" shows only on the first page and is hidden on all 17 later pages, so a tap cannot close setup and drop the answers given |
| gate-hunt | 22 Dec gate hunt: wearable boxes hidden for None whatever the hidden list holds; future, unreadable or UK-format birth dates; old adult answer with a typed age under 18; under 13 never passes; Hide weight and calories On again on a move to 13-17 (Me, setup, sheet, second phone); a kept Lose fat goal under 18 gives no deficit; shortcut links and Tab blocked behind the age check; no body-weight fact while weight is hidden |
| qa-pc-setup | QA of the PC setup (1.197.0): one weekday click on page 5 picks that day; a typed age under 13 or over 90 blocks Continue and Enter and shows the reason; the selected option and the side-card headings reach 4.5:1 contrast in every theme and system setting |
| qa-r2-weight | setup body answers at the edges: a weight left at its default is saved (food targets on Today); PC typed height or weight outside 120-230 cm / 35-250 kg (any unit) or a decimal age blocks Continue and Enter and shows the limit; phone ft/in and st/lb wheels stay inside the cm/kg limits and agree with the readout; PC "1 day", "1 session"; emoji name initials |
| strip-live | Kyle 19 Dec: the live app.js has its comments, line breaks and indents removed by the deploy step (tools/strip.js, esbuild 0.24.0); the stripped file draws every page, logs a set, has no page errors; speed-budget measures that file |
| lazy-contract | App split plan 22 Dec: every file app.js loads on first use is in the service worker list and not in index.html; app.js passes every name a lazy file asks for (no browser) |
| friend-profiles-1/2/3 | friends' phones (sheetMode "own"), not the owner's: 5 profiles from `friends.js` go through the real onboarding (the Excel friend also through the real plan import), every page on phone and PC in light and dark; 3-day plans, day-1 notices, PC first draw |
| qa-text-rule | 1.203.0: a new friend walks the phone and PC setup, Today, Train and Progress (PC: every page, feedback sheet, practice bar, sign-in bar); none of the old punchy or narrative lines show, and the PC never says "tap" |
| fb-owner-alert | the owner's Feedback-button note is written to the owner's sheet first, then sent to the form named Owner (the form's script fires the alert once it finds that row); offline both wait; preview is not Owner; a queued note is sent once; friends still send to their own sheet and the form |
| qa-train-days | a new user who picks Mon, Wed, Fri in setup (phone and PC) gets D1, D2, D3 on Mon, Wed, Fri before and after Build the block > Use as my plan (Program B, Daily F, planFor, Train tabs); the owner's Program column B days are unchanged |
| qa-sw-cache | service worker with a real worker on localhost: every file index.html loads (and the app's logo images) is in SHELL; a new user's second open with no signal runs body.js with no page error; switches.json?x= responses are not stored, so the cache does not grow per open |
| qa-sw-version | service worker on a slow line after an update: a new index.html (?v=NEW) never runs the old cached app.js (?v=OLD); offline, the cached copy of the same version is used |
| queue-safety | sets saved offline survive storage full (the sheet copy moves to IndexedDB) and no IndexedDB; a check-in answer typed, then the app closed, is kept |
| dirty-upgrade | every stored gl.* key and gl.settings set to a value of the wrong kind (old version or damaged): every main page still opens |
| sw-other-app | real service worker: an app update and the Update button delete only the gym app's own old copies (gymnut-v<number>), never another app's offline copy on the same site |
| sw-portal-old-tab | real service worker: offline start with the lazy files, a Wi-Fi login page never replaces the app's offline copy, an open older page reloads when tt.js is newer; a full phone that refuses to store big files still opens online on the new version and offline from its copy |
| stamp-lazy | the deploy stamp writes the version into prog.js and tt.js, and the repo's lines match config.js |
| plan-lost-answer | plan save or import when the answer is lost, broken, 429 or 500: saving again ends the same as one clean save, the phone keeps its plan days |
| history-lost-answer | history import when the answer is lost, broken, 429 or 500: importing the same file again adds each set once |
| profile-lost-answer | Me settings save when making the App settings tab or writing rows gets a lost, broken, 429 or 500 answer: the setting stays on the phone, reaches the sheet on the next start, one tab only |
| back-during-save | Back during "Use this plan": the save finishes and the app does not pull the person back to Plan from the page they went to |
| layout-lost | older sheet, Google adds the Daily columns but the answer is lost: the next column adder in the same start reads the sheet again, so no column is added twice |
| setup-lost-answer | setup when Google did the change but the answer was lost or broken: the own sheet still gets its plan, "Start a new sheet" makes one file, an old marker never refills a ready sheet |
| qa-plan-queue | a new plan (writePlan) with writes still waiting in the queue: offline it is refused with "1 change is still saving to your sheet. Try again when you are online."; online the waiting Log write lands before the plan |
| qa-old-days | a friend set up before 1.200.0 (picked Mon, Wed, Fri; Program B still Mon..Sat) gets their days in Program B once on load (settings.wdFix); days moved by hand and the owner's sheet are not touched |
| qa-setup-reload | a reload at step 5 of the phone setup and page 5 of the PC setup reopens on the same step with the same answers (gl.obDraft); finish clears them |
| qa-second-device | a second phone (fresh localStorage, same sheet) does not apply a review week that another phone already auto-applied (settings.rvAutoW), and waits until the sheet's settings are read |
| qa-r2-library | an imported plan (writePlan) adds each new exercise name to the Library tab, with the catalogue credit or a guessed group, in the same write as the plan, so Progress and Train count its sets; a plan of Library names leaves the Library tab unchanged |
| qa-r2-plan | QA of plans (19 Dec): Plan > Program > Edit refuses sets outside 0 to 8, reps not like 10 or 8-12 and RIR outside 0 to 5, with a sentence; the Next block and shared plan reader caps sets at 1 to 10; writePlan keeps negative sets and empty names out of the sheet; a plan with more sessions than training days is refused with both numbers; the plan editor says "Up to 10 exercises a session." |
| qa-r2-loads | QA round 2 (Train): a load must be a number from 0 up ("12,5" saves as 12.5; "-20", "1e9" and "abc" are refused with a sentence and not written); the recap gives no "more sessions" fact for a total of 0 or less; clearing the last set of the day clears Daily G |
| qa-r2-food | food targets from setup: the training burn counts the sessions in the picked plan (Full body ×3 with 7 days offered = 3 sessions), and a target held up by the lowest target the app sets says so on Me > Targets and the PC Done page, with no claim of a 15% cut |
| copy-guard | BS98: a copy of the app on another address shows a "not the official address" warning; the official, test and preview hosts do not |
| deep-p1-21dec | deep checks 21 Dec: a shared session link (#steal=) keeps the plan editor's limits (10 exercises, 1 to 5 sets, reps and RIR patterns) and text starting with - + = @ is written as text unless it is a plain number (#345); after the block's last week Today says the block is over and links to Plan › Build, Train and Plan open the last week, Quick log says so (#346) |
| sync-hunt-22dec | sync hunt 22 Dec, on a fake sheet that answers (fakesheet.js): a set waiting while the Log tab is sorted or rows move lands on its own lift, or waits with a message when the lift is gone (SH1); a Wi-Fi login page or empty answer is no signal (SH2); an inserted Log column stops the read (SH3); full phone storage is said (SH4); a wrong kind of value typed in App settings is not used (SH5); formula-like names stay text (SH8); feedback is not added twice (SH6); an expired sign-in on plan import keeps the plan (SH7); two windows on one PC keep each other's waiting sets and settings (SH9) |
| tape-repair | Tape rows damaged by #366 (reading 1 in Site, F empty) get their site back and readings in D:F on load; look-alike rows (F filled, no date, text site) are not touched (#368) |
| tape-columns | saving tape readings writes the date to B and the 3 readings to D:F as numbers, and keeps the site name in C (#366) |
| resume-reload | the app comes back from the background after a new block started on the PC: it checks Drive and reloads before any write; an unchanged sheet is not reloaded; typed sets not saved are kept (#364) |
| free-row-two-devices | the phone was left open while the PC added an exercise, a machine and a Library exercise: each new phone row goes to the next free row, not over the PC row (#360) |
| cardio-two-devices | the phone was left open while the PC saved a cardio session: the phone session goes to a new row, not over the PC row (#358) |
| settings-same-load | the app opens on an unchanged sheet (SC15 skip, no sheet read): settings and gyms still sync and the 04:00 Sunday review still runs in that session (#355); a newer app's layout lock (App settings E2) still holds after that open (#370) |
| plan-chaos-22dec | plan hunt 22 Dec: CSV, TSV and .ods plan files, one tab per week, a Week column, Mon-Sat day names, "3 sets of 10", odd cells (sentences, 0, 999999, zero-width, 60,000 letters, 82,5kg, N/A, Rest); a photo, PDF or program picked; a plan into a block that started long ago starts a new block (screen, phone copy, sheet, reload, second phone); Edit plan names and muscle credit; Rest and Cue limits; demo clip type, size and triple tap; machine Step and Bar kg limits; a cell over 50,000 letters no longer stops the write queue |
| year-run-coach | faults found by the 52-week run: the deload week is the plan's own last lighter week for 6, 8, 9 and 12 week blocks (Y1); "Stalled" needs 3 weeks with no gain and never shows in a deload week (Y2); "back after a gap" counts every lift with a direct credit for the muscle (Y3) and still knows the gap in week 1 of a new block (Y4) |
| new-block-load | week 1 of a new block starts a known lift from the last block (best of its last 3 sessions, same load, reps for this card's RIR; gap rule on top); no prefill after pain, for a lift from an older block, a bodyweight lift, a deload week, a plan-file start load or a load over the machine's top |

## Friend profiles and the friend preview

Every other test opens the owner's phone. `friends.js` holds friend profiles (new friend, 3 weeks in with no wearable, own 3-day plan from Excel, no start date, signed out) and `onboard()` / `importPlan()`, which let the app itself make each friend's data. Use them in a test with `open(p.opt)`.

`node tools/preview/build.js <dir>` builds the friend preview: the app's own files, a shim that keeps storage in memory (it lasts through the frame's reloads), runs the clock from the profile's date and refuses every Google request, and a page to pick the profile, phone, small phone or computer, and the theme (as the device, light or dark). The first profile, "new-visitor", starts with an empty phone on the real date and gets a fake Google instead (sign-in, the Sheets and Drive calls and the file window, all in the page), so the age check, sign-in, sheet setup and every onboarding page run the live code. Publish `<dir>` as an artifact. It never touches a real sheet.
| friend-personas | 19 Dec friend run: sessions spread over free days, Swap hides lifts already in the session, goals have no order, maintenance at BMI 30+ with Build muscle or Get stronger (Fuel 2.2), PC setup starts on the Suggested focus, 2 quick swaps per lift in built plans |
| builder-research | 1-2 day plans train every big muscle inside the time picked (Hypertrophy 8.2, 7.3), glute-first plans use squats and RDLs plus hip abduction and say why (Equipment 9.5, 10.7), priority muscles 3x a week only above 12 sets (1.6) |
| wearable-gate | Paste stats, wearable boxes, HRV and recovery score show only when Me › Wearable is set to a device; fails if a new wearable feature skips hasWearable() |

## Friend personas

`node tools/test/personas.js [name ...]` runs 18 made-up new users (ages 13 to 70, women, men, non-binary, 1 to 7 days, phone 320 to 820 px wide, PC 1280 to 1920) through setup, the block builder, "Use as my plan", every session of week 1 (a swap, Finish), the Sunday screens and Feedback. Screens go to `/tmp/fr/<name>/`, notes to `/tmp/fr/results*.json`. About 55 s a person; run 3 at once in separate shells. Chromium only.

`node tools/test/hunt.js [base ...]` is the setting hunter (Kyle 20 Dec). For each base (owner, friend-3wk, friend-excel, or a persona name) it turns each setting and state on and off, reads every page and Today and Train on each day of one week, and saves the text to `/tmp/fr/hunt-<base>.json`. `node tools/test/hunt-report.js` then lists settings that change nothing, words that still show when a setting is off, and training talk on rest days (`/tmp/fr/hunt-hits.json`). About 18 min a base; run 3 at once. New features that depend on a state use the checkers in app.js (SG5: `restKind()`, `isFemale()`, `isTeen()`, `hasCardioPlan()`, `wUnit()` and the rest), and `cases/setting-gates.js` tests them.
| train-plan-20dec | Kyle 20 Dec: no pixel figure on the Train tab, Train for a type not in the plan offers to build it, plain Rest row today in Plan › Week, Program day cards cut to the shortest day with "and N more exercises", caffeine None today |
| setup-hunt-22dec | new-user hunt 22 Dec: Today opens on today after setup; skipping setup asks the age question at once; "none", "N/A", "-" or an invisible mark in the gym box makes no gym; invisible names are refused and control marks taken out; the setup draft is kept on every page; initials keep whole emoji and skip punctuation; with their own days and a non-Monday start, session dates, "Next" on the done screen, the Sunday review's planned sessions and week strip, and the export follow their days |
| template-privacy | Privacy audit 22 Dec: a new sheet built from template.json holds none of the owner's calorie targets or his maintenance and Whoop note; carbohydrate grams stay blank until a calorie target is set. |

## Nightly checks (not in all.js)

- `a11y-sweep.js`: axe-core, tap targets under 24 and 44 px, text under 12 px and sideways scroll, for 2 profiles at 320, 360, 390 and 1366 px (104 screens, about 80 s). Writes `/tmp/fr/a11y.json`.
- `live-wait.js`: waits until the live site serves the release, file for file, and names the test files that the release changed.
- `live-check.js`: opens the live app on a phone and a PC and checks the version, page errors and the first screen.
- They run in `.github/workflows/claude-nightly.yml` and `live-check.yml`; see `.github/claude/README.md`.
| today-hunt | Today bug hunt 22 Dec: numbers as people type them (2,500, 82,5, £, units, sentences), box limits, notes length, Paste stats limits, typing then ‹ › or closing the app, › stops at today, dates after the clocks change |
| a11y-keys | keyboard and screen reader: every sheet is a named modal dialog (focus in, Tab stays in, Escape closes but not while typing in a box, focus back to the opener), a focus ring on every Tab stop, Tab never stops in a closed sheet, button names hold the words they show (axe) |
| a11y-zoom | zoom and small screens: pinch zoom allowed, short windows (phone on its side, PC at 200%) keep half the window to read, at 195-320 px and with Larger text titles break only between words, tables scroll in their card, set buttons 0-4+ stay 24 px wide |
| ios-keyboard-gap | iPhone Home Screen app, tab bar on a short page: the document is one status bar taller than the window (CSS only), and the app never scrolls or resizes the page by itself; a browser tab is left alone |
| coach-hunt-22dec | coach hunt 22 Dec: sheet values the Train page never allows (RIR 99 or -3, reps 9999 or -5, 2147483648 kg), a 3x load jump held as a typo (a drop is followed) until a second session, at most about 10% more from sets over 15 reps, a gap with no "Done at" stamps, machine-maxed slow stage up to 30 reps, no NaN in Plan headlines |
| review-hunt-22dec | Sunday review values typed in the sheet: a suggestion with pasted spaces, a decision typed as "cut " (lit, written back as CUT at 04:00), "??" in a decision cell, an index of NaN or #DIV/0!, soreness "4 out of 5" (1-5 scale only) |
| coach-set-typo | one set's own load cell typed 10 times too big (60, 600, 60): the coach counts it at the session's middle load; a top set with back-off sets and a ramp stay as logged |

`node tools/test/a11y-hunt.js` is not a pass/fail test: it measures every main page in 23 screen states (zoom, foldables, landscape, Larger text, bold, right-to-left, dark/light and a theme switch) and lists what breaks, for a person to turn into cases.

## Year run (not in all.js)

`node tools/test/year/run.js [name ...]` takes 20 made-up lifters (`year/lifters.js`: ages 13 to 80, all 6 training types, 1 to 7 days) through 52 weeks of the real app. Each one goes through setup, the block builder, "Use as my plan", every session, the daily check-ins, the Sunday review and "Start the next block". The year also holds missed weeks, illness, pain, short sleep, goal changes and type changes. The coach's advice is read from the Train card. A lifter model (`year/model.js`) answers it from a strength the app never sees, and the sets are saved with the app's own `writeLog`. The sheet is a fake that works from A1 for every tab (`year/sheet.js`). About 5 to 15 minutes a lifter; run 3 at once. Results go to `/tmp/year/<name>.json` (set `YEAR_OUT` for another folder).

`node tools/test/year/judge.js [rule] [n]` checks each week against 14 rules, each tied to a book section, and writes `judge.json`. `node tools/test/year/trace.js <name> [lift]` prints one lifter's year set by set. A finding becomes a fault only with a failing check in `cases/`.

Not covered: the Weekly Review suggestions that the sheet's own formulas make (the fake sheet has no formulas), Google sign-in, real machines' units, and browsers other than Chromium.
