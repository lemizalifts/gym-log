/* 28 Dec, from the second review of "a tab for each block": a plan that is started again must not take the tabs of the block before it, an edited
   plan is copied too, a calorie target is not a change for the last block, and what is saved while the new block is written is not lost. */
const { open, check, until, rested } = require("../lib.js");
const O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true };
const drain = h => until(h, "!saving.size && !queue.length", 20000);
const PLAN = names => ({ weeks: Array.from({ length: 9 }, (_, i) => ({ w: i + 1, deload: false, sessions: [0, 1, 2].map(s => ({ name: "Day " + (s + 1), ex: names.map(x => ({ name: x + (s ? " " + "BC"[s - 1] : ""), sets: 3, reps: "8-12", rir: "1-2" })) })) })) });
const NEW = ["Zercher squat", "Kroc row", "Larsen press", "Meadows row"];
const setOn = (r, reps, load) => `(x => { x.load = "${load}"; x.s[0] = { reps: "${reps}", rir: "2", load: "${load}", split: "", part: "", side: "", v: "" }; void writeLog(x, "sets"); return 1; })(rows.find(x => x.r === ${r}))`;
const newBlock = async (a, date = "2026-12-21", names = NEW) => { await a.ev("location.hash = '#plan/build', 1"); await a.page.waitForTimeout(800);
  await a.plan(`(async p => { try { await nbReady(planClean(p), (await nbMeta()).last); } catch (e) { nb.st = ""; nb.msg = String(e.msg || e.code || e); return; } nb.date = "${date}"; await nbGo(); })(${JSON.stringify(PLAN(names))})`); await until(a, "nb.st === 'done' || (nb.st === '' && nb.msg)", 60000); return a.ev("nb.st + nb.msg"); };
const sets = (h, t = "Log") => (h.sheet.read(`${t}!A5:AV700`) || []).filter(v => v[8]).map(v => [v[29], v[8]].join("x")).join();
const weights = (h, t = "Daily") => (h.sheet.read(`${t}!I6:I177`) || []).map(v => v[0]).filter(Boolean).join();
const parks = h => h.ev("parked().map(p => p.data.map(d => d.range).join(' ')).join(' | ')");
const tabs = h => [...h.sheet.tabs.keys()].filter(t => /Block/.test(t)).map(t => t.replace(/old \d+/, "old"));
const isWrite = rt => (rt.request().postData() || "").includes("Program!A5:AM45");
const failWrite = h => { let n = 1; return h.page.route("**/values:batchUpdate*", rt => n && isWrite(rt) ? (n = 0, rt.fulfill({ status: 403, contentType: "application/json", body: '{"error":{"code":403,"message":"x"}}' })) : rt.fallback()); };
const first = a => a.ev("rows.filter(x => x.week === 1).slice(0, 4).map(x => x.r)");
const session = async (a, n, from = 60) => { await a.ev("location.hash = '#train', 1"); const r = await first(a); for (let i = 0; i < n; i++) await a.ev(setOn(r[i], 10 + i, from + i)); await drain(a); };
const job = async (name, f) => { const hs = []; try { const a = await open(O); hs.push(a); await rested(a); a.sheet.write("Daily!A6", [["10 Dec 26"]], "USER_ENTERED"); await f(a, hs); } catch (e) { check(name + ": the steps ran", false, String(e).slice(0, 400)); }
  const e = hs.flatMap(h => h.errs).slice(0, 3); check(name + ": no error in the page", !e.length, e); for (const h of hs) await h.browser.close(); };
const again = (name, before) => job(name, async a => {
  check(name + ": the first block starts", /^done/.test(await newBlock(a))); await session(a, 2);
  await a.page.clock.setSystemTime(new Date("2026-12-28T09:00:00")); check(name + ": the same plan starts again", /^done/.test(await newBlock(a, "2026-12-28"))); await session(a, 4);
  await before(a); const m = await newBlock(a, "2027-01-04", ["Spanish squat", "Pin press"]);
  check(name + ": each block keeps its own tabs", /^done/.test(m) && sets(a, "'Block 2 Log'") === "60x10,61x11" && sets(a, "'Block 3 Log'") === "60x10,61x11,62x12,63x13" && !tabs(a).some(t => /old/.test(t)), [m, tabs(a), sets(a, "'Block 2 Log'")]); });

(async () => {
  await Promise.all([
    again("a phone that does not know the last block", a => a.ev("delete settings.lastBlock, 1")),
    again("sets with no time", async a => { for (const t of ["Log", "'Block 2 Log'"]) a.sheet.write(`${t}!AV5:AV12`, Array(8).fill([""]), "RAW"); }),
    job("an edited plan", async a => { await session(a, 2); await failWrite(a); const one = await newBlock(a); check("start: the first press stopped after the copies", !/^done/.test(one) && a.sheet.tabs.has("Block 1 Program"), one);
      a.sheet.write("Program!M5", [["6-8"]], "RAW"); const was = a.sheet.read("Program!A5:M5")[0].join("|"), two = await newBlock(a), now = (a.sheet.read("'Block 1 Program'!A5:M5") || [[]])[0].join("|"); check("the plan as it was at the end is in the last block", /^done/.test(two) && now === was, [two, was, now]); check("the older copies are kept", tabs(a).filter(t => /old/.test(t)).length > 0 && !a.sheet.tabs.has("Block 2 Log"), tabs(a)); }),
  ]);
  await Promise.all([
    job("a calorie target", async (a, hs) => { const b = await open({ ...O, sheet: a.sheet }); hs.push(b); await rested(b); b.state.mode = "offline"; const r = await b.ev('tgtRow("Start bodyweight")'), w1 = await b.ev('tgtRow("Week 1 start")');
      await b.ev(`(void enqueue([{ range: "Targets!B${r}", values: [["81.5"]] }]), void enqueue([{ range: "Targets!B${w1}", values: [["2026-12-07"]] }]), 1)`); await newBlock(a); b.state.mode = "ok"; await b.ev("void flush(), 1"); await drain(b); await b.page.waitForTimeout(2000);
      check("a target that waited goes to the sheet", a.sheet.read(`Targets!B${r}:B${r}`)[0]?.[0] == "81.5", [a.sheet.read(`Targets!B${r}:B${r}`), await parks(b)]); check("a Week 1 start that waited is kept on the phone", await parks(b) === `Targets!B${w1}` && a.sheet.read(`Targets!B${w1}:B${w1}`)[0]?.[0] !== "2026-12-07", await parks(b)); }),
  ]);
  const at = (h, re, f) => { let d = 0; return h.page.route(/sheets\.googleapis/, async rt => { if (!d && re(rt)) { d = 1; await f(rt); } if (!rt._done) return rt.fallback(); }); };
  const lib = rt => /Library!A5:AL/.test(decodeURIComponent(rt.request().url()));
  await Promise.all([
    job("another phone, before the write", async (a, hs) => { await session(a, 2); const b = await open({ ...O, sheet: a.sheet }); hs.push(b); await rested(b); const r = (await first(b))[2];
      await at(a, lib, async () => { await b.ev(setOn(r, 15, 65)); await drain(b); }); const m = await newBlock(a); check("a set of the other phone is not emptied", (sets(a) + sets(a, "'Block 1 Log'")).includes("65x15"), [m, sets(a), sets(a, "'Block 1 Log'")]); }),
    job("this phone, before the write", async a => { await session(a, 2); const r = (await first(a))[2]; await at(a, lib, async () => { await a.ev(setOn(r, 15, 65)); await a.page.waitForTimeout(1500); });
      const m = await newBlock(a); await drain(a); await a.page.waitForTimeout(1500); const w = (sets(a) + sets(a, "'Block 1 Log'")).includes("65x15"); check("a set saved while the app reads is not emptied", w || (await parks(a)).includes(`Log!H${r}`), [m, sets(a), sets(a, "'Block 1 Log'"), await parks(a)]); }),
    job("this phone, during the write", async a => { await session(a, 2); const r = (await first(a))[2];
      await at(a, isWrite, async rt => { const q = rt.request(); a.sheet.handle(q.method(), q.url(), q.postData()); await a.ev(setOn(r, 15, 65)); await a.ev("(setTodayWeight(86), 1)"); await a.page.waitForTimeout(1500); rt._done = 1; return rt.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
      const m = await newBlock(a); await drain(a); await a.page.waitForTimeout(2000); const p = await parks(a); check("a set and a weight saved during the write are kept, not in the new block", /^done/.test(m) && !sets(a) && !weights(a) && p.includes(`Log!H${r}`) && /Daily!I\d/.test(p), [m, sets(a), weights(a), p]); }),
    job("settings that wait", async a => { await session(a, 2); await at(a, lib, async () => { a.state.mode = "offline"; await a.ev("(void enqueue([{ range: \"'App settings'!A40:C40\", values: [[\"zz\", \"1\", \"1\"]] }]), 1)"); await a.page.waitForTimeout(500); a.state.mode = "ok"; });
      const m = await newBlock(a); check("a setting that waits does not stop the new block", /^done/.test(m), m); }),
    job("this phone, during a write that fails", async a => { await session(a, 2); const r = (await first(a))[2];
      await at(a, isWrite, async rt => { await a.ev(setOn(r, 15, 65)); await a.page.waitForTimeout(1500); rt._done = 1; return rt.fulfill({ status: 403, contentType: "application/json", body: '{"error":{"code":403,"message":"x"}}' }); });
      const m = await newBlock(a); await drain(a); await a.page.waitForTimeout(1000); check("a set saved during a write that fails goes to its own lift", !/^done/.test(m) && sets(a) === "60x10,61x11,65x15" && !await parks(a), [m, sets(a), await parks(a)]); }),
  ]);
  // from the third review: the phone took the new start date before the new block was in the sheet
  const slow = (h, re, ms, on = () => true) => h.page.route(/sheets\.googleapis/, async rt => { if (on() && re.test(decodeURIComponent(rt.request().url()))) await new Promise(z => setTimeout(z, ms)); return rt.fallback(); });
  const url = rt => decodeURIComponent(rt.request().url()), end = async a => { await drain(a); await a.page.waitForTimeout(3000); await drain(a); };
  await Promise.all([
    job("a target goes first", async (a, hs) => { const b = await open({ ...O, sheet: a.sheet }); hs.push(b); await rested(b); const r = (await first(b))[0], t = await b.ev('tgtRow("Start bodyweight")'); await newBlock(a);
      await slow(b, /./, 600); const out = b.page.waitForRequest(q => q.method() === "POST" && /values:batchUpdate/.test(q.url())); await b.ev(`(void enqueue([{ range: "Targets!B${t}", values: [["81.5"]] }]), 1)`); await out; await b.ev("(setTodayWeight(84), 1)"); await b.ev(setOn(r, 11, 60)); await end(b);
      const p = await parks(b); check("a set and a weight behind a target stay out of the new block", !sets(a) && !weights(a) && p.includes(`Log!H${r}`) && /Daily!I\d/.test(p), [sets(a), weights(a), p]); }),
    job("a slow read, saved while the new block is read back", async a => { const r = (await first(a))[1]; let w = 0; await slow(a, new RegExp(`Log!H${r}:R${r}`), 2500); await slow(a, /./, 300, () => w);
      await a.page.route(/sheets\.googleapis/, async rt => { if (isWrite(rt)) w = 1; else if (w === 1 && /Log!A5:AV700/.test(url(rt)) && /Machines/.test(url(rt))) { w = 2; await a.ev(setOn(r, 11, 60)); } return rt.fallback(); });
      const m = await newBlock(a); await end(a); const p = await parks(a); check("the set stays out of the new block", w === 2 && /^done/.test(m) && !sets(a) && p.includes(`Log!H${r}`), [w, m, sets(a), p]); }),
    job("a slow read, saved before the write", async a => { const r = (await first(a))[2]; await session(a, 1); await slow(a, new RegExp(`Log!H${r}:R${r}`), 3200); await at(a, lib, () => a.ev(setOn(r, 15, 65)));
      const m = await newBlock(a); await end(a); const p = await parks(a); check("the set goes to its own lift or is kept", /^done/.test(m) ? !sets(a) && p.includes(`Log!H${r}`) : sets(a).includes("65x15"), [m, sets(a), p]); }),
  ]);
  await Promise.all([
    job("a weight before the write", async a => { a.sheet.write("Daily!I10", [["80.5"]], "RAW"); await a.ev("loadAll().then(() => 1)"); await at(a, lib, async () => { await a.ev("(setTodayWeight(86), 1)"); await a.page.waitForTimeout(1500); });
      const m = await newBlock(a); await end(a); check("the weight goes to its own day", !/^done/.test(m) && weights(a) === "80.5,86", [m, weights(a)]); check("the next press takes it along", /^done/.test(await newBlock(a)) && weights(a, "'Block 1 Daily'") === "80.5,86", weights(a, "'Block 1 Daily'")); }),
    job("a set behind another change, during the last check", async a => { await session(a, 1); const r = (await first(a))[2]; let go = 0, d = 0;
      await a.page.route(/sheets\.googleapis/, async rt => { const p = rt.request().postData() || ""; if (!d && /=FORMULA/.test(url(rt))) { d = 1; void a.ev('(enqueue([{ range: "Targets!C20", values: [["x"]] }]), 1)'); await a.page.waitForTimeout(500); }
        else if (/Targets!C20/.test(p)) { for (let i = 0; i < 40 && !go; i++) await a.page.waitForTimeout(100); await a.page.waitForTimeout(100); }
        else if (d === 1 && /'Block 1 Tape'!A5/.test(url(rt))) { d = 2; const q = rt.request(), z = a.sheet.handle(q.method(), q.url(), q.postData()); await a.ev(setOn(r, 15, 65)); go = 1; await a.page.waitForTimeout(700); return rt.fulfill({ status: z.status, contentType: "application/json", body: JSON.stringify(z.body) }); } return rt.fallback(); });
      const m = await newBlock(a); await end(a); const p = await parks(a); check("the set is not emptied", d === 2 && ((sets(a) + sets(a, "'Block 1 Log'")).includes("65x15") || p.includes(`Log!H${r}`)), [d, m, sets(a), sets(a, "'Block 1 Log'"), p]); }),
    job("no set yet, a press that stopped, then a moved start", async a => { await failWrite(a); await newBlock(a, "2026-12-28"); const t = await a.ev('tgtRow("Week 1 start")'); a.sheet.write(`Targets!B${t}`, [["2026-12-14"]], "USER_ENTERED");
      await a.ev(`(D.targets[${t - 1}][1] = "2026-12-21", digest(), void enqueue([{ range: "Targets!B${t}", values: [["2026-12-21"]] }]), 1)`); await end(a); check("the new Week 1 start is in the sheet", a.sheet.tabs.has("Block 1 Log") && a.sheet.read(`Targets!B${t}:B${t}`)[0][0] === "2026-12-21" && !await parks(a), [a.sheet.read(`Targets!B${t}:B${t}`), await parks(a)]); }),
  ]);
  await Promise.all([
    job("no signal after the write", async a => { const r = (await first(a))[3]; await session(a, 1); let d = 0;
      await a.page.route(/sheets\.googleapis/, async rt => { if (isWrite(rt)) { const q = rt.request(); a.sheet.handle(q.method(), q.url(), q.postData()); d = 1; return rt.fulfill({ status: 200, contentType: "application/json", body: "{}" }); } if (!d) return rt.fallback(); if (d === 1) { d = 2; await a.ev(setOn(r, 15, 65)); } return rt.abort(); });
      await newBlock(a); await a.page.waitForTimeout(700); await a.page.unroute(/sheets\.googleapis/); await a.page.reload(); await a.page.waitForTimeout(6000); await a.ev("void flush(), 1"); await end(a); const p = await parks(a); check("the set stays out of the new block and is kept", d === 2 && !sets(a) && p.includes(`Log!H${r}`), [d, sets(a), p]);
      await a.ev(setOn((await first(a))[0], 9, 50)); await end(a); check("a new set is saved", sets(a) === "50x9", [sets(a), await a.ev("queue.length")]); }),
    job("the last block of another sheet", async a => { await a.ev('settings.lastBlock = { n: 3, at: "2026-12-01", tops: {}, sid: "another-sheet" }, 1'); await session(a, 2); await failWrite(a); await newBlock(a); const m = await newBlock(a); check("one block is copied once", /^done/.test(m) && !a.sheet.tabs.has("Block 2 Log"), [m, tabs(a)]); }),
  ]);
  // from the fourth review
  await Promise.all([
    job("a press that stopped, in the block after", async (a, hs) => { const b = await open({ ...O, sheet: a.sheet }); hs.push(b); await rested(b); const r = (await first(b))[2]; b.state.mode = "offline"; await b.ev(setOn(r, 15, 65)); await b.ev("(setTodayWeight(87), 1)"); await b.page.waitForTimeout(500);
      await newBlock(a); a.sheet.write("Daily!A6", [["17 Dec 26"]], "USER_ENTERED"); await session(a, 1); await failWrite(a); await newBlock(a, "2026-12-28", ["Spanish squat", "Pin press"]); b.state.mode = "ok"; await b.ev("void flush(), 1"); await end(b);
      const p = await parks(b); check("what waited for the block before stays out of the block that runs", a.sheet.tabs.has("Block 2 Log") && sets(a) === "60x10" && !weights(a) && p.includes(`Log!H${r}`) && /Daily!I\d/.test(p), [tabs(a).length, sets(a), weights(a), p]); }),
    job("the calorie target after a press that stopped", async a => { await a.ev('Object.assign(settings, { nutri: "auto", height: 180, weight: 85, gender: "male", mins: 60, activity: "mid", goals: ["muscle"], days: 6, planDays: 6 }), digest(), 1'); await a.page.waitForTimeout(1500); await drain(a); const now = () => a.ev('tgt("Calorie target, now")'), r = await a.ev('tgtRow("Calorie target, now")'), cell = () => a.sheet.read(`Targets!B${r}:B${r}`)[0][0], was = [await now(), cell()].join();
      let n = 0; a.page.on("request", q => { if (/"Targets!B/.test(q.postData() || "") && !q.postData().includes("Program!A5")) n++; }); await failWrite(a); const m = await newBlock(a); await a.page.waitForTimeout(1500); await drain(a); check("the target stays", !/^done/.test(m) && +was.split(",")[0] > 0 && [await now(), cell()].join() === was && !n && !await a.ev("settings.calChg || null"), [m, was, await now(), cell(), n]); }),
    job("the number of another sheet's last block", async (a, hs) => { const b = await open({ ...O, sheet: a.sheet }); hs.push(b); await rested(b); await b.ev('settings.lastBlock = { n: 3, at: "2026-12-01", tops: {}, sid: "another-sheet" }, 1'); const r = (await first(b))[2]; b.state.mode = "offline"; await b.ev(setOn(r, 15, 65)); await b.page.waitForTimeout(500);
      const t = await a.ev('tgtRow("Week 1 start")'); a.sheet.write(`Targets!B${t}`, [["2026-12-07"]], "USER_ENTERED"); a.sheet.write("Daily!A6", [["3 Dec 26"]], "USER_ENTERED"); await a.ev("loadAll().then(() => 1)"); await newBlock(a); b.state.mode = "ok"; await b.ev("void flush(), 1"); await end(b); const p = await parks(b); check("the set is kept", !sets(a) && p.includes(`Log!H${r}`), [sets(a), p]); }),
    ...[0, 1].map(same => job("a holiday pause that waits" + (same ? ", the same plan" : ""), async (a, hs) => { if (same) { await newBlock(a); a.sheet.write("Daily!A6", [["17 Dec 26"]], "USER_ENTERED"); } const b = await open({ ...O, sheet: a.sheet }); hs.push(b); await rested(b); await session(b, 1); let off = 1; await b.page.route(/values:batchUpdate/, rt => off && /"Log!A/.test(rt.request().postData() || "") ? rt.abort() : rt.fallback()); await b.ev("location.hash = '#plan/week', 1"); await b.page.waitForTimeout(800); const tap = q => b.page.evaluate(q => document.querySelector(q).click(), q);
      await tap("[data-pt=aw]"); await b.page.fill("#ptawA", "2026-12-24"); await b.page.fill("#ptawB", "2027-01-06"); await tap("[data-pt=awgo]"); await until(b, "queue.some(q => q.aw)", 10000); await b.page.waitForTimeout(800); const n = await b.ev("queue.filter(q => q.aw).length"); await a.ev("loadAll().then(() => 1)"); await newBlock(a, "2026-12-28"); const plan = () => JSON.stringify(a.sheet.read("Log!A5:F700")), was = plan(); off = 0; await b.ev("void flush(), 1"); await end(b);
      check("it is dropped with the block that it was for, not parked as plain cells", n === 1 && plan() === was && !await parks(b) && !await b.ev("queue.length"), [n, plan() === was, await parks(b)]); })),
    job("deleted tabs", async a => { await session(a, 2); await newBlock(a); for (const t of [...a.sheet.tabs.keys()]) if (/^Block/.test(t)) a.sheet.tabs.delete(t); a.sheet.write("Daily!A6", [["17 Dec 26"]], "USER_ENTERED"); await session(a, 1); await failWrite(a); await newBlock(a, "2026-12-28", ["Pin press"]); const m = await newBlock(a, "2026-12-28", ["Pin press"]);
      check("a block is copied once, and the number of a deleted copy is not used again", /^done/.test(m) && tabs(a).filter(t => / Log$/.test(t)).join() === "Block 2 Log" && sets(a, "'Block 2 Log'") === "60x10", [m, tabs(a)]); }),
  ]);
})();
