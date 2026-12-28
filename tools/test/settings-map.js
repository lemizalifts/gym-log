/* Every setting of the app has one entry here (Kyle 24 Dec: "all things that would need a dependency is thought of on every
   new item we push"). cases/settings-list.js fails when the app uses a setting that is not here, or this list has one that is gone.
   A new setting: can a user turn it off, and is there a part, text, sum or picture that must go with it?
     yes: put it in GATED under its need in gates.js (add the need, and the words that must not show, if it is new);
     no:  put it in FREE under the reason. */
exports.GATED = {
  wearable: "source sourceName wearSince sheetMode",
  body: "calm weight bwLast height fatPct nutri kcalAdj calChg rateW adjV activity kitchenPlan kitchenLink",
  adult: "age dob ageOk",
  cardio: "cardioPlan cplan ctB ctWalk goals styles stepGoal",
  meet: "pl",
  injury: "issues issueType issueNote issueOther",
  gym: "gyms gymDel gymMain gymAt gymGeo gymClose gymSkip cgHome",
  coach: "coach",
  box: "hideF"
};
exports.FREE = {
  "changes how the app looks, sounds or moves, not what it shows": "accent contrast cv motion skin theme topgap ts sound haptics histUnit units",
  "changes a value or a plan, its part shows for everyone": "avoid dayCore dayEnd days exp felt focus figure gender mins name planDays planSched planTabs plateMix plateMixLb plates platesLb priority split sport startW std strict smartRest wdays wdaysNext revSets region mtop",
  "picks which training pages show (progSubs, planSubs)": "trMode",
  "the lifts of Train › Strength, a page that shows only with the Strength style (strShown)": "str",
  "a tool that a person switches on, its card holds the switch": "att attCope attKeep attPlan boff cgRT errReports ex leaveBy mstart privOff ptFin ptLearnOff ptMob ptTape ptWW ss ttBody ttGrind ttIron yrGoals",
  "a state of the block or of this week, with its own check": "deloadAt deloadBase deloadSkip deloadW away hold holdLog ill illLog maintSkip maintSkipN maintWk rvAutoW rvFocus rvMiss startDate",
  "kept for the app itself, never shown": "bestFrom blocks coachOwn colMap drive guides lastBlock qkey sessColFix sheetFrom sheetId sheetIds sheetReady spotifyId tplOk wdFix"
};
// [how the need is turned off, words that may not show on any page then]. Each words entry must match with everything on (settings-off.js)
const CALM = /\bkcal\b|calories (?!and other)|weigh-?in|\bcarbs?\b|hunger|caffeine|creatine|\bBMI\b|\bwaist\b(?!\))/i;
exports.OFF = {
  wearable: [`sourceSet("None")`, /\bHRV\b|\bstrain\b|resting h|recovery %|recovery score|paste stats|\bREM\b|respiratory/i],
  body: [`settings.calm = true`, CALM],
  adult: [`(Object.assign(settings, { dob: dobFromAge(16), age: 16, ageOk: { band: "teen", guardian: true, at: "2026-12-18" }, goals: ["muscle"] }), delete settings.calm)`, new RegExp(CALM.source + "|\\balcohol\\b|\\bDOTS\\b|wilks", "i")],
  cardio: [`(settings.cardioPlan = false, settings.goals = ["muscle"], delete settings.cplan)`, /your cardio plan|cardio today|minutes left this week/i],
  meet: [`delete settings.pl`, /Test meet/],
  injury: [`(settings.issues = [], delete settings.issueType)`, /Knee Active pain/i],
  gym: [`(settings.gyms = [], settings.gymGeo = false, ["gymMain", "gymAt"].forEach(k => delete settings[k]), 1)`, /home gym|town gym/i],
  coach: [`settings.coach = ""`, /ABC123/],
  box: [`settings.hideF = F_ALL().filter(f => f.length > 1).map(f => f[0])`, /^(session rpe|worst joint pain)/i]
};
// every page that the off-one-by-one run opens (cases/settings-off.js)
exports.PAGES = ["today", "train", "plan/week", "plan/program", "plan/machines", "plan/cardio", "plan/build", "plan/import", "progress/overview", "progress/strength", "progress/pl", "progress/body", "progress/review", "progress/cardio", "progress/tt", "me", "me/logq"];
