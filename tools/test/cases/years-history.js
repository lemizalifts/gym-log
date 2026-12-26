/* Data that lasts for years, part 2 (P2 and P3).
   S. Speed with 26 past blocks = 10,244 logged rows and 900 cardio sessions. Progress took 7.8 s to draw and Me 2.2 s in the
      test browser (a phone is about 4 times slower): each logged row scanned the whole exercise catalogue, and one draw
      worked the records out 3 to 4 times.
   H. Past blocks the settings do not list (settings lost, or the answer to "Start the next block" lost) were never read,
      so their records and charts were gone from the app while the tabs sat in the sheet.
   N. "Start the next block" when Google applies the write and the answer is lost: the app said "Your block is as it was"
      while the sheet held the new block, and it never recorded the block it had just archived.
   Q. A phone whose storage is full cannot keep a waiting change; the change was then lost on a reload with no word.
   Uses the sheet kept in memory (tools/test/years.js). */
const { open, check, logSet, pass } = require("../lib.js"), Y = require("../years.js");
const wait = pass;
const draw = (h, hash) => h.page.evaluate(async hh => { location.hash = hh; await new Promise(r => setTimeout(r, 300)); let best = 1e9; for (let k = 0; k < 3; k++) { const t = performance.now(); window.__ev("render()"); best = Math.min(best, performance.now() - t); } return Math.round(best); }, hash);
const WALKS = 1.5, PAGE_MS = 400;

(async () => {
  /* ---- S: 26 past blocks ---- */
  { let S, Yd;
    const h = await open({ fast: true, token: true, hash: "#today", now: "2026-12-16T09:00:00", settings: { lastBlock: { n: 26 } },
      mut: D => { Yd = Y.years(D, { blocks: 26, cardio: 900 }); D.cardio = Yd.cardio; S = Y.fake(D, { blocks: Yd.hist }); }, route: (page, ctx) => S.route(ctx) });
    await h.page.waitForFunction(() => window.__ev("(D.hist || []).length") === 26, null, { timeout: 30000 }).catch(() => {});
    const n = await h.ev("hrows.length");
    check("S setup: 26 past blocks are read, over 10,000 logged rows", (await h.ev("(D.hist || []).length")) === 26 && n > 10000, n);
    const pr = await draw(h, "#progress"), st = await draw(h, "#progress/strength"), me = await draw(h, "#me"), tr = await draw(h, "#train"), td = await draw(h, "#today");
    // counted, not timed: a busy test machine draws 2 times slower. capOf runs once for each logged row that a draw walks through.
    const walks = await h.page.evaluate(async () => { const f = window.__ev("capOf"); let c = 0; window.__cap = (...a) => { c++; return f(...a); }; window.__ev("capOf = window.__cap"); const out = {};
      for (const hh of ["#progress", "#progress/strength", "#me"]) { location.hash = hh; await new Promise(r => setTimeout(r, 1500)); c = 0; window.__ev("render()"); out[hh] = Math.round(c / window.__ev("hrows.length") * 10) / 10; } window.__f = f; window.__ev("capOf = window.__f"); return out; });
    console.log("NOTE drawing times in ms (Progress, Strength, Me):", pr, st, me);
    check("S one draw works each logged row out no more than once (Progress, Strength, Me)", Object.values(walks).every(x => x <= WALKS), walks);
    check(`S Train and Today draw within ${PAGE_MS} ms`, tr <= PAGE_MS && td <= PAGE_MS, [tr, td]);
    const save = await h.page.evaluate(() => { const t = performance.now(); window.__ev(`ls.set("gl.cache", D)`); return Math.round(performance.now() - t); });
    check("S saving the phone copy after a set takes under 100 ms", save < 100, save);
    check("S no page errors", !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close(); }

  /* ---- H: blocks in the sheet that the settings do not list ---- */
  { let S, Yd;
    const h = await open({ fast: true, token: true, hash: "#today", now: "2026-12-16T09:00:00", mut: D => { Yd = Y.years(D, { blocks: 3 }); S = Y.fake(D, { blocks: Yd.hist }); }, route: (page, ctx) => S.route(ctx) });
    await h.page.waitForFunction(() => window.__ev("(D.hist || []).length") === 3, null, { timeout: 12000 }).catch(() => {});
    check("H the 3 'Block N' tabs in the sheet are read with no list in the settings", (await h.ev("(D.hist || []).length")) === 3 && (await h.ev("hrows.length")) > 1000, [await h.ev("(D.hist || []).length"), await h.ev("hrows.length")]);
    check("H each block has its start date from its own Daily tab", JSON.stringify(await h.ev("(D.hist || []).map(b => b.start)")) === JSON.stringify(Yd.hist.map(b => b.start)), await h.ev("(D.hist || []).map(b => b.start)"));
    await h.browser.close(); }

  /* ---- N: Start the next block, answer lost ---- */
  const plan = [["Week", "Day", "Session", "Exercise", "Sets", "Reps", "RIR", "Rest", "Group"]];
  for (let w = 1; w <= 4; w++) for (const [d, n] of [["D1", "Upper"], ["D2", "Lower"]]) for (const e of ["Bench press", "Lat pulldown", "Leg press"]) plan.push([String(w), d, n, e, "3", "8-10", "2", "120 s", ""]);
  const openNb = async () => { let S;
    const h = await open({ fast: true, token: true, hash: "#plan/build", now: "2026-12-16T09:00:00", ls: { "gl.sess": { old: { start: 1 } } },
      mut: D => { D.log[0][7] = "50"; D.log[0][8] = "9"; D.log[0][9] = "1"; S = Y.fake(D); S.batch([{ addSheet: { properties: { title: "Next block" } } }]); S.write([{ range: "'Next block'!A1:I" + plan.length, values: plan }]); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000); await h.ev("nbCheck()"); await wait(h, 1500); return { h, S }; };
  const isPlanWrite = q => q.method === "POST" && /values:batchUpdate$/.test(q.path) && (q.body.data || []).some(d => /^Program!A5/.test(d.range));
  { const { h, S } = await openNb();
    check("N setup: the next block is ready to start", await h.ev("!!nb.plan"));
    S.fail = q => isPlanWrite(q) ? "lost" : undefined;   // Google applies the write; the answer never arrives
    await h.ev("nb.date = nbFirstDay(); nbGo()"); await wait(h, 3500);
    check("N setup: the sheet holds the new block and the old one is in 'Block 1 Log'", (S.get("Log!C5:C5")[0] || [])[0] === "Bench press" && (S.get("'Block 1 Log'!I5:I5")[0] || [])[0] === "9");
    const msg = await h.ev("nb.msg");
    check("N the app does not say 'Your block is as it was' when the new block is in the sheet", !/as it was/i.test(msg), msg);
    S.fail = null; await h.ev("refresh(true)"); await wait(h, 3500);
    check("N after the next read the app is on the new block", await h.ev("rows[0] && rows[0].name") === "Bench press");
    check("N the archived block is recorded (settings.lastBlock and settings.blocks)", (await h.ev("(settings.lastBlock || {}).n")) === 1 && !!(await h.ev("(settings.blocks || {})[1] && settings.blocks[1].start")), await h.ev("JSON.stringify([settings.lastBlock || null, settings.blocks || null])"));
    check("N the app has the new plan's number of sessions, so the day names fit (2 sessions)", (await h.ev("settings.planDays")) === 2, await h.ev("settings.planDays"));
    check("N the old block's session marks on the phone are cleared", (await h.ev(`ls.get("gl.sess", null)`)) == null, await h.ev(`JSON.stringify(ls.get("gl.sess", null))`));
    await h.page.waitForFunction(() => window.__ev("(D.hist || []).length") === 1, null, { timeout: 8000 }).catch(() => {});
    check("N the archived block counts in the history", (await h.ev("(D.hist || []).length")) === 1);
    check("N no page errors", !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close(); }
  /* ---- T: the archived tabs lose their empty rows and columns, and no value ---- */
  { const { h, S } = await openNb(), TABS = ["Log", "Program", "Daily", "Weekly Review"], size = n => TABS.reduce((a, t) => a + S.tabs[`Block ${n} ${t}`].rows * S.tabs[`Block ${n} ${t}`].cols, 0);
    const old = TABS.map(t => [t, JSON.stringify(S.get(`'${t}'`))]), full = TABS.reduce((a, t) => a + S.tabs[t].rows * S.tabs[t].cols, 0);
    await h.ev("nb.date = nbFirstDay(); nbGo()"); await wait(h, 3500);
    check("T the new block starts", (await h.ev("nb.st")) === "done", await h.ev("nb.msg"));
    check("T every value of the 4 old tabs is in the 'Block 1' tabs", old.every(([t, v]) => JSON.stringify(S.get(`'Block 1 ${t}'`)) === v), old.filter(([t, v]) => JSON.stringify(S.get(`'Block 1 ${t}'`)) !== v).map(z => z[0]));
    check("T the 'Block 1' tabs have under 60,000 cells", size(1) < 60000, [full, size(1)]);
    check("T the live tabs keep their size", TABS.reduce((a, t) => a + S.tabs[t].rows * S.tabs[t].cols, 0) === full);
    await h.ev("D.hist = []; loadBlocks(true)"); await wait(h, 800);
    check("T the app reads the smaller tab: the logged set is in the history", (await h.ev("(D.hist[0] || { log: [[]] }).log[0][8]")) === "9");
    await h.browser.close(); }
  { const { h, S } = await openNb(); S.tabs.Log.v.length = 4; S.tabs.Program.v.length = 4;   // a Log and a Program that a person emptied: the app still reads the copies from row 5
    await h.ev("nb.date = nbFirstDay(); nbGo()"); await wait(h, 3500);
    check("T an emptied Log: the new block starts and its copy keeps the rows that the app reads", (await h.ev("nb.st")) === "done" && S.tabs["Block 1 Log"].rows === 6 && S.tabs["Block 1 Program"].rows === 6, [await h.ev("nb.msg"), S.tabs["Block 1 Log"].rows]);
    await h.browser.close(); }
  const isTrim = q => q.method === "POST" && /:batchUpdate$/.test(q.path) && (q.body.requests || []).some(r => r.deleteDimension);
  for (const how of ["abort", "lost", 500, 400]) { const { h, S } = await openNb(); S.fail = q => isTrim(q) ? how : undefined; const v = JSON.stringify(S.get("'Daily'"));
    await h.ev("nb.date = nbFirstDay(); nbGo()"); await wait(h, 6000);
    check(`T the request that removes the rows fails (${how}): the new block starts and the old values are there`, (await h.ev("nb.st")) === "done" && (S.get("'Block 1 Log'!I5:I5")[0] || [])[0] === "9" && JSON.stringify(S.get("'Block 1 Daily'")) === v, await h.ev("nb.msg"));
    await h.browser.close(); }
  { const { h, S } = await openNb(); let cut = false;   // a value is gone after the cut: the live block must stay
    S.fail = q => { if (isTrim(q)) cut = true; else if (cut) { S.tabs["Block 1 Daily"].v.length = 3; } };
    await h.ev("nb.date = nbFirstDay(); nbGo()"); await wait(h, 3500);
    check("T a value lost in the cut: nothing is cleared, and the app says so", (S.get("Log!I5:I5")[0] || [])[0] === "9" && /nothing was cleared/.test(await h.ev("nb.msg")), await h.ev("nb.msg"));
    await h.browser.close(); }
  { const { h, S } = await openNb();
    S.fail = q => isPlanWrite(q) ? "abort" : undefined;   // the write never reaches Google
    await h.ev("nb.date = nbFirstDay(); nbGo()"); await wait(h, 3500);
    check("N a write that never reached Google: the sheet still holds the old block", (S.get("Log!I5:I5")[0] || [])[0] === "9");
    S.fail = null; await h.ev("refresh(true)"); await wait(h, 3000);
    check("N ... and after the next read the app records no new block", (await h.ev("(settings.lastBlock || {}).n || 0")) === 0 && (await h.ev(`ls.get("gl.nbPending", null)`)) == null && (await h.ev("rows[0].s[0].reps")) === "9");
    await h.browser.close(); }

  { const { h, S } = await openNb(); let gone = false;
    S.fail = q => { if (isPlanWrite(q)) { gone = true; return "lost"; } return gone ? "abort" : undefined; };   // the answer is lost and the signal stays away
    await h.ev("nb.date = nbFirstDay(); nbGo()"); await wait(h, 3500);
    const msg = await h.ev("nb.msg");
    check("N with no signal after the lost answer the app says it cannot tell yet, not 'as it was'", /cannot tell yet/i.test(msg) && !/as it was/i.test(msg), msg);
    S.fail = null; await h.ev("refresh(true)"); await wait(h, 3500);
    check("N ... and the next read of the sheet records the archived block", (await h.ev("(settings.lastBlock || {}).n")) === 1 && (await h.ev(`ls.get("gl.nbPending", null)`)) == null && (await h.ev("rows[0].name")) === "Bench press");
    await h.browser.close(); }

  /* review: the new block starts on the same date as the old one (today is its Monday), the write never reaches Google */
  { let S;
    const h = await open({ fast: true, token: true, hash: "#plan/build", now: "2026-12-14T09:00:00", ls: { "gl.sess": { old: { start: 1 } } },
      mut: D => { D.log[0][7] = "50"; D.log[0][8] = "9"; D.log[0][9] = "1"; S = Y.fake(D); S.batch([{ addSheet: { properties: { title: "Next block" } } }]); S.write([{ range: "'Next block'!A1:I" + plan.length, values: plan }]); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000); await h.ev("nbCheck()"); await wait(h, 1500); let gone = false;
    S.fail = q => { if (isPlanWrite(q)) { gone = true; return "abort"; } return gone ? "abort" : undefined; };
    await h.ev("nb.date = nbFirstDay(); nbGo()"); await wait(h, 3500);
    S.fail = null; await h.ev("refresh(true)"); await wait(h, 3500);
    check("N same start date, write never sent: no block is recorded and the session marks stay", (S.get("Log!I5:I5")[0] || [])[0] === "9" && !(await h.ev("(settings.lastBlock || {}).n")) && (await h.ev(`ls.get("gl.sess", null)`)) != null, await h.ev("JSON.stringify([settings.lastBlock || null, ls.get('gl.sess', null)])"));
    await h.browser.close(); }
  /* review: answer lost, no signal, the person presses Start again, then the signal returns */
  { const { h, S } = await openNb(); let gone = false;
    S.fail = q => { if (isPlanWrite(q)) { gone = true; return "lost"; } return gone ? "abort" : undefined; };
    await h.ev("nb.date = nbFirstDay(); nbGo()"); await wait(h, 3500);
    await h.ev("nbGo()"); await wait(h, 2500);
    S.fail = null; await h.ev("refresh(true)"); await wait(h, 3500);
    check("N a second press with no signal does not lose the note: the archived block is recorded after the next read", (await h.ev("(settings.lastBlock || {}).n")) === 1 && (await h.ev(`ls.get("gl.sess", null)`)) == null, await h.ev("JSON.stringify([settings.lastBlock || null, nb.msg])"));
    await h.browser.close(); }
  /* review: copy tabs of a block that was never started (same start date as the live block) are not a past block */
  { let S;
    const h = await open({ fast: true, token: true, hash: "#today", now: "2026-12-16T09:00:00", mut: D => { D.log[0][7] = "50"; D.log[0][8] = "9"; D.log[0][9] = "1"; S = Y.fake(D, { blocks: [{ n: 1, start: "2026-12-14", log: D.log }] }); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 5000);
    check("H copy tabs with the live block's own start date are not counted as a past block", (await h.ev("(D.hist || []).length")) === 0 && (await h.ev("vrows().filter(loggedSets).length")) === 1, [await h.ev("(D.hist || []).length"), await h.ev("vrows().filter(loggedSets).length")]);
    await h.browser.close(); }
  /* review: the records kept for one draw are not used after a set is saved */
  { const h = await open({ fast: true, token: true, hash: "#train", now: "2026-12-16T09:00:00", mut: D => { D.log.forEach(r => { if (r[0] === "0") { r[7] = "40"; r[8] = "8"; r[9] = "2"; } }); } });
    await wait(h, 600);
    const i = await h.ev("rows.indexOf(dayRows(week, day)[0])");
    await h.ev("records().length"); await logSet(h, i, 0, 12, 0, 150); await wait(h, 800);
    const [kept, fresh] = await h.ev("[records().length, records0().length]");
    check("S a set saved after a draw is in the records at once (no stale list)", kept === fresh, [kept, fresh]);
    await h.browser.close(); }

  /* ---- Q: storage full, a waiting change cannot be kept ---- */
  { const h = await open({ fast: true, hash: "#train", now: "2026-12-16T09:00:00", mode: "offline", token: true });
    await h.page.evaluate(() => { for (const [p, n] of [["a", 100000], ["b", 20000], ["c", 500], ["d", 1]]) { const s = "x".repeat(n); try { for (let k = 0;; k++) localStorage.setItem("zz." + p + k, s); } catch (e) {} } });
    const i = await h.ev("rows.indexOf(dayRows(week, day)[0])");
    await logSet(h, i, 0, 9, 1, 50); await wait(h, 600);   // the phone copy moves to the larger store and frees room
    await h.page.evaluate(() => { for (const [p, n] of [["e", 20000], ["f", 500], ["g", 1]]) { const s = "x".repeat(n); try { for (let k = 0;; k++) localStorage.setItem("zz." + p + k, s); } catch (e) {} } });
    await logSet(h, i, 1, 8, 1, 50); await wait(h, 600);
    const kept = await h.page.evaluate(() => JSON.parse(localStorage.getItem("gl.queue") || "[]").length), inMem = await h.ev("queue.length");
    const b = await h.page.evaluate(() => document.getElementById("banner").innerText.replace(/\s+/g, " "));
    check("Q setup: the phone could not keep every waiting change", kept < inMem, [kept, inMem]);
    check("Q the banner tells the person to keep the app open", /kept only while the app stays open/i.test(b) && /do not close the app/i.test(b), b);
    await h.browser.close(); }
})();
