/* 28 Dec: a plan saved on one phone, while another phone has just logged a set in the same block. The first phone did not know the set, so
   the new lifts were written over the old ones and the set was on another lift. */
const { open, check, until, rested } = require("../lib.js");
const O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true, mut: D => D.log.forEach(v => { for (let c = 7; c < v.length; c++) if (c < 20 || c >= 29) v[c] = ""; }) };
const drain = h => until(h, "!saving.size && !queue.length", 15000);
const PLAN = { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: [0, 1, 2].map(s => ({ name: "Day " + (s + 1), ex: ["Zercher squat", "Kroc row", "Larsen press"].map(x => ({ name: x + (s ? " " + "BC"[s - 1] : ""), sets: 3, reps: "8-12", rir: "1-2" })) })) })) };
const save = async h => { const w = await h.plan(`writePlan(${JSON.stringify(PLAN)}, {}).then(() => "written", e => e.code + ": " + e.msg)`); await drain(h); return w; };
const sets = h => (h.sheet.read("Log!A5:AV700") || []).filter(v => v[8]).map(v => [v[2], v[7], v[8]].join());
(async () => {
  const a = await open(O); await rested(a); const b = await open({ ...O, sheet: a.sheet }); await rested(b);
  const nm = await b.ev("dayRows(week, day)[0].name"), days = await a.ev("settings.planDays || 0");
  await b.ev('(x => { x.load = "60"; Object.assign(x.s[0], { reps: "11", rir: "2", load: "60" }); void writeLog(x, "sets"); return 1; })(dayRows(week, day)[0])'); await drain(b);
  const w = await save(a); check("the set of the other phone stays on its lift", sets(a).join("|") === `${nm},60,11`, [w, sets(a)]);
  check("the app says why the plan was not saved", /^plan: Another device/.test(w), w); check("the settings of the running plan stay", (await a.ev("settings.planDays || 0")) === days);
  check("the phone knows the set now", await a.ev("rows.some(x => x.s[0].reps === '11')")); check("the next try offers a new block", /starts a new block/.test(await save(a)));
  a.sheet.write("Log!H5:R398", Array.from({ length: 394 }, () => Array(11).fill("")), "RAW"); await a.ev("loadAll().then(() => 1)"); const ok = await save(a);
  check("with no set in the block, the plan is saved", ok === "written" && /Zercher squat/.test(JSON.stringify(a.sheet.read("Log!C5:C20"))), ok);
  const e = [a, b].flatMap(h => h.errs); check("no error in the page", !e.length, e.slice(0, 3)); for (const h of [a, b]) await h.browser.close();
})();
