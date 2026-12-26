/* Friend profiles for the test harness. The harness default (lib.js) is the owner's phone: sheetMode "linked".
   Friends sign in, pick or make their own sheet, and get sheetMode "own". Their data also differs: no wearable,
   an empty log, their own exercise names from an imported plan, no block started.
   Each profile = { name, opt } where opt goes to open() from lib.js (settings, mut, now, token, hash).
   Use: const { PROFILES } = require("../friends.js"); for (const p of PROFILES) { const h = await open(Object.assign({ hash }, p.opt)); ... } */
const NOW_START = "2026-12-14T09:00:00", NOW_WK4 = "2027-01-06T09:00:00";   // the seed block starts on Mon 14 Dec 2026
// A friend has gone through onboarding: the profile starts before it (gl.onboarded false) and onboard(h) answers it,
// so the settings a friend really gets (wearable None, hidden fields, auto nutrition, age answer) come from the app itself.
const FRIEND = { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true, ageOk: null }, FRESH = { "gl.onboarded": false };
// A logged set: load in H, reps/RIR pairs in I:R, set loads in AD:AH.
const fill = (v, load, sets) => { while (v.length < 47) v.push(""); v[7] = load; sets.forEach(([r, q], k) => { v[8 + 2 * k] = r; v[9 + 2 * k] = q; v[29 + k] = load; }); };
const logWeeks = n => D => D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= n) fill(r, String(30 + w * 2.5), [["10", "2"], ["9", "1"], ["8", "1"]]); });
// Owner-style daily data: weight, steps, calories, HRV, sleep (the columns body-charts.js uses).
const wearable = D => D.daily.forEach((r, i) => { if (i < 24) { while (r.length < 60) r.push(""); r[8] = (84.2 - i * 0.08).toFixed(1); r[9] = (84.2 - i * 0.08).toFixed(2); r[10] = String(2000 + (i * 137) % 500); r[11] = String(140 + (i * 53) % 50); r[20] = String(56 + (i * 31) % 20); r[28] = String(6 + ((i * 7) % 25) / 10); } });
// No wearable: only a weigh-in some days, typed by hand.
const handWeight = D => D.daily.forEach((r, i) => { if (i < 24 && i % 3 === 0) { while (r.length < 10) r.push(""); r[8] = (71.5 + (i % 4) * 0.1).toFixed(1); } });
// A friend's own plan, as typed in their Excel file: their names, not the app's.
const OWN_PLAN = { weeks: [1, 2, 3, 4, 5, 6].map(w => ({ deload: w === 6, sessions: [
  { name: "Push", ex: [["Bench press", 3, "6-8"], ["DB shoulder press", 3, "8-10"], ["Tricep pushdown (rope)", 3, "10-12"], ["Lateral raises", 3, "12-15"]] },
  { name: "Pull", ex: [["Barbell row", 3, "6-8"], ["Pull ups", 3, "AMRAP"], ["Cable curl", 3, "10-12"], ["Face pulls", 2, "15"]] },
  { name: "Legs", ex: [["Back squat", 3, "5"], ["Romanian deadlift", 3, "8"], ["Leg extension", 2, "12"], ["Calf raise", 3, "12-15"]] }
].map(s => ({ name: s.name, ex: s.ex.map(([name, sets, reps]) => ({ name, sets: w === 6 ? Math.ceil(sets / 2) : sets, reps, rir: 2 })) })) })) };
const noStart = D => D.targets.forEach(r => { if (r && /^Week 1 start/.test(r[0])) r[1] = ""; });
const all = (...f) => D => f.forEach(g => g(D));
exports.PROFILES = [
  { name: "owner", note: "Kyle's phone: linked sheet, 3 weeks logged, wearable data", opt: { now: NOW_WK4, token: true, mut: all(logWeeks(3), wearable) } },
  { name: "new-friend", note: "friend on day 1: own sheet made by the app, empty log, no daily data", opt: { now: NOW_START, token: true, settings: FRIEND, ls: FRESH } },
  { name: "friend-3wk", note: "friend 3 weeks in, no wearable (hand-typed weight only)", opt: { now: NOW_WK4, token: true, settings: FRIEND, ls: FRESH, mut: all(logWeeks(3), handWeight) } },
  { name: "friend-excel", note: "friend whose sheet came from Excel: their own 3-day plan put in by the app's plan import, 2 weeks logged", opt: { now: NOW_WK4, token: true, settings: Object.assign({}, FRIEND, { sheetFrom: "excel-file" }), ls: FRESH }, plan: true },
  { name: "friend-no-block", note: "friend with no block start date and an empty log", opt: { now: NOW_START, token: true, settings: FRIEND, ls: FRESH, mut: noStart } },
  { name: "friend-signed-out", note: "friend whose Google sign-in ran out (reads from the phone only)", opt: { now: NOW_WK4, settings: FRIEND, ls: FRESH, mut: logWeeks(3) } }
];
exports.ROUTES = ["today", "train", "progress", "progress/strength", "progress/pl", "progress/body", "progress/review", "plan", "plan/program", "plan/machines", "plan/cardio", "plan/build", "me"];
/* Put OWN_PLAN in with the app's own writePlan() (the "Import" route a friend's own tab or Excel file takes). The Sheets
   write is applied to the phone cache here, because the harness has no sheet to read it back from. Then log n weeks. */
const rest = (h, ms) => h.net ? require("./lib.js").pass(h, ms) : h.page.waitForTimeout(ms);
exports.importPlan = async (h, n = 2) => { for (let i = 0; i < 40 && await h.ev("queue.length || !!flushing"); i++) await rest(h, 200);   // setup's last write must be in: writePlan refuses to start before that
  return h.ev(`(async () => { const real = api;
  const put = (tab, r0, c0, vals) => { const k = { Program: "prog", Log: "log", Daily: "daily", Library: "lib" }[tab], off = { prog: 5, log: 5, daily: 6, lib: 5 }[k];
    vals.forEach((v, i) => { const row = D[k][r0 - off + i] || (D[k][r0 - off + i] = []); v.forEach((x, j) => { while (row.length <= c0 + j) row.push(""); row[c0 + j] = x === "" || x == null ? "" : String(x); }); }); };
  const col = s => [...s].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  const realApi = api; api = async (m, p, b) => { if (m === "GET") return realApi(m, p, b);
    for (const d of (b && b.data) || []) { const g = /^(\\w+)!([A-Z]+)(\\d+)/.exec(d.range); if (g) put(g[1], +g[3], col(g[2]), d.values); } return {}; };
  try { await writePlan(${JSON.stringify(OWN_PLAN)}); } catch (e) { if (e.code !== "offline") throw e; } finally { api = real; }
  D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= ${n} && r[2]) { while (r.length < 47) r.push(""); r[7] = String(40 + w * 2.5); [["8", "2"], ["8", "1"], ["7", "1"]].forEach(([q, s], k) => { r[8 + 2 * k] = q; r[9 + 2 * k] = s; r[29 + k] = r[7]; }); } });
  ls.set("gl.cache", D); digest(); render(); return D.log.filter(r => r[2]).length; })()`); };
exports.OWN_PLAN = OWN_PLAN; exports.fill = fill; exports.logWeeks = logWeeks;
/* Answer onboarding as a friend would: name Sam, 24, new to lifting, 3 days, own plan. Returns the steps seen. */
exports.onboard = async (h, ans = {}) => { const seen = [];
  for (let i = 0; i < 40; i++) { const k = await h.ev("typeof ob !== 'undefined' && ob ? OB[ob.step] : null"); if (!k) break; seen.push(k);
    const on = await h.ev(`ob ? (Object.assign(ob, Object.assign({ kit: ob.kit || "full", hurt: ob.hurt || "no", name: ob.name || "Sam", gender: ob.gender || "male", age: 24, goals: ob.goals.length ? ob.goals : ["muscle"], exp: ob.exp || "new", wdays: ob.wdays.length ? ob.wdays : [1, 3, 5], mins: ob.mins || 60, act: ob.act || "light", hu: "cm", wu: "kg", start: ob.start || "2026-12-14", split: ob.split || "own", wear: ob.wear || "None" }, ${JSON.stringify(ans)})), obFoot(), document.getElementById("obGo").click(), 1) : 0`); if (!on) break;   // setup ended during the wait
    // the answers, the footer and the tap are one page call: as three calls, a slow "Building your plan" could end setup
    // between them, and obFoot() then read ob.step of null (Deploy run 51180802771, 22 Dec). The app's own taps check ob first.
    await rest(h, 500); }
  await rest(h, 600); return seen; };
