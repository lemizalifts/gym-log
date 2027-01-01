/* 31 Dec: each set write also asks for the cell of the plan mark (Program!A3). When Google refuses that cell (the tab was deleted, renamed or
   protected), or is slow, the sets must still go to the sheet, as before the mark. */
const { open, check, until, rested, logSet } = require("../lib.js");
const O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true, mut: D => D.log.forEach(v => { for (let c = 7; c < v.length; c++) if (c < 20 || c >= 29) v[c] = ""; }) }, errs = [];
const refuse = (status, only) => h => h.page.route(/sheets\.googleapis/, (rt, q) => { const t = decodeURIComponent(q.url()) + (q.postData() || ""); return (only === "write" ? q.method() !== "GET" : true) && t.includes("Program!A3") ? rt.fulfill({ status, contentType: "application/json", body: JSON.stringify({ error: { message: "You are trying to edit a protected cell or object. Please contact the spreadsheet owner to remove protection if you need to edit." } }) }) : rt.fallback(); });
const gone = h => { h.sheet.tabs.delete("Program"); }, named = h => { const g = h.sheet.tabs.get("Program"); h.sheet.tabs.delete("Program"); g.title = "My plan"; h.sheet.tabs.set(g.title, g); };
// about a second after a set the app also saves its settings, so the queue must be empty twice
const idle = async h => { for (const ms of [1300, 0]) { await until(h, "!queue.length && !saving.size && !flushing", 15000).catch(() => {}); await h.page.waitForTimeout(ms); } };
async function run(name, { bad, off, move, swap, mark = true }) {
  const h = await open(swap ? { ...O, mut: D => { O.mut(D); D.log.forEach(v => { if (v[2] === "Pendulum squat") v[26] = "Belt squat"; }); } } : O); await rested(h);
  if (mark) { h.sheet.write("Program!A3", [["Plan saved 1"]], "RAW"); await h.ev("refresh(false).then(() => 1)"); await h.page.waitForTimeout(500); }
  const x = await h.ev("(x => ({ r: x.r, i: rows.indexOf(x), k: [x.week, x.day, x.name] }))(dayRows(week, day)[0])"); let r = x.r;
  if (off) { h.state.mode = "offline"; await logSet(h, x.i, 0, 11, 2, 60); await h.page.waitForTimeout(500); } await bad(h);
  if (move) { h.sheet.shift(h.sheet.tabs.get("Log"), "ROWS", x.r - 1, 1); r++; }
  if (swap) h.sheet.write(`Log!AA${r}`, [["Pendulum squat"]], "RAW");   // the swap was undone on the PC: with no plan to compare, the set goes to its row, as before
  if (off) { h.state.mode = "ok"; await h.ev("flush().then(() => 1)"); } else await logSet(h, x.i, 0, 11, 2, 60);
  await idle(h); const v = h.sheet.read(`Log!A${r}:I${r}`)[0] || [];
  check(`${name}: the set is on its lift`, v[8] === "11" && v.slice(0, 3).join() === x.k.join(), v); check(`${name}: nothing waits, nothing is parked`, await h.ev("!queue.length && !parked().length"), await h.page.evaluate(() => document.getElementById("banner").textContent)); errs.push(...h.errs); await h.browser.close();
}
const two = l => Promise.all(l.map(j => run(...j))), slow = h => h.page.route(/sheets\.googleapis/, async rt => { await new Promise(z => setTimeout(z, 1200)); return rt.fallback(); });
(async () => {
  await two([["the Program tab was deleted", { bad: gone }], ["the Program tab was renamed, the set waited and its row moved", { bad: named, off: 1, move: 1 }]]);
  await two([["the cell is protected, writes get 400", { bad: refuse(400, "write") }], ["each request for the cell gets 403, the set waited and its row moved", { bad: refuse(403), off: 1, move: 1 }]]);
  await two([["the Program tab was deleted, a set of a swapped lift waited", { bad: gone, off: 1, swap: 1 }], ["a slow signal, the set waited and its row moved", { bad: slow, off: 1, move: 1 }]]);
  await run("the Program tab was deleted, no plan was ever marked", { bad: gone, off: 1, mark: false });
  // a plan edit and a new plan on a sheet that protects the cell
  const edit = async () => { const h = await open(O); await rested(h); await refuse(400, "write")(h); const x = await h.ev("(x => ({ r: x.r, i: rows.indexOf(x) }))(dayRows(week, 'D2')[0])"), y = await h.ev("(x => ({ r: x.r, i: rows.indexOf(x) }))(dayRows(week, day)[0])");
    await logSet(h, y.i, 0, 11, 2, 60); await h.plan(`(pedBuild(), (e => { e.was = e.name; e.name = "Zorb lift"; })(G_.ped.sessions[1].ex[0]), savePlanEditor().then(() => 1))`); await idle(h);
    check("the plan editor on a protected sheet: the new lift is in the sheet", h.sheet.read(`Log!C${x.r}`)[0]?.[0] === "Zorb lift", h.sheet.read(`Log!C${x.r}`)); check("the plan editor on a protected sheet: nothing waits", await h.ev("!queue.length && !parked().length"), await h.page.evaluate(() => document.getElementById("banner").textContent)); errs.push(...h.errs); await h.browser.close(); };
  const fresh = async () => { const h = await open(O); await rested(h); await refuse(403, "write")(h); const P = { weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: [{ name: "Day 1", ex: [{ name: "Zercher squat", sets: 3, reps: "8-12", rir: "1-2" }] }] })) };
    const w = await h.plan(`writePlan(${JSON.stringify(P)}, {}).then(() => "written", e => e.code + ": " + e.msg)`); check("a new plan on a protected sheet is written", w === "written" && h.sheet.read("Log!C5")[0]?.[0] === "Zercher squat", w); errs.push(...h.errs); await h.browser.close(); };
  await Promise.all([edit(), fresh()]);
  check("no page errors", !errs.length, errs.slice(0, 3)); })().catch(e => { console.log("CRASH", e); process.exit(1); });
