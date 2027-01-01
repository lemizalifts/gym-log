/* Data that lasts for years, part 3: the safety decisions (Kyle, 22 Dec: 1, 2 and 4).
   P. A change Google refuses is parked, not deleted. "Skip this one change" used to delete it for good. It now goes to
      Me > App, where the person can send it again or delete it.
   B. Backups. The app kept only 4 weekly copies, made no copy before "Start the next block", and the lost-sheet message
      did not mention the copies. Now: the newest 4 copies plus the first copy of each of the last 12 months stay, a copy is
      made before a new block, and the lost-sheet message has "Use a backup copy" (a new sheet made from the chosen copy;
      the copy itself and the changes that wait on the phone are kept).
   U. Layout upgrades. The sheet holds one layout number ('App settings'!E2). The app has one ordered list of upgrade steps
      (UPGRADES). A sheet with a lower number gets the missing steps in order. Each step reads the sheet and returns only the
      cells that are still missing; they go to the sheet in ONE request together with the new number, so the number never
      says "done" for half a step. A step that moves data makes a backup copy first. The test adds two made-up steps and
      loses or drops every request in turn.
   Uses the sheet kept in memory (tools/test/years.js). */
const { open, check, logSet, pass } = require("../lib.js"), Y = require("../years.js");
const wait = pass;
const banner = h => h.page.evaluate(() => document.getElementById("banner").innerText.replace(/\s+/g, " ").trim());
const tap = (h, sel) => h.page.evaluate(s => { const b = document.querySelector(s); if (!b) return false; b.click(); return true; }, sel);

(async () => {
  /* ---- P: a refused change is parked ---- */
  { let S, refuse = true;
    const h = await open({ fast: true, token: true, hash: "#today", now: "2026-12-16T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
    h.page.on("dialog", d => d.accept().catch(() => {}));
    await wait(h, 3000);
    S.fail = q => refuse && q.method === "POST" && /values:batchUpdate$/.test(q.path) && JSON.stringify(q.body).includes("REFUSED-NOTE") ? 400 : undefined;
    await h.ev(`enqueue([{ range: "Daily!BZ20", values: [["REFUSED-NOTE"]] }])`); await wait(h, 1500);
    await h.ev(`enqueue([{ range: "Daily!I20", values: [["80.1"]] }])`); await wait(h, 1500);
    check("P setup: Google refuses one change and the next change waits behind it", (await h.ev("queue.length")) === 2 && /not saved/.test(await banner(h)), [await h.ev("queue.length"), await banner(h)]);
    await tap(h, "#banner [data-act=drop]"); for (let i = 0; i < 100 && await h.ev("queue.length"); i++) await wait(h, 200);   // a slow machine: the sheet has the change before the app reads the answer
    check("P after Skip, the change behind it is in the sheet", (S.get("Daily!I20:I20")[0] || [])[0] === "80.1" && (await h.ev("queue.length")) === 0, [S.get("Daily!I20:I20"), await h.ev("queue.length")]);
    const pk = await h.ev(`ls.get("gl.parked", [])`);
    check("P the skipped change is kept on the phone, with its cells and values", Array.isArray(pk) && pk.length === 1 && JSON.stringify(pk[0].data).includes("REFUSED-NOTE") && JSON.stringify(pk[0].data).includes("Daily!BZ20"), pk);
    check("P the message says where the change is", /Me › App/.test(await banner(h)), await banner(h));
    await h.page.evaluate(() => { location.hash = "#me/app"; }); await wait(h, 800);
    const me = await h.page.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
    check("P Me > App lists the parked change with its cell", /Parked changes/.test(me) && /Daily!BZ20/.test(me), (me.match(/Parked changes.{0,200}/) || [me.slice(0, 200)])[0]);
    await h.page.reload(); await wait(h, 3000);
    check("P the parked change is still there after a reload", ((await h.ev(`ls.get("gl.parked", [])`)) || []).length === 1);
    refuse = false;
    await h.page.evaluate(() => { location.hash = "#me/app"; }); await wait(h, 800);
    await tap(h, "[data-act=parksend]"); await wait(h, 2000);
    check("P Send again puts the change in the sheet and takes it off the list", (S.get("Daily!BZ20:BZ20")[0] || [])[0] === "REFUSED-NOTE" && ((await h.ev(`ls.get("gl.parked", [])`)) || []).length === 0, [S.get("Daily!BZ20:BZ20"), await h.ev(`ls.get("gl.parked", [])`)]);
    refuse = true;
    await h.ev(`enqueue([{ range: "Daily!BZ21", values: [["REFUSED-NOTE"]] }])`); await wait(h, 1500);
    await tap(h, "#banner [data-act=drop]"); await wait(h, 1000);
    await h.page.evaluate(() => { location.hash = "#me/app"; }); await wait(h, 800);
    await tap(h, "[data-act=parkdel]"); await wait(h, 800);
    check("P Delete removes a parked change only after a tap, and nothing reaches the sheet", ((await h.ev(`ls.get("gl.parked", [])`)) || []).length === 0 && !(S.get("Daily!BZ21:BZ21")[0] || [])[0], await h.ev(`ls.get("gl.parked", [])`));
    check("P no page errors", !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close(); }

  /* ---- B1: which copies stay ---- */
  { let S;
    const h = await open({ fast: true, token: true, hash: "#today", now: "2026-12-16T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { S = Y.fake(D); S.clock = "2026-12-16T09:00:05Z"; }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000);
    // one copy a week for 80 weeks before today (the first load made today's copy)
    for (let w = 1; w <= 80; w++) { const d = new Date(Date.UTC(2026, 11, 16) - w * 7 * 864e5).toISOString(); S.backups.push({ id: "wk" + w, name: "Gym Nut backup " + d.slice(0, 10), createdTime: d, src: "x", tabs: null }); }
    S.backups.push({ id: "other", name: "Gym Nut backup 2025-01-01", createdTime: "2025-01-01T09:00:00.000Z", src: "another-sheet", tabs: null });
    const r = await h.ev("backupSheet(true)"); await wait(h, 500);
    const mine = S.backups.filter(b => b.src === "x").sort((a, b) => a.createdTime < b.createdTime ? 1 : -1), months = [...new Set(mine.map(b => b.createdTime.slice(0, 7)))];
    const firstOf = m => mine.filter(b => b.createdTime.slice(0, 7) === m).pop().id, want12 = [...new Set(S.backups.filter(b => b.src === "x").map(b => b.createdTime.slice(0, 7)))];
    check("B1 the newest 4 copies stay", r === "made" && mine.slice(0, 4).every(b => b.createdTime >= "2026-11-25"), mine.slice(0, 4).map(b => b.createdTime.slice(0, 10)));
    check("B1 one copy stays for each of the last 12 months", months.length === 12 && months[0] === "2026-12" && months[11] === "2026-01", months);
    check("B1 the copy kept for a past month is the first copy of that month", mine.some(b => b.createdTime.slice(0, 10) === "2026-06-03") && !mine.some(b => b.createdTime.slice(0, 10) === "2026-06-24"), mine.map(b => b.createdTime.slice(0, 10)));
    check("B1 at most 16 copies stay", mine.length <= 16 && mine.length >= 12, mine.length);
    check("B1 a copy of another sheet is never touched", S.backups.some(b => b.id === "other"));
    await h.page.evaluate(() => { location.hash = "#me/app"; }); await wait(h, 600);
    check("B1 Me says what the app keeps", /newest 4 copies and the first copy of each of the last 12 months/.test(await h.page.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "))));
    await h.browser.close(); }

  /* ---- B2: a copy before "Start the next block" ---- */
  { let S; const plan = [["Week", "Day", "Session", "Exercise", "Sets", "Reps", "RIR", "Rest", "Group"]];
    for (let w = 1; w <= 4; w++) for (const [d, n] of [["D1", "Upper"], ["D2", "Lower"]]) for (const e of ["Bench press", "Lat pulldown", "Leg press"]) plan.push([String(w), d, n, e, "3", "8-10", "2", "120 s", ""]);
    const h = await open({ fast: true, token: true, hash: "#plan/build", now: "2026-12-16T09:00:00",
      mut: D => { D.log[0][7] = "50"; D.log[0][8] = "9"; D.log[0][9] = "1"; S = Y.fake(D); S.batch([{ addSheet: { properties: { title: "Next block" } } }]); S.write([{ range: "'Next block'!A1:I" + plan.length, values: plan }]); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000); await h.ev("nbCheck()"); await wait(h, 1500);
    const before = S.backups.length;
    await h.ev("nb.date = nbFirstDay(); nbGo()"); await wait(h, 4000);
    const made = S.backups.slice(0, S.backups.length - before);
    check("B2 the new block is in the sheet", (S.get("Log!C5:C5")[0] || [])[0] === "Bench press", S.get("Log!C5:C5"));
    check("B2 one more copy was made, and it holds the old block as it was", made.length === 1 && ((((made[0] || {}).tabs || {}).Log || {}).v[4] || [])[8] === "9", [before, S.backups.length]);
    await h.browser.close(); }

  /* ---- B3: the sheet is gone, a backup copy brings it back ---- */
  { let S;
    const h = await open({ fast: true, token: true, hash: "#today", now: "2026-12-16T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { D.log[0][7] = "50"; D.log[0][8] = "9"; D.log[0][9] = "1"; S = Y.fake(D); S.clock = "2026-12-16T09:00:05Z"; }, route: (page, ctx) => S.route(ctx) });
    h.page.on("dialog", d => d.accept().catch(() => {}));
    await wait(h, 3000);
    check("B3 setup: the first load made a copy", S.backups.length === 1, S.backups.length);
    S.backups.push({ id: "older", name: "Gym Nut backup 2026-12-09", createdTime: "2026-12-09T09:00:00.000Z", src: "x", tabs: JSON.parse(JSON.stringify(S.backups[0].tabs)) });
    await h.ev(`(ls.set("gl.fin", { "1|D1": 1 }), 1)`);
    S.gone = true;   // the person deleted the sheet
    await h.ev(`enqueue([{ range: "Daily!I20", values: [["80.1"]] }])`); await wait(h, 800);   // typed after the sheet was lost
    await h.ev("refresh(true).catch(() => {})"); await wait(h, 2500);
    const b1 = await banner(h);
    check("B3 the lost-sheet message offers a backup copy", /Use a backup copy/.test(b1), b1);
    await tap(h, "#banner [data-act=bakpick]"); await wait(h, 1500);
    const b2 = await banner(h);
    check("B3 the copies are listed with their dates, newest first", /16 December 2026[\s\S]*9 December 2026/.test(b2), b2);
    await h.ev(`($("banner").blk = { n: 1, m: [] }, 1)`);   // the message about a new block in the lost sheet still waits for its OK
    await tap(h, "#banner [data-act=bakuse]"); await wait(h, 4000);
    check("B3 a new sheet is made from the copy, and the copy stays", S.restored.length === 1 && S.backups.filter(b => b.src === "x").length === 2 && (S.restored[0] || {}).from === S.backups.find(b => b.src === "x" && b.createdTime.startsWith("2026-12-16")).id && ((S.restored[0] || {}).appProperties || {}).gn === "log", S.restored);
    check("B3 the app now uses the new sheet", (await h.ev("settings.sheetId")) === "restored1" && (await h.ev("rows[0] && rows[0].s[0].reps")) == "9", [await h.ev("settings.sheetId"), await h.ev("rows[0] && JSON.stringify(rows[0].s[0])")]);
    check("B3 a copy of the same block: the finished session stays finished", (await h.ev(`ls.get("gl.fin", {})["1|D1"]`)) === 1);
    check("B3 the change that waited on the phone is in the new sheet", (S.get("Daily!I20:I20")[0] || [])[0] === "80.1" && (await h.ev("queue.length")) === 0, [S.get("Daily!I20:I20"), await h.ev("queue.length")]);
    check("B3 the lost-sheet message is gone", !/cannot open|backup copy/i.test(await banner(h)), await banner(h));
    await h.ev(`($("banner").dataset.kind = "sync", syncBadge(), 1)`); check("B3 the message about a new block in the lost sheet is gone", !/new block/.test(await banner(h)), await banner(h));
    check("B3 no page errors", !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close(); }

  /* ---- B4: no copy exists ---- */
  { let S;
    const h = await open({ fast: true, token: true, hash: "#today", now: "2026-12-16T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3000); S.backups.length = 0; S.gone = true;
    await h.ev("refresh(true).catch(() => {})"); await wait(h, 2500);
    await tap(h, "#banner [data-act=bakpick]"); await wait(h, 1500);
    const b = await banner(h);
    check("B4 with no copy, the message says so and keeps the other two buttons", /no backup copy/i.test(b) && /Pick my sheet/.test(b) && /Use another sheet/.test(b), b);
    await h.browser.close(); }

  /* ---- U: the upgrade list ---- */
  const STEPS = `UPGRADES.push(
    { name: "test step 2: a new header", run: async () => { const [v] = await getRanges(["Tape!Z1"]); return (v[0] || [])[0] === "New column" ? [] : [{ range: "Tape!Z1", values: [["New column"]] }]; } },
    { name: "test step 3: copy the weight of day 1", moves: true, run: async () => { const [a, b] = await getRanges(["Daily!I6", "Daily!BZ6"]); const w = (a[0] || [])[0] || ""; return (b[0] || [])[0] === w ? [] : [{ range: "Daily!BZ6", values: [[w]] }]; } })`;
  const openU = async lv => { let S;
    const h = await open({ fast: true, token: true, hash: "#today", now: "2026-12-16T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { D.daily[0][8] = "80.5"; S = Y.fake(D); if (lv > 1) { if (!S.tabs["App settings"]) S.batch([{ addSheet: { properties: { title: "App settings", gridProperties: { rowCount: 300, columnCount: 5 } } } }]); S.write([{ range: "'App settings'!E2", values: [[String(lv)]] }]); } }, route: (page, ctx) => S.route(ctx) });
    await wait(h, 3500); return { h, S }; };
  const state = S => JSON.stringify([S.get("Tape!Z1:Z1"), S.get("Daily!BZ6:CA6"), S.get("Daily!I6:I6"), S.get("'App settings'!E2:E2"), S.get("Log!A5:J12")]);
  let clean;
  { const { h, S } = await openU(1);
    check("U setup: the sheet is at layout 1 and the app has no steps", (S.get("'App settings'!E2:E2")[0] || [])[0] == "1" && (await h.ev("LV()")) === 1, S.get("'App settings'!E2:E2"));
    await h.ev(STEPS); const bak = S.backups.length, log0 = JSON.stringify(S.get("Log!A5:J12"));
    const r = await h.ev("runUpgrades()"); await wait(h, 500);
    check("U both steps ran in order and the sheet says layout 3", r === "done" && (S.get("Tape!Z1:Z1")[0] || [])[0] === "New column" && (S.get("Daily!BZ6:CA6")[0] || [])[0] === "80.5" && (S.get("'App settings'!E2:E2")[0] || [])[0] == "3", [r, state(S).slice(0, 120)]);
    check("U a backup copy was made before the step that moves data, and only that step", S.backups.length === bak + 1, [bak, S.backups.length]);
    check("U the copy holds the sheet as it was before that step", (((S.backups[0].tabs.Daily || {}).v[5]) || [])[77] == null || (((S.backups[0].tabs.Daily || {}).v[5]) || [])[77] === "", ((S.backups[0].tabs.Daily || {}).v[5] || []).slice(76, 80));
    check("U no logged value changed", JSON.stringify(S.get("Log!A5:J12")) === log0);
    clean = state(S);
    const calls = S.calls.length; const r2 = await h.ev("runUpgrades()"); await wait(h, 300);
    check("U a second run does nothing", r2 === "none" && S.calls.length === calls, [r2, S.calls.length - calls]);
    await h.browser.close(); }

  // every write request of the upgrade fails once: "abort" = never reached Google, "lost" = applied but the answer is lost
  for (const how of ["abort", "lost"]) { let bad = [];
    for (let k = 0; k < 4; k++) { const { h, S } = await openU(1); await h.ev(STEPS);
      let n = 0, hit = false; S.fail = q => q.method !== "GET" && n++ === k ? (hit = true, how) : undefined;
      await h.ev("runUpgrades().catch(() => 'failed')"); await wait(h, 300);
      const mid = S.get("'App settings'!E2:E2"), half = (mid[0] || [])[0] == "3" && (S.get("Daily!BZ6:CA6")[0] || [])[0] !== "80.5";
      S.fail = null; await h.ev("loadSettingsTab()"); await wait(h, 300); await h.ev("runUpgrades().catch(() => 'failed')"); await wait(h, 800);
      if (!hit) { await h.browser.close(); break; }
      if (state(S) !== clean || half) bad.push([k, mid, state(S).slice(0, 160)]);
      await h.browser.close(); }
    check(`U a request that is ${how === "abort" ? "dropped" : "applied with a lost answer"}, at each place in turn: the next run ends with the same sheet as a clean run`, !bad.length, bad); }

  { const { h, S } = await openU(1); await h.ev(STEPS);
    S.fail = q => q.method === "POST" && /\/copy$/.test(q.path) ? 500 : undefined;
    const r = await h.ev("runUpgrades().catch(e => 'failed')"); await wait(h, 300);
    check("U when the backup copy fails, the step that moves data does not run and the number stays at 2", (S.get("'App settings'!E2:E2")[0] || [])[0] == "2" && !(S.get("Daily!BZ6:CA6")[0] || [])[0], [r, S.get("'App settings'!E2:E2"), S.get("Daily!BZ6:CA6")]);
    await h.browser.close(); }

  { const { h, S } = await openU(5); await h.ev(STEPS);
    const calls = S.calls.filter(c => c.method !== "GET").length; const r = await h.ev("runUpgrades()");
    check("U a sheet with a higher number than the app: no step runs", r === "none" && S.calls.filter(c => c.method !== "GET").length === calls && (S.get("'App settings'!E2:E2")[0] || [])[0] == "5" && !(S.get("Tape!Z1:Z1")[0] || [])[0], [r, S.get("'App settings'!E2:E2")]);
    await h.browser.close(); }

  { const { h, S } = await openU(1); await h.ev(STEPS);
    let hold; S.fail = q => { if (q.method === "POST" && /values:batchUpdate$/.test(q.path) && JSON.stringify(q.body).includes("typed-during")) hold = (S.get("'App settings'!E2:E2")[0] || [])[0]; };
    await h.ev(`(runUpgrades(), enqueue([{ range: "Daily!BZ30", values: [["typed-during"]] }]))`); await wait(h, 2500);
    await h.ev("runUpgrades().catch(() => 0)"); await wait(h, 800);
    check("U a change typed while the sheet is below the app's layout is sent after the steps, in the new layout", hold == "3" && (S.get("Daily!BZ30:BZ30")[0] || [])[0] === "typed-during" && (S.get("'App settings'!E2:E2")[0] || [])[0] == "3", [hold, S.get("Daily!BZ30:BZ30"), S.get("'App settings'!E2:E2")]);
    check("U no page errors", !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close(); }

  /* ---- R: review findings (22 Dec), each failed first ---- */
  { let S;   // R1: "Send again" while a lifter's sheet is open (coach view) must not lose the parked change
    const h = await open({ fast: true, token: true, hash: "#today", now: "2026-12-16T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
    h.page.on("dialog", d => d.accept().catch(() => {}));
    await wait(h, 3000);
    S.fail = q => q.method === "POST" && /values:batchUpdate$/.test(q.path) && JSON.stringify(q.body).includes("REFUSED-NOTE") ? 400 : undefined;
    await h.ev(`enqueue([{ range: "Daily!BZ20", values: [["REFUSED-NOTE"]] }])`); await wait(h, 1500);
    await tap(h, "#banner [data-act=drop]"); await wait(h, 800); S.fail = null;
    check("R4 the parked row gives the reason Google gave, in a sentence", /Google's answer: HTTP 400/.test(await h.page.evaluate(() => { location.hash = "#me/app"; return new Promise(r => setTimeout(() => r(document.getElementById("view").innerText.replace(/\s+/g, " ")), 600)); })));
    await h.ev(`ls.set("gl.cview", { id: "x", name: "Lifter", who: "Lifter", at: Date.now() })`); await h.ev("render()"); await wait(h, 400);
    const shown = await tap(h, "[data-act=parksend]"); await wait(h, 800);
    await h.ev(`ls.del("gl.cview")`); await wait(h, 200);
    check("R1 in coach view the parked change is not lost", (await h.ev("parked().length")) + (await h.ev("queue.length")) >= 1 || (S.get("Daily!BZ20:BZ20")[0] || [])[0] === "REFUSED-NOTE", [shown, await h.ev("parked().length"), await h.ev("queue.length")]);
    // R2: sign out and clear must name the parked change before it deletes it
    let asked = ""; await h.page.evaluate(() => { window.__c = []; const c = window.confirm; window.confirm = m => { window.__c.push(m); return false; }; });
    await h.ev("signOutAll()"); await wait(h, 800);
    asked = ((await h.page.evaluate(() => window.__c)) || []).join(" | ");
    check("R2 'Sign out and clear' asks before it deletes a parked change", /parked/i.test(asked) && (await h.ev(`(ls.get("gl.parked", []) || []).length`)) === 1, asked);
    await h.browser.close(); }

  { let S; const plan = [["Week", "Day", "Session", "Exercise", "Sets", "Reps", "RIR", "Rest", "Group"]];   // R3: a change made in a NEW block must not go into the rows of a copy that holds the OLD block
    for (let w = 1; w <= 4; w++) for (const [d, n] of [["D1", "Upper"], ["D2", "Lower"]]) for (const e of ["Bench press", "Lat pulldown", "Leg press"]) plan.push([String(w), d, n, e, "3", "8-10", "2", "120 s", ""]);
    const h = await open({ fast: true, token: true, hash: "#plan/build", now: "2026-12-16T09:00:00",
      mut: D => { D.log[0][7] = "50"; D.log[0][8] = "9"; D.log[0][9] = "1"; S = Y.fake(D); S.clock = "2026-12-16T09:00:05Z"; S.batch([{ addSheet: { properties: { title: "Next block" } } }]); S.write([{ range: "'Next block'!A1:I" + plan.length, values: plan }]); }, route: (page, ctx) => S.route(ctx) });
    const said = []; h.page.on("dialog", d => { said.push(d.message()); d.accept().catch(() => {}); });
    await wait(h, 3000); await h.ev("nbCheck()"); await wait(h, 1500);
    await h.ev("nb.date = nbFirstDay(); nbGo()"); await wait(h, 4500);
    S.gone = true;
    await h.ev(`enqueue([{ range: "Log!H5:J5", values: [["60", "5", "0"]] }])`); await wait(h, 800);   // a set of the NEW block, typed after the sheet was lost
    await h.ev("refresh(true).catch(() => {})"); await wait(h, 2500);
    await tap(h, "#banner [data-act=bakpick]"); await wait(h, 1500);
    await tap(h, "#banner [data-act=bakuse]"); await wait(h, 5000);
    const row = (S.get("Log!H5:J5")[0] || []).join(",");
    check("R3 setup: the restored sheet holds the old block", (await h.ev("settings.sheetId")) === "restored1" && (S.get("Log!C5:C5")[0] || [])[0] !== "Bench press", [await h.ev("settings.sheetId"), S.get("Log!C5:C5")]);
    check("R3 the old block's logged set is not written over", row === "50,9,1", row);
    check("R3 the change is parked, not deleted, and the message says so", (await h.ev("parkedHere().length")) === 1 && (await h.ev("queue.length")) === 0 && /another block/i.test(said.at(-1)), [await h.ev("parkedHere().length"), await h.ev("queue.length"), said]);
    check("R3 the phone no longer says a block is archived that the restored sheet does not hold", !(await h.ev("settings.lastBlock")), await h.ev("JSON.stringify(settings.lastBlock || null)"));
    // R7: "Send again" for a change of another block asks first; with No the sheet and the parked change stay as they are
    await h.page.evaluate(() => { location.hash = "#me/app"; window.__q = []; window.__yes = false; window.confirm = m => { window.__q.push(m); return window.__yes; }; }); await wait(h, 800);
    await tap(h, "[data-act=parksend]"); await wait(h, 1500);
    const q7 = await h.page.evaluate(() => window.__q), no7 = (S.get("Log!H5:J5")[0] || []).join(",");
    check("R7 'Send again' of a change from another block asks, and No leaves the old block's set", q7.length === 1 && /Week 1/.test(q7[0]) && no7 === "50,9,1" && (await h.ev("parkedHere().length")) === 1, [q7, no7]);
    await h.page.evaluate(() => { window.__yes = true; }); await tap(h, "[data-act=parksend]"); await wait(h, 2500);
    check("R7 with Yes its exercise is not in the plan of that sheet, so it is parked again and the old set stays", (S.get("Log!H5:J5")[0] || []).join(",") === "50,9,1" && (await h.ev("parkedHere().length")) === 1 && (await h.ev("queue.length")) === 0 && /made for your old plan/.test(await banner(h)), [S.get("Log!H5:J5"), await h.ev("queue.length"), await banner(h)]);
    check("R3 no page errors", !h.errs.length, h.errs.slice(0, 3));
    await h.browser.close(); }

  { let S; const said = []; let yes = false;   // R8: "Send again" must not replace newer sets of the same row with no question
    const h = await open({ fast: true, token: true, hash: "#today", now: "2026-12-16T09:00:00", ls: { "gl.practiceAsked": 1 }, mut: D => { S = Y.fake(D); }, route: (page, ctx) => S.route(ctx) });
    h.page.on("dialog", d => { said.push(d.message()); (yes ? d.accept() : d.dismiss()).catch(() => {}); });
    await wait(h, 3000);
    const old = ["40", "5", "1", "", "", "", "", "", "", "", ""], put = v => h.ev(`enqueue([{ range: "Log!H5:R5", values: [${JSON.stringify(v)}] }])`), row = () => (S.get("Log!H5:R5")[0] || []).map(String).join(",").replace(/,+$/, "");
    await h.ev(`parkAdd(parkOf([{ data: [{ range: "Log!H5:R5", values: [${JSON.stringify(old)}] }], k: {} }], settings.sheetId, "refused"))`);
    await put(["45", "10", "2", "11", "2", "12", "2", "", "", "", ""]); await wait(h, 1500);
    await h.page.evaluate(() => { location.hash = "#me/app"; }); await wait(h, 800);
    await tap(h, "[data-act=parksend]"); await wait(h, 1500);
    check("R8 'Send again' over newer sets asks with both values; No keeps the newer sets and the parked change", said.length === 1 && /45, 10, 2, 11, 2, 12, 2/.test(said[0]) && /40, 5, 1/.test(said[0]) && row() === "45,10,2,11,2,12,2" && (await h.ev("parkedHere().length")) === 1, [said, row()]);
    S.fail = () => "abort"; await tap(h, "[data-act=parksend]"); await wait(h, 1500);
    check("R8 with no signal it asks too, and says that it cannot check", said.length === 2 && /cannot check now/.test(said[1]) && (await h.ev("parkedHere().length")) === 1, said[1]);
    S.fail = null; yes = true; await tap(h, "[data-act=parksend]"); await wait(h, 2500);
    check("R8 Yes sends the change", said.length === 3 && row() === "40,5,1" && (await h.ev("parkedHere().length")) === 0, [said.length, row()]);
    // the exercise moved to another row, its old row is empty: the check of the old cells proves nothing, so it goes only to empty cells
    yes = false; await h.ev(`parkAdd(parkOf([{ data: [{ range: "Log!H5:R5", values: [${JSON.stringify(old)}] }], k: { "Log!5": keyJoin(D.log[0].slice(0, 3)) } }], settings.sheetId, "refused"))`);
    { const A = S.get("Log!A5:F5")[0], B = S.get("Log!A9:F9")[0], none = Array(11).fill("");
      S.write([{ range: "Log!A5:F5", values: [B] }, { range: "Log!A9:F9", values: [A] }, { range: "Log!H5:R5", values: [none] }, { range: "Log!H9:R9", values: [["45", "10", "2", "11", "2", "12", "2", "", "", "", ""]] }]); }
    await h.ev("refresh(true)"); await wait(h, 2500); await tap(h, "[data-act=parksend]"); await wait(h, 1500);
    check("R9 'Send again' when the exercise is on another row now: its newer sets stay, the change stays parked, and the app says it", said.length === 3 && /Nothing was replaced/.test(await banner(h)) && (S.get("Log!H9:R9")[0] || []).map(String).join(",").replace(/,+$/, "") === "45,10,2,11,2,12,2" && (await h.ev("parkedHere().length")) === 1, [said.slice(3), S.get("Log!H9:R9")]);
    await h.browser.close(); }

  { const { h, S } = await openU(1);   // R5: the app opens on an unchanged sheet (no settings read): the steps still run
    await h.page.evaluate(() => { const k = "__steps"; localStorage.setItem(k, "1"); });
    await h.ev(STEPS); await h.ev("sheetLayoutV = 1; refresh(false, true)"); await wait(h, 2500);
    check("R5 on an open with an unchanged sheet, the missing steps run", (S.get("'App settings'!E2:E2")[0] || [])[0] == "3", S.get("'App settings'!E2:E2"));
    check("R6 a block archived now records the sheet's layout number, not only the app's", (await h.ev("(nbFinish({ n: 9, at: '2026-12-16', tops: {}, oldStart: '2026-09-01' }), settings.blocks[9].lv)")) === 3, await h.ev("JSON.stringify(settings.blocks[9])"));
    await h.browser.close(); }
  process.exit(process.exitCode || 0);
})();
