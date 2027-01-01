/* App text audit 22 Dec: training words only, no guilt words, no body comments, calm mode hides weigh-in missions.
   Each check failed on main before this change. */
const { open, check } = require("../lib.js");
const fs = require("fs"), src = ["app.js", "setup.js", "plan.js", "cardio.js", "me.js", "progress.js", "tap-sheets.js"].map(f => fs.readFileSync(require("path").join(__dirname, "../../..", f), "utf8")).join("\n");
(async () => {
  for (const [bad, why] of [["Mission missed", "no missed wording (Attendance and Nudges 4.3)"], ["doctor or physio", "no health words in issue hints"], ["Live longer", "no lifespan claim on the Health goal"],
    ["more fat to lose", "no body comment in the goal line"], ["at your body size", "no body comment at maintenance"], ["not your full weight", "no body comment in the protein line"],
    ["recovery is behind", "no negative pattern line"], ["Health trends", "card named in training words"]]) check(why, !src.includes(bad), bad);
  let h = await open({ now: "2026-12-21T09:00:00", hash: "#today", token: true });
  check("issue hint for other issues has no health words", await h.ev(`(() => { settings.issues = ["shoulder"]; settings.issueType = { shoulder: ["other"] }; const t = issueHint("Overhead press"); return /Loads your/.test(t) && !/doctor|physio|medical/i.test(t); })()`));
  check("finished week mission: done or nothing, never missed", await h.ev(`(() => { const t = rvMissionNow("Log every set", 1); return !/missed/i.test(t); })()`));
  check("session chip shows Not done, sheet value stays Missed", await h.ev(`/data-v="Missed"[^>]*>Not done</.test(field(dailyIndexFor(today0()), ["G", "Session done", "", "session"]))`));
  check("weigh-in mission hidden in calm mode", await h.ev(`(() => { settings.calm = true; return !rvShow("Weigh in every morning") && rvShow("Log every set"); })()`));
  check("weigh-in mission shown with calm mode off", await h.ev(`(() => { settings.calm = false; return rvShow("Weigh in every morning"); })()`));
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
