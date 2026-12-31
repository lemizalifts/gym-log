/* 31 Dec: one phone saves a new plan, another phone still shows the old plan and logs a set, or has a set waiting. The set went to a lift of
   the new plan with no message: the app took the unknown name in the row as a name that was corrected on the PC. A corrected name still works. */
const { open, check, until, rested, logSet } = require("../lib.js");
const O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true, mut: D => D.log.forEach(v => { for (let c = 7; c < v.length; c++) if (c < 20 || c >= 29) v[c] = ""; }) };
// same: the new plan has the training days and row places of the old one, so only the lift differs
const plan = (n, ex) => ({ weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: Array.from({ length: n }, (_, s) => ({ name: "Day " + (s + 1), ex: ex.map(x => ({ name: x + (s ? " " + "BCDEF"[s - 1] : ""), sets: 3, reps: "8-12", rir: "1-2" })) })) })) });
const NEW = plan(3, ["Zercher squat", "Kroc row", "Larsen press"]), W = "Log!A5:AV700";
const sets = h => (h.sheet.read(W) || []).flatMap((v, i) => [8, 10, 12, 14, 16].some(c => v[c]) ? [[v[0], v[1], v[2], v[8], v[10]].join("|")] : []);
const banner = h => h.page.evaluate(() => document.getElementById("banner").textContent), errs = [];
/* wait: B logs with no signal, before the change of A. act: what A (or a person on the PC) does. then: what B does after it */
async function run(name, wait, act, then, swap) {
  const a = await open(swap ? { ...O, mut: D => { O.mut(D); D.log.forEach(v => { if (v[2] === "Pendulum squat") v[26] = "Leg press (feet low)"; }); } } : O); await rested(a); const b = await open({ ...O, sheet: a.sheet }); await rested(b);
  const x = await b.ev("(x => ({ r: x.r, i: rows.indexOf(x), name: x.name, plain: x.plain }))(dayRows(week, day)[0])"), say = (l, ok, g) => check(`${name}: ${l}`, ok, g);
  const log = async (i, k, reps) => { await logSet(b, i, k, reps, 2, 60); }, idle = () => until(b, "!saving.size && !flushing", 15000);
  if (wait) { b.state.mode = "offline"; if (swap) await b.ev(`enqueue([{ range: "Log!T${x.r}", values: [["note"]] }]), 1`); await log(x.i, 0, 11); await until(b, "queue.length > 0 && !saving.size && !flushing", 12000); }
  if (wait === "more") { await log(x.i, 1, 10); await b.ev(`(x => { x.notes = "slow"; writeLog(x, "flags"); return 1; })(rows[${x.i}])`); await b.page.waitForTimeout(500); }
  if (wait === "late") await b.ev(`(window.oldX = rows[${x.i}], Object.assign(oldX.s[0], { reps: "11", rir: "2", load: "60" }), queue.length = 0, 1)`);
  if (wait === "badge") await b.ev(`(setMods(rows[${x.i}], ["SH"]), 1)`);
  if (wait === "name") await b.plan(`renameLift(${JSON.stringify(x.plain)}, "Renamed lift", libList().find(e => e.name === ${JSON.stringify(x.plain)}).cred).then(() => 1, () => 1)`);
  await act(a, x); await until(a, "!saving.size && !queue.length && !flushing", 15000);
  if (wait) { b.state.mode = "ok"; if (wait === "late") await b.ev("refresh(false).then(() => { writeLog(oldX, 'sets'); return 1; })"); else if (wait === "fail") { await b.ev("upHold = true, refresh(false).then(() => 1)"); await log(x.i, 1, 9); await b.ev("upHold = false, flush().then(() => 1)"); } else await b.ev("flush().then(() => 1)"); } else await log(x.i, 0, 11);
  await idle(); await b.page.waitForTimeout(600); await idle(); await then({ a, b, x, say, log, idle }); errs.push(...a.errs, ...b.errs); await a.browser.close(); await b.browser.close();
}
const save = p => async a => { const w = await a.plan(`writePlan(${JSON.stringify(p)}, {}).then(() => "written", e => e.code + ": " + e.msg)`); if (w !== "written") throw new Error(w); };
const kept = async ({ b, say }) => { say("no lift of the new plan has the set", !sets(b).length, sets(b)); await until(b, "!!document.getElementById('banner').textContent", 8000); const p = await b.ev("parked().map(p => p.data.flatMap(w => w.values[0]).join())"), t = await banner(b);
  say("the set is kept under Parked changes, once", p.length === 1 && /\b11\b/.test(p[0]), p); say("nothing waits", await b.ev("!queue.length")); say("the app says why", /plan changed on another device.*1 change .*Parked changes/.test(t), t.slice(0, 200));
  say("the phone shows the sheet's plan, with no set", await b.ev("!rows.some(x => loggedSets(x))"), await b.ev("rows.filter(x => loggedSets(x)).map(x => x.name)")); say("the day has no mark", !(b.sheet.read("Daily!G6:G177") || []).some(v => v[0] === "D1"), 0);
  // later sets go on, to the new plan
  const i = await b.ev("rows.findIndex(x => x.week === week && x.name)"), n = await b.ev(`rows[${i}].name`), r = await b.ev(`rows[${i}].r`); await b.ev(`(x => { Object.assign(x.s[0], { reps: "9", rir: "1", load: "50" }); writeLog(x, "sets"); return 1; })(rows[${i}])`); await until(b, "!saving.size && !queue.length && !flushing", 15000);
  const v = b.sheet.read(`Log!A${r}:K${r}`)[0] || []; say("the next set goes to its own lift in the new plan", v[2] === n && v[8] === "9" && !v[10], v); };
const saved = async ({ b, x, say }) => { const v = b.sheet.read(`Log!A${x.r}:I${x.r}`)[0] || []; say("the set is in its row", v[8] === "11", v); say("nothing waits", await b.ev("!queue.length"), (await banner(b)).slice(0, 200)); };
const fix = all => async (a, x) => { a.sheet.read("Log!A5:C700").forEach((v, i) => { if (all ? v[2] === x.name : i + 5 === x.r) a.sheet.write(`Log!C${i + 5}`, [["Squat on the pendulum"]], "RAW"); }); };
const two = l => Promise.all(l.map(j => run(...j)));
(async () => {
  await two([["a waiting set, new plan", true, save(NEW), kept], ["a set logged after the new plan", false, save(NEW), kept]]);
  await two([["the new plan has other lifts on the same rows", true, async (a, x) => { const L = a.sheet.read("Log!A5:C398"), P = L.map(v => [v[2] ? v[2].replace(/^/, "New ") : ""]); a.sheet.write("Log!C5:C398", P, "RAW"); a.sheet.write("Log!AA5:AA398", P, "RAW"); a.sheet.write("Program!A3", [["Plan saved by hand"]], "RAW"); }, kept],
    ["the new plan has the same lift on another day", true, async (a, x) => { await save(NEW)(a); a.sheet.write(`Log!A${x.r}:C${x.r}`, [["8", "D3", "Lift by another name"]], "RAW"); a.sheet.write(`Log!AA${x.r}`, [[x.plain]], "RAW"); }, kept]]);
  await two([["the new plan is shorter, so the row is empty", true, save(plan(1, ["Zercher squat"])), kept], ["a name corrected on the PC", true, fix(false), saved], ["a name corrected on the PC in each week", false, fix(true), saved]]);
  await two([["a new badge on a lift that was swapped, and a waiting note", true, async (a, x) => { a.sheet.write(`Log!C${x.r}`, [[x.name + " (SS-A)"]], "RAW"); }, saved, "swap"], ["a lift renamed in the app on the other phone", true, async (a, x) => { await a.plan(`renameLift(${JSON.stringify(x.plain)}, "Squat on the pendulum", libList().find(e => e.name === ${JSON.stringify(x.plain)}).cred).then(() => 1)`); }, saved]]);
  // the phone reads the new plan while the save of a set still waits for its first read: the save holds the row of the old plan
  const late = async (a, x) => { await save(NEW)(a); };
  await two([["a set ticked while the new plan is read", "late", late, kept], ["a lift renamed in the app, then a new plan", true, async (a, x) => { await a.plan(`renameLift(${JSON.stringify(x.plain)}, "Squat on the pendulum", libList().find(e => e.name === ${JSON.stringify(x.plain)}).cred).then(() => 1)`); await save(NEW)(a); }, kept]]);
  await two([["the day of the lift changed on the PC", true, async (a, x) => a.sheet.write(`Log!B${x.r}`, [["D3"]], "RAW"), saved], ["a name corrected on the PC in both name columns", true, async (a, x) => { a.sheet.write(`Log!C${x.r}`, [["Squat on the pendulum"]], "RAW"); a.sheet.write(`Log!AA${x.r}`, [["Squat on the pendulum"]], "RAW"); }, saved]]);
  await two([["two waiting sets and a note, new plan", "more", save(NEW), kept], ["the new plan has the same name in other capitals on that row", true, async (a, x) => save(plan(3, [x.name.toUpperCase(), "Kroc row", "Larsen press"].reverse()))(a), kept]]);
  // a badge or a new name that waits with the set must not go onto the new plan either
  const clean = async t => { const v = t.b.sheet.read("Log!A5:C398").filter(v => v[2]), p = t.b.sheet.read("Program!D5:D45").flat().filter(Boolean); t.say("no lift of the new plan has another name", ![...v.map(x => x[2]), ...p].some(n => !/^(Zercher squat|Kroc row|Larsen press)( [BC])?$/.test(n)), p); t.say("no lift of it has the set", !sets(t.b).length, sets(t.b)); t.say("nothing waits, and the changes are kept", await t.b.ev("!queue.length && parked().length > 0"), await banner(t.b)); };
  await two([["a badge waits with the set", "badge", save(NEW), clean], ["a new name in the app waits with the set", "name", save(NEW), clean]]);
  // the plan editor also writes each row again
  await two([["the plan changed in the plan editor", true, async a => { await a.plan(`(pedBuild(), G_.ped.sessions.forEach((S, i) => { S.ex = [{ src: -1, name: "Zorb lift " + (i + 1) }]; }), savePlanEditor().then(() => 1))`); }, kept],
    ["a lift renamed in the app, the send fails, the sheet is read and a second set is logged", "fail", async (a, x) => { await a.plan(`renameLift(${JSON.stringify(x.plain)}, "Squat on the pendulum", libList().find(e => e.name === ${JSON.stringify(x.plain)}).cred).then(() => 1)`); }, async t => { const v = t.b.sheet.read(`Log!A${t.x.r}:K${t.x.r}`)[0] || [], q = await t.b.ev("JSON.stringify([queue, parked()])"); t.say("set 1 is not lost", v[8] === "11" || /"11"/.test(q), [v, q.length]); }]]);
  check("no page errors", !errs.length, errs.slice(0, 3)); })().catch(e => { console.log("CRASH", e); process.exit(1); });
