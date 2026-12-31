/* 28 Dec: a set, a weight or a note that waited on one phone while another phone started a new block. It went to the lift or the day that
   has that row in the new block. It must stay on the phone (Me, App, Parked changes), and nothing of the new block may change.
   A Week 1 start that was only moved is the same block: there the waiting set still goes to its own lift. */
const { open, check, until, rested } = require("../lib.js");
const O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true };
const drain = h => until(h, "!saving.size && !queue.length", 20000);
const PLAN = names => ({ weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: [0, 1, 2].map(s => ({ name: "Day " + (s + 1), ex: names.map(x => ({ name: x + (s ? " " + "BC"[s - 1] : ""), sets: 3, reps: "8-12", rir: "1-2" })) })) })) });
const NEW = ["Zercher squat", "Kroc row", "Larsen press", "Meadows row", "Spanish squat"];
const setOn = (r, reps, load) => `(x => { x.load = "${load}"; x.s[0] = { reps: "${reps}", rir: "2", load: "${load}", split: "", part: "", side: "", v: "" }; void writeLog(x, "sets"); return 1; })(rows.find(x => x.r === ${r}))`;
const newBlock = async (a, names) => { await a.ev("location.hash = '#plan/build', 1"); await a.page.waitForTimeout(800);
  await a.plan(`(async p => { await nbReady(planClean(p), (await nbMeta()).last); nb.date = nb.d9 || "2026-12-21"; await nbGo(); return 1; })(${JSON.stringify(PLAN(names))})`); await until(a, "nb.st === 'done' || (nb.st === '' && nb.msg)", 60000); await drain(a); return a.ev("nb.st"); };
const sets = h => (h.sheet.read("Log!A5:AV700") || []).filter(v => v[8]).map(v => [v[0], v[1], v[26] || v[2], v[29], v[8]].join());
const days = h => (h.sheet.read("Daily!A6:BP177") || []).map((v, i) => v[8] ? i + ":" + v[8] : "").filter(Boolean).join(" ");
const parks = h => h.ev("parked().map(p => p.data.map(d => d.range).join(' ')).join(' | ')");
// the real sheet works out Daily!A6 as Week 1 start minus 4 days; the stand-in does not
const two = async () => { const a = await open(O); await rested(a); a.sheet.write("Daily!A6", [["10 Dec 26"]], "USER_ENTERED"); const b = await open({ ...O, sheet: a.sheet }); await rested(b); return [a, b]; };
const job = async (name, f) => { let hs = []; try { hs = await two(); await f(...hs); } catch (e) { check(name + ": the steps ran", false, String(e).slice(0, 400)); } const e = hs.flatMap(h => h.errs).slice(0, 3); check(name + ": no error in the page", !e.length, e); for (const h of hs) await h.browser.close(); };
const waitOn = async b => { b.state.mode = "offline"; const [r, nm] = await b.ev("[dayRows(week, day)[0].r, dayRows(week, day)[0].name]"); await b.ev(setOn(r, 11, 60)); await b.ev("(setTodayWeight(84), 1)"); await b.page.waitForTimeout(1500); return [r, nm]; };
const online = async b => { b.state.mode = "ok"; await b.ev("void flush(), 1"); await drain(b); await b.page.waitForTimeout(2500); };

(async () => {
  await Promise.all([
    job("other lifts", async (a, b) => {
      const [r] = await waitOn(b), old = days(a); check("start: the new block is in the sheet, with no set", await newBlock(a, NEW) === "done" && !sets(a).length, sets(a)); const d0 = days(a);
      await online(b); check("the set goes to no lift of the new block", !sets(a).length, sets(a)); check("the weight goes to no day of the new block", days(a) === d0, [old, d0, days(a)]);
      const p = await parks(b); check("both are kept on the phone", p.includes(`Log!H${r}`) && /Daily!I\d/.test(p), p);
      check("the phone shows the new block", await b.ev('rows.some(x => x.plain === "Zercher squat")')); const t = await b.page.textContent("#banner"); check("a message says where the changes are", /last block/.test(t) && /Parked changes/.test(t), t);
      const n = await b.ev(`dayRows(1, "D1")[0].r`); await b.ev(setOn(n, 9, 50)); await drain(b); check("a new set in the new block is saved", sets(a).length === 1 && /Zercher squat,50,9/.test(sets(a)[0]), sets(a)); }),
    job("the same lift", async (a, b) => { const [, nm] = await waitOn(b); await newBlock(a, [nm, ...NEW]); await online(b); check("the old set is not a set of the new block", !sets(a).length, sets(a)); }),
  ]);
  await Promise.all([
    job("an open phone with an old copy", async (a, b) => { const r = await b.ev("dayRows(week, day)[0].r"); await newBlock(a, NEW); await b.page.waitForTimeout(31000); await b.ev(setOn(r, 11, 60)); await drain(b); await b.page.waitForTimeout(2500); check("a set tapped on the old plan goes to no lift of the new block", !sets(a).length, sets(a)); }),
    job("Week 1 start moved", async (a, b) => { const [r, nm] = await waitOn(b), t = await a.ev('tgtRow("Week 1 start")'); a.sheet.write(`Targets!B${t}`, [["2026-12-28"]], "USER_ENTERED"); await online(b); const v = (a.sheet.read(`Log!A${r}:AV${r}`) || [])[0] || []; check("the same block: the set goes to its own lift", v[2] === nm && v[8] === "11" && !await parks(b), [v[2], v[8], await parks(b)]); }),
  ]);
  // from the attack review
  const failWrite = a => { let n = 1; return a.page.route("**/values:batchUpdate*", rt => n && (rt.request().postData() || "").includes("Program!A5:AM45") ? (n = 0, rt.fulfill({ status: 403, contentType: "application/json", body: '{"error":{"code":403,"message":"x"}}' })) : rt.fallback()); };
  const move = async (a, d, a6) => { const t = await a.ev('tgtRow("Week 1 start")'); a.sheet.write(`Targets!B${t}`, [[d]], "USER_ENTERED"); a.sheet.write("Daily!A6", [[a6]], "USER_ENTERED"); };
  const kept = async (a, b, n) => { const p = await parks(b); check(n, !sets(a).length && !days(a) && /Log!H/.test(p) && /Daily!I/.test(p), [sets(a), days(a), p]); };
  await Promise.all([
    job("a new block that stopped halfway, then a moved Week 1 start", async (a, b) => { for (const [k, r] of (await a.ev("dayRows(week, day).slice(1, 4).map(x => x.r)")).entries()) await a.ev(setOn(r, 9 + k, 40 + k)); await drain(a); await failWrite(a); await newBlock(a, NEW); check("start: the copies are there, the block still runs", a.sheet.tabs.has("Block 1 Log") && sets(a).length === 3, sets(a));
      const [, nm] = await waitOn(b); await move(a, "2026-12-28", "24 Dec 26"); await online(b); check("the waiting set and weight go to their own block", sets(a).some(v => v.includes(nm)) && /:84/.test(days(a)) && !await parks(b), [sets(a), days(a), await parks(b)]); }),
    job("a moved Week 1 start, then a new block", async (a, b) => { const [, nm] = await waitOn(b); await move(a, "2026-12-07", "3 Dec 26"); await a.ev("loadAll().then(() => 1)"); await newBlock(a, [nm, ...NEW]); await online(b); await kept(a, b, "what waited from before the move stays out of the new block"); }),
  ]);
  await Promise.all([
    job("a date in another language", async (a, b) => { a.sheet.write("Daily!A6", [["2026-12-10"]], "USER_ENTERED"); const say = (h) => h.page.route("**/values:batchGet*", async rt => { const u = rt.request().url(); if (/UNFORMATTED/.test(u) || !/Daily'!A6/.test(decodeURIComponent(u))) return rt.fallback(); return rt.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ valueRanges: [{ values: [["10. Dez. 26"]] }] }) }); });
      const [, nm] = await waitOn(b); await newBlock(a, [nm, ...NEW]); await say(b); await online(b); await kept(a, b, "the old set and weight stay out of the new block"); }),
    job("a save just before the switch", async (a, b) => { const [r, nm] = await b.ev("[dayRows(week, day)[0].r, dayRows(week, day)[0].name]"); let d = 0; await a.page.route("**:batchUpdate*", async rt => { if (!d && (rt.request().postData() || "").includes("Program!A5:AM45")) { d = 1; await b.ev("(setTodayWeight(83), 1)"); await drain(b); } return rt.fallback(); });
      await newBlock(a, [nm, ...NEW]); await b.page.waitForTimeout(600); await b.ev(setOn(r, 11, 60)); await b.ev("(setTodayWeight(84), 1)"); await drain(b); await b.page.waitForTimeout(2500); await kept(a, b, "a set some seconds later on the old plan stays out of the new block"); }),
    job("a slow read while the app loads the new block", async (a, b) => { const [r, nm] = await b.ev("[dayRows(week, day)[0].r, dayRows(week, day)[0].name]"); await newBlock(a, [nm, ...NEW]); let n = 0; await b.page.route("**/values:batchGet*", async rt => { if (decodeURIComponent(rt.request().url()).includes("Log!H" + r + ":R" + r) && !n++) await new Promise(z => setTimeout(z, 3500)); return rt.fallback(); });
      await b.ev(setOn(r, 11, 60)); await b.ev("void refresh(false), 1"); await b.page.waitForTimeout(5000); await drain(b); await b.page.waitForTimeout(1500); check("start: the phone has the new block", n > 0 && await b.ev("isoOf(start)") === "2026-12-21", n); check("the set stays out of the new block and is kept", !sets(a).length && /Log!H/.test(await parks(b)), [sets(a), await parks(b)]); }),
  ]);
})();
