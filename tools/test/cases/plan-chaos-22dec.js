/* Plan, block and import hunt (22 Dec): people who do odd things with their plan.
   1. Plan files: CSV, TSV, semicolon CSV and .ods plans; one tab per week; a Week column; Monday..Saturday day names with a
      Rest row; a header below row 15; "3 sets of 10"; sentences, 0, 999999, zero-width spaces, huge names and "82,5kg".
   2. A photo, PDF or program picked as the plan file says what it is.
   3. A plan imported into a block that started long ago starts a new block (it was "set", then Plan showed only rest days).
      Followed through: screen, phone copy, sheet cells, Train, reload, second phone.
   4. Plan › Program › Edit plan: placeholder and invisible names, huge names, autocorrected names get their muscles.
   5. A lift's Rest and Cue boxes are checked like sets, reps and RIR.
   6. Film a demo: a photo or a 2 GB clip is not sent to Drive; a tap during an upload does not start a second one.
   7. Plan › Import after a reload (the picked file is gone) points to Me › Import, not "only for your own Google Sheet".
   8. Plan › Machines: Step and Bar kg take only sane numbers ("-5" made + go down); an old bad step in a sheet is ignored;
      text boxes are cut to 200 letters; a cell over Google's 50,000 limit no longer stops every later save.
   9. Review findings (hq:review): "1,000" is 1000; Home and Gym tabs are not weeks; an extra tab or an empty week tab;
      a "2026" typo in the Week column; "30s" stays a timed hold; UTF-16 text; the .ods picker; a 26 KB .ods bomb;
      a file over 20 MB; Plan › Build in an expired block offers a new block; a phone already stuck on a long cell. */
const fs = require("fs"), path = require("path"), { open, check } = require("../lib.js"), F = require("../friends.js");
const colN = s => s.split("").reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
const ORG = { Log: ["log", 5], Program: ["prog", 5], Daily: ["daily", 6], Targets: ["targets", 1], "Weekly Review": ["review", 7], Library: ["lib", 1] };
// a fake sheet (as in import-new-block.js): reads come from it, writes go into it, tab copies are kept
function sheet(h) {
  const S = { D: null, tabs: ["Log", "Program", "Daily", "Weekly Review", "Targets", "Library"], copies: {} };
  const cut = (v, r0, c0, c1) => (v || []).slice(r0).map(r => (r || []).slice(c0, c1 + 1));
  const read = rg => { const m = rg.match(/^'?([^'!]+)'?!([A-Z]+)(\d+):([A-Z]+)(\d+)$/); if (!m) return []; const [, tab, a, r0, b] = m;
    const bl = tab.match(/^Block \d+ (.+)$/); if (bl) { const c = S.copies[tab]; return c ? cut(c, +r0 - ORG[bl[1]][1], colN(a), colN(b)) : []; }
    if (!ORG[tab]) return []; const [k, org] = ORG[tab]; return cut(S.D[k], +r0 - org, colN(a), colN(b)); };
  const write = d => { const m = d.range.match(/^'?([^'!]+)'?!([A-Z]+)(\d+)/); if (!m || !ORG[m[1]]) return; const [k, org] = ORG[m[1]], v = S.D[k] = S.D[k] || [];
    d.values.forEach((row, i) => { const r = +m[3] - org + i; while (v.length <= r) v.push([]); v[r] = v[r] || []; row.forEach((c, j) => { const cc = colN(m[2]) + j; while (v[r].length <= cc) v[r].push(""); v[r][cc] = String(c ?? ""); }); }); };
  return h.ev("JSON.stringify(D)").then(async j => { S.D = JSON.parse(j);
    await h.page.route(/sheets\.googleapis\.com/, async route => {
      const rq = route.request(), u = new URL(rq.url()), ok = b => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(b) });
      if (rq.method() === "GET") {
        if (/values:batchGet/.test(u.pathname)) return ok({ valueRanges: u.searchParams.getAll("ranges").map(r => ({ values: read(r) })) });
        if (u.searchParams.get("fields")) return ok({ sheets: S.tabs.map((t, i) => ({ properties: { sheetId: i + 1, title: t, gridProperties: { columnCount: 60 } } })) });
        return route.abort();
      }
      const body = JSON.parse(rq.postData() || "{}");
      if (/values:batchUpdate/.test(u.pathname)) { body.data.forEach(write); return ok({}); }
      if (/:batchUpdate$/.test(u.pathname)) { for (const r of body.requests || []) if (r.duplicateSheet) { const t = S.tabs[r.duplicateSheet.sourceSheetId - 1]; S.tabs.push(r.duplicateSheet.newSheetName); if (ORG[t]) S.copies[r.duplicateSheet.newSheetName] = JSON.parse(JSON.stringify(S.D[ORG[t][0]] || [])); } return ok({}); }
      return ok({});
    });
    return S; });
}
const FIX = path.join(__dirname, "..", "fixtures");
const file = (h, name, bytes) => h.ev(`(async () => { histMsg = ""; imp = null; await importHistory(new File([Uint8Array.from(atob("${Buffer.from(bytes).toString("base64")}"), c => c.charCodeAt(0))], ${JSON.stringify(name)})); await new Promise(r => setTimeout(r, 300));
  return JSON.stringify({ msg: histMsg, hash: location.hash, s: imp && imp.plan ? imp.plan.weeks[0].sessions.map(s => [s.name, s.ex.map(x => [x.name, x.sets, x.reps, x.rir, x.start || 0])]) : null,
    weeks: imp && imp.plan ? imp.plan.weeks.map(W => [W.deload, W.sessions.map(s => s.ex.map(x => x.name + " " + x.sets).join(", ")).join(" | ")]) : null }); })()`).then(JSON.parse);
const fx = n => fs.readFileSync(path.join(FIX, n));
const view = h => h.page.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
const has = (h, a) => h.page.evaluate(a => !!document.querySelector(`[data-act=${a}]`), a);
const click = (h, a) => h.page.evaluate(a => { const b = document.querySelector(`[data-act=${a}]`); if (b) b.click(); }, a);
const wipeLog = h => h.ev(`(() => { D.log = (D.log || []).map(r => (r || []).slice(0, 6)); ls.set("gl.cache", D); digest(); })()`);
const p = F.PROFILES.find(x => x.name === "new-friend");
(async () => {
  // ---------- 1 + 2. plan files ----------
  let h = await open(Object.assign({}, p.opt, { now: "2026-12-22T10:00:00", hash: "#me" }));
  await F.onboard(h, {}); await wipeLog(h);
  for (const [nm, txt] of [["plan.csv", "Day,Exercise,Sets,Reps\nPush,Bench press,3,6-8\n,Cable fly,3,12\nPull,Barbell row,3,8\n"],
    ["plan.tsv", "Day\tExercise\tSets\tReps\nPush\tBench press\t3\t6-8\nPull\tBarbell row\t3\t8\n"], ["plan semicolon.csv", "Day;Exercise;Sets;Reps\nPush;Bench press;3;6-8\nPull;Barbell row;3;8\n"]]) {
    const r = await file(h, nm, Buffer.from(txt));
    check(`${nm}: a plan file opens the plan review`, r.hash === "#plan/import" && r.s && r.s.length === 2 && r.s[0][1][0][0] === "Bench press", r);
  }
  const ods = await file(h, "plan.ods", fx("plan.ods"));
  check(".ods: read on the phone, merged day cell kept, comma weight 82,5 kg read", ods.s && ods.s[0][0] === "Push" && ods.s[0][1].length === 2 && ods.s[0][1][0][4] === 82.5 && ods.s[1][1][0][4] === 60.5, ods);
  const tpw = await file(h, "plan-tab-per-week.xlsx", fx("plan-tab-per-week.xlsx"));
  const pt = (tabs) => h.ev(`JSON.stringify((p => p && { n: p.weeks.length, w1: p.weeks[0].sessions.map(s => s.name + ":" + s.ex.map(x => x.name + (x.start ? "@" + x.start : "")).join(",")) , w3: p.weeks[2] && p.weeks[2].sessions.map(s => s.ex.map(x => x.name + (x.start ? "@" + x.start : "")).join(",")) })(planFromTabs(${JSON.stringify(tabs)}.map(t => Object.assign(t, { map: { Day: "wo", Week: "skip", Exercise: "ex", Sets: "set", Reps: "reps", Weight: "w" } })))))`).then(JSON.parse);
  const H4 = ["Day", "Exercise", "Sets", "Reps", "Weight"], tab = (name, ...rows) => ({ name, rows: [H4, ...rows] });
  const hg = await pt([tab("Home", ["Day 1", "Home press", "3", "8", ""], ["Day 2", "Home row", "3", "8", ""]), tab("Gym", ["Day 1", "Gym press", "3", "8", ""], ["Day 2", "Gym row", "3", "8", ""])]);
  check("Home and Gym tabs with the same day names are not 2 weeks", hg && hg.n === 9 && hg.w1.length === 4, hg);
  const wu = await pt([tab("Week 1", ["Day 1", "Bench press", "3", "8", "60kg"]), tab("Week 2", ["Day 1", "Bench press", "3", "8", "62.5kg"]), tab("Warm-up", ["Day 1", "Band pull-apart", "2", "15", ""])]);
  check("Week 1, Week 2 and a Warm-up tab: 2 weeks of 1 day", wu && wu.n === 2 && wu.w1.length === 1, wu);
  const bw = await pt([tab("Week 1", ["Day 1", "Bench press", "3", "8", "60kg"]), tab("Week 2"), tab("Week 3", ["Day 1", "Bench press", "3", "8", "1,000kg"])]);
  check("an empty Week 2 tab keeps Week 3 in week 3; \"1,000kg\" is 1000 kg", bw && bw.n === 3 && /@1000$/.test(bw.w1[0]), bw);
  const ty = JSON.parse(await h.ev(`JSON.stringify(planFromTabs([{ name: "P", rows: [["Week", "Day", "Exercise", "Sets", "Reps"], ["1", "Mon", "Squat", "3", "5"], ["2026", "Mon", "Squat", "3", "5"], ["2", "Mon", "Squat", "3", "5"], ["", "", "Plank", "3", "30s"]], map: { Day: "wo", Exercise: "ex", Sets: "set", Reps: "reps" } }]).weeks.map(W => W.sessions[0].ex.map(x => x.name + " " + x.reps).join(",")))`));
  check('a "2026" typo in the Week column makes no extra weeks; "30s" stays 30s', ty.length === 2 && ty[1] === "Squat 5,Plank 30s", ty);
  check("one tab per week: 3 days, not 12", tpw.s && tpw.s.length === 3, tpw.s && tpw.s.map(s => s[0]));
  check("one tab per week: 4 weeks, the light last week is a deload", tpw.weeks && tpw.weeks.length === 4 && tpw.weeks[3][0] === true && /Bench press 1/.test(tpw.weeks[3][1]), tpw.weeks);
  check("one tab per week: newest week's weight is the start load", tpw.s && tpw.s[0][1][0][4] === 70, tpw.s && tpw.s[0][1][0]);
  const wkc = await file(h, "plan-week-column.xlsx", fx("plan-week-column.xlsx"));
  check("Week column: each day has its 2 lifts once, over 4 weeks", wkc.s && wkc.s.length === 2 && wkc.s.every(s => s[1].length === 2) && wkc.weeks.length === 4, wkc);
  const wdn = await file(h, "plan-weekday-names.xlsx", fx("plan-weekday-names.xlsx"));
  check("Monday..Saturday day names and a header on row 19 are read", wdn.s && wdn.s.length === 5, wdn.msg || (wdn.s && wdn.s.map(s => s[0])));
  check("a Rest row is not a lift and not a training day", wdn.s && !wdn.s.some(s => s[0] === "Wednesday" || s[1].some(x => /^rest$/i.test(x[0]))));
  check('"3 sets of 10" is 3 sets of 10 reps', wdn.s && wdn.s[0][1][0][1] === 3 && wdn.s[0][1][0][2] === "10", wdn.s && wdn.s[0]);
  // what people type into the cells of a plan file
  // (read by planFromTabs, the reader every plan file and plan tab goes through)
  const ODD = [["Day", "Exercise", "Sets", "Reps", "RIR", "Week 1", "Week 2"], ["A", "\u200b", "3", "8", "", "", ""], ["A", "\u202eBench press\u202c", "I'm not sure, maybe 3?", "about 8 or so", "2", "60kg", "82,5kg"],
    ["A", "Leg press", "0", "0", "9", "", ""], ["A", "Leg curl", "-2", "999999", "-1", "", ""], ["A", "Calf raise", "2147483648", "AMRAP", "", "", ""], ["A", "N/A", "3", "8", "", "", ""], ["A", "x".repeat(60000), "3", "8", "", "", ""]];
  const ex = JSON.parse(await h.ev(`JSON.stringify((planFromTabs([{ name: "Plan", rows: ${JSON.stringify(ODD)}, map: { Day: "wo", Exercise: "ex", Sets: "set", Reps: "reps", RIR: "rir" } }]) || { weeks: [{ sessions: [{ ex: [] }] }] }).weeks[0].sessions[0].ex.map(x => [x.name, x.sets, x.reps, x.rir, x.start || 0]))`));
  check("zero-width space row is not a lift; text-direction marks are dropped", ex.length && ex[0][0] === "Bench press", ex.map(x => x[0].slice(0, 20)));
  check("a sentence in Sets gives its number (3), and in Reps its number (8)", ex[0] && ex[0][1] === 3 && ex[0][2] === "8", ex[0]);
  check('"82,5kg" in the newest week is the start load', ex[0] && ex[0][4] === 82.5, ex[0]);
  check("0 reps and 999999 reps become 8-12; RIR 9 and -1 become 1-2; AMRAP kept", ex[1] && ex[1][2] === "8-12" && ex[1][3] === "1-2" && ex[2][2] === "8-12" && ex[2][3] === "1-2" && ex[3][2] === "AMRAP", ex.slice(1, 4));
  check("2147483648 sets is capped at 5", ex[3] && ex[3][1] === 5, ex[3]);
  check('"N/A" is not a lift; a 60,000-letter name is cut to 80', !ex.some(x => x[0] === "N/A") && ex.length === 5 && ex[4][0].length === 80, ex.map(x => x[0].length));
  for (const [nm, bytes, kind] of [["plan.jpg", [0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0], "photo"], ["screenshot.csv", [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0], "photo"], ["plan.pdf", [...Buffer.from("%PDF-1.7\n"), 0, 1], "PDF"], ["plan.xlsx", [0x4d, 0x5a, 0x90, 0, 3, 0], "program"]]) {
    const r = await file(h, nm, Buffer.from(bytes));
    check(`${nm}: says it is a ${kind}, not "no rows"`, r.msg.includes(`a ${kind}, not a spreadsheet`) && !r.s, r.msg);
  }

  const u16 = await file(h, "plan.txt", Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("Day\tExercise\tSets\tReps\r\nPush\tBench press\t3\t8\r\n", "utf16le")]));
  check("Excel Unicode Text (UTF-16) plan is read", u16.s && u16.s[0][1][0][0] === "Bench press", u16.msg);
  check("the Me › Import picker lets an .ods file be picked", await h.page.evaluate(() => /\.ods/.test(document.getElementById("histFile")?.accept || "")) || await h.ev("location.hash = '#me'; new Promise(r => setTimeout(() => r(/\\.ods/.test(document.getElementById('histFile')?.accept || '')), 500))"));
  const bombXml = '<?xml version="1.0"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"><office:body><office:spreadsheet>' +
    '<table:table table:name="T">' + '<table:table-row table:number-rows-repeated="1000"><table:table-cell table:number-columns-repeated="100" office:value-type="string"><text:p>x</text:p></table:table-cell></table:table-row>'.repeat(5) + '</table:table>'.repeat(1).repeat(1) + ('<table:table table:name="T">' + '<table:table-row table:number-rows-repeated="1000"><table:table-cell table:number-columns-repeated="100" office:value-type="string"><text:p>x</text:p></table:table-cell></table:table-row>'.repeat(5) + '</table:table>').repeat(2999) + '</office:spreadsheet></office:body></office:document-content>';
  const t0 = Date.now(), bomb = await h.ev(`(async () => { const ff = await loadFflate(), z = ff.zipSync({ mimetype: ff.strToU8("application/vnd.oasis.opendocument.spreadsheet"), "content.xml": ff.strToU8(${JSON.stringify(bombXml)}) });
    const t = await xlsxTabs(new File([z], "bomb.ods")); return JSON.stringify({ kb: Math.round(z.length / 1024), tabs: t.length, cells: t.reduce((a, x) => a + x.rows.reduce((b, r) => b + r.length, 0), 0) }); })()`).then(JSON.parse);
  check("a small .ods of 3,000 tables of repeats is capped (no crash)", bomb.tabs <= 50 && bomb.cells <= 200000 && Date.now() - t0 < 30000, Object.assign(bomb, { ms: Date.now() - t0 }));
  const huge = await h.ev(`(async () => { histMsg = ""; const f = new File([new Uint8Array(8)], "backup.xlsx"); Object.defineProperty(f, "size", { value: 25e6 }); await importHistory(f); return histMsg; })()`);
  check("a 25 MB file is refused with its size", /That file is 25 MB/.test(huge), huge);
  await h.browser.close();
  // ---------- 3. import into a block that started 11 weeks ago, nothing logged ----------
  h = await open(Object.assign({}, p.opt, { now: "2027-03-03T10:00:00", hash: "#me" }));
  await F.onboard(h, {}); await wipeLog(h);
  const S = await sheet(h);
  const r3 = await file(h, "plan.csv", Buffer.from("Day,Exercise,Sets,Reps\nPush,Bench press,3,6-8\nPull,Barbell row,3,8\nLegs,Back squat,3,5\n"));
  check("old block start: plan review opens", !!r3.s);
  const v3 = await view(h);
  check("old block start: no plain Use this plan (its weeks would already be over)", !(await has(h, "impuse")), v3.slice(-300));
  check("old block start: says why and offers a new block", /Your block started on Mon 14 Dec, so this plan starts a new block/.test(v3) && await has(h, "impnb"));
  await click(h, "impnb"); await h.page.waitForTimeout(1500);
  await h.ev("nb.date = '2027-03-08'; render()"); await h.page.waitForTimeout(300);
  await click(h, "nbgo"); await h.page.waitForTimeout(3000);
  const t3 = JSON.parse(await h.ev(`JSON.stringify({ start: isoDay(start), mon: planFor(new Date(2027, 2, 8)), tue: planFor(new Date(2027, 2, 9)), wk: maxWeek(), ls: (ls.get("gl.cache") || {}).prog.filter(r => r && r[3]).map(r => r[3]) })`));
  check("screen: new block set, week 1 starts Mon 8 Mar, first session Tue 9 Mar", /is set/.test(await view(h)) && t3.start === "2027-03-08" && t3.mon && t3.mon.week === 1 && t3.tue && t3.tue.code === "D1", t3);
  check("phone copy holds the new plan", t3.ls.join() === "Bench press,Barbell row,Back squat", t3.ls);
  const tr = (S.D.targets || []).find(r => r && String(r[0]).startsWith("Week 1 start"));
  check("sheet: Week 1 start and the plan's 3 lifts are in the sheet", tr && tr[1] === "2027-03-08" && (S.D.prog || []).filter(r => r && r[3]).map(r => r[3]).join() === "Bench press,Barbell row,Back squat", tr);
  check("sheet: old block kept in Block 1 tabs", S.tabs.includes("Block 1 Log"));
  check("Plan › Build after it: a fresh block, Use as my plan is back", await h.ev("blockWeekNow()") <= 1);
  await h.page.clock.setFixedTime(new Date("2027-03-09T10:00:00")); await h.page.reload(); await h.page.waitForTimeout(1500);
  await h.ev("location.hash = '#train'"); await h.page.waitForTimeout(900);
  check("after a reload on Tue 9 Mar: Train opens on Bench press, week 1 day 1", /Bench press/.test(await view(h)) && await h.ev("JSON.stringify(planFor(today0()))") === '{"week":1,"code":"D1"}', (await view(h)).slice(0, 120));
  await h.browser.close();
  // Plan › Build in an expired block with nothing logged: the new-block button, not a Use button that can only fail
  h = await open(Object.assign({}, p.opt, { now: "2027-03-03T10:00:00", hash: "#me" }));
  await F.onboard(h, {}); await wipeLog(h); await sheet(h);
  await h.ev("location.hash = '#plan/build'"); await h.page.waitForTimeout(600);
  await h.page.evaluate(() => document.querySelector("[data-act=pbbuild]").click()); await h.page.waitForTimeout(1200);
  check("Build starts on the 3 days a week the person trains (not 6)", await h.ev("pb.plan.weeks[0].sessions.length") === 3, await h.ev("pb.plan.weeks[0].sessions.length"));
  check("Build in an expired block: no Use as my plan, a new-block button and the reason", !(await has(h, "pbuse")) && await has(h, "pbnb") && /so this block's weeks would already be over/.test(await view(h)));
  await click(h, "pbnb"); await h.page.waitForTimeout(1500);
  check("Build's new-block button opens the Start the next block card", await has(h, "nbgo"));
  await h.browser.close();
  // a second phone reads the same sheet
  const sheetD = S.D;
  h = await open(Object.assign({}, p.opt, { now: "2027-03-09T10:00:00", hash: "#train", mut: D => Object.assign(D, JSON.parse(JSON.stringify(sheetD))), settings: Object.assign({}, p.opt.settings || {}, { wdays: [1, 3, 5], days: 3, planDays: 3 }) }));
  await h.page.waitForTimeout(800);
  check("second phone: week 1, Train shows Bench press", await h.ev("planFor(today0()).week") === 1 && /Bench press/.test(await view(h)), (await view(h)).slice(0, 120));
  await h.browser.close();

  // ---------- 4 + 5. Edit plan names, Rest and Cue ----------
  h = await open(Object.assign({}, p.opt, { now: "2026-12-22T10:00:00", hash: "#plan/program" }));
  await F.onboard(h, {}); await wipeLog(h);
  const S4 = await sheet(h);
  await h.ev(`(async () => { await writePlan(planFromTabs([{ name: "Plan", rows: [["Day","Exercise","Sets","Reps"],["Push","Bench press","3","6-8"],["Pull","Barbell row","3","6-8"],["Legs","Back squat","3","5"]], map: { Day: "wo", Exercise: "ex", Sets: "set", Reps: "reps" } }])); })()`);
  await h.ev("openPlanEditor()"); await h.page.waitForTimeout(300);
  const add = async n => { await h.ev("ped.pick = { s: 0, x: null }; drawPlanEditor()"); await h.page.evaluate(n => { document.getElementById("pedIn").value = n; document.querySelector("[data-ped=ok]").click(); }, n); return h.ev("ped.err"); };
  const e1 = await add("none"), e2 = await add("N/A");
  check('"none" and "N/A" are refused as exercise names, with a reason', /Type the name of an exercise/.test(e1) && /Type the name/.test(e2), e1);
  await add("\u200b"); await add("Lat pull down"); await add("  Leg   press \n"); await add("y".repeat(70000));
  const names = JSON.parse(await h.ev("JSON.stringify(ped.sessions[0].ex.map(x => x.name))"));
  check("zero-width name ignored, spaces tidied, 70,000 letters cut to 80", names.join("|") === "Bench press|Lat pull down|Leg press|" + "y".repeat(80), names.map(n => n.slice(0, 20)));
  await click(h, "pedsave"); await h.page.waitForTimeout(2500);
  const row = n => (S4.D.prog || []).find(r => r && r[3] === n) || [];
  check("sheet: autocorrected names still count for muscles", row("Lat pull down").slice(20).some(Boolean) && row("Leg press").slice(20).some(Boolean), [row("Lat pull down").slice(17, 30), row("Leg press").slice(17, 30)]);
  check("sheet: no cell longer than 80 letters in Program", (S4.D.prog || []).every(r => (r || []).every(c => String(c).length <= 80)));
  // a lift's Rest and Cue
  await h.ev("location.hash = '#plan/program'"); await h.page.waitForTimeout(400);
  await h.ev("openPlanEdit('D1', 'Bench press')"); await h.page.waitForTimeout(300);
  const pe = async (k, v) => h.page.evaluate(([k, v]) => { const el = document.querySelector(`#planedit [data-pk="${k}"]`); el.value = v; document.querySelector("#planedit [data-act=pesave]").click(); return document.querySelector("#planedit [data-peerr]").textContent; }, [k, v]);
  for (const v of ["99999 min", "-5 s", "forever", "1 hour"]) check(`Rest "${v}" is refused`, /Enter rest as seconds or minutes/.test(await pe(13, v)));
  await h.page.evaluate(() => document.querySelector('#planedit [data-pk="13"]').value = "2 min");
  check("a 501-letter cue is refused", /under 500 letters/.test(await pe(14, "z".repeat(501))));
  const before = S4.D.prog.findIndex(r => r && r[3] === "Bench press");
  await h.page.evaluate(() => document.querySelector('#planedit [data-pk="14"]').value = "Elbows in");
  check("Rest 90 s with a short cue saves", (await pe(13, "90 s")) === "");
  await h.page.waitForTimeout(1500);
  check("sheet: Rest and Cue written", S4.D.prog[before][13] === "90 s" && S4.D.prog[before][14] === "Elbows in", S4.D.prog[before].slice(11, 15));
  // ---------- 6. Film a demo (video files start with an MP4 "ftyp" box, the photo with JPEG bytes) ----------
  const demo = (type, size) => h.ev(`(async () => { window.__up = 0; uploadClip = async () => { window.__up++; await new Promise(r => setTimeout(r, 400)); return "clip1"; };
    let lab = document.getElementById("demotest"); if (!lab) { lab = document.createElement("label"); lab.id = "demotest"; lab.innerHTML = "＋ Film a demo<input type=file data-demofile='Bench press'>"; document.body.append(lab); }
    const inp = lab.querySelector("input"), f = new File([Uint8Array.from(${JSON.stringify(/^video/.test(type) ? [0, 0, 0, 24, 102, 116, 121, 112, 105, 115, 111, 109] : [0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1])})], "clip", { type: ${JSON.stringify(type)} }); Object.defineProperty(f, "size", { value: ${size} });
    const fire = () => { Object.defineProperty(inp, "files", { value: [f], configurable: true }); inp.dispatchEvent(new Event("change", { bubbles: true })); };
    fire(); fire(); fire(); await new Promise(r => setTimeout(r, 900)); return JSON.stringify({ up: window.__up, txt: lab.firstChild.textContent }); })()`).then(JSON.parse);
  const d1 = await demo("image/jpeg", 2e6), d2 = await demo("video/quicktime", 2.1e9), d3 = await demo("video/mp4", 40e6);
  check("demo: a photo is not uploaded and says so", d1.up === 0 && /not a video/.test(d1.txt), d1);
  check("demo: a 2.1 GB clip is not uploaded and says its size", d2.up === 0 && /2100 MB/.test(d2.txt), d2);
  check("demo: a 40 MB clip tapped three times uploads once", d3.up === 1, d3);
  await h.browser.close();
  // ---------- 7. Plan › Import after a reload ----------
  h = await open(Object.assign({}, p.opt, { now: "2026-12-22T10:00:00", hash: "#plan/import" }));
  await h.page.waitForTimeout(500);
  const v7 = await view(h);
  check("Plan › Import after a reload points to Me › Import", /plan file \(\.xlsx, \.ods or \.csv\) in Me › Import/.test(v7) && await h.page.evaluate(() => !!document.querySelector('#view a[href="#me"]')), v7.slice(0, 200));
  await h.browser.close();
  // ---------- 8. Plan › Machines ----------
  const own = F.PROFILES.find(x => x.name === "owner");
  h = await open(Object.assign({}, own.opt, { hash: "#plan/machines", mut: D => { (D.mach = D.mach || [])[40] = ["Old bad machine", "1", "", "-5", "", "", "", "", "", "", "", ""]; } }));
  let big = 0; await h.page.route(/sheets\.googleapis\.com/, route => { const rq = route.request(); if (rq.method() === "GET") return route.abort();
    if ((rq.postData() || "").length > 50100) { big++; return route.fulfill({ status: 400, contentType: "application/json", body: '{"error":{"code":400,"message":"Your input contains more than the maximum of 50000 characters in a single cell."}}' }); }
    h.writes.push(rq.postData()); return route.fulfill({ status: 200, contentType: "application/json", body: "{}" }); });
  await h.page.waitForTimeout(500);
  const pf = (sel, v) => h.page.evaluate(([sel, v]) => { const i = document.querySelector(sel); i.value = v; i.dispatchEvent(new Event("change", { bubbles: true })); }, [sel, v]);
  const nm = await h.page.evaluate(() => document.querySelector("#view [data-pf='3']").closest("[data-prof]").dataset.prof);
  const stepAt = () => h.ev(`JSON.stringify([machOf(${JSON.stringify(nm)}).step, (D.mach[machRow(${JSON.stringify(nm)})] || [])[3] ?? "", document.querySelector("#banner").innerText])`).then(JSON.parse);
  for (const v of ["-5", "2147483648", "NaN", "about 5 kg", "0"]) { await pf("#view [data-pf='3']", v); await h.page.waitForTimeout(200); const st = await stepAt();
    check(`machine Step "${v}" is refused with a reason`, st[1] !== v && /Enter the step as a number/.test(st[2]) && (st[0] == null || st[0] > 0), st); }
  await pf("#view [data-pf='3']", "2,5"); await h.page.waitForTimeout(300);
  check('machine Step "2,5" saves as 2.5', (await stepAt())[0] === 2.5);
  if (await h.page.evaluate(() => !!document.querySelector("#view [data-pf='4']"))) {
    await pf("#view [data-pf='4']", "45 lb"); await h.page.waitForTimeout(300);
    check('machine Bar "45 lb" is refused (the bar is kept in kg)', await h.ev(`(D.mach[machRow(${JSON.stringify(nm)})] || [])[4] ?? ""`) !== "45" && /bar or empty weight in kg/.test(await h.page.evaluate(() => document.querySelector("#banner").innerText)));
  } else check("machine Bar box is on the page", false);
  check("an old step of -5 in the sheet is ignored (+ goes up again)", await h.ev('machOf("Old bad machine").step') === null && await h.ev('stepFor({ plain: "Old bad machine", name: "Old bad machine" }, 50)') > 0);
  await pf("#view [data-mach]", "\u200b" + "Seat 4 ".repeat(9000)); await h.page.waitForTimeout(400);
  check("machine setup text is cut to 200 letters", await h.page.evaluate(() => document.querySelector("#view [data-mach]").value.length) === 200);
  h.writes.length = 0;
  const q = await h.ev(`(async () => { await enqueue([{ range: "Feedback!A2", values: [["x".repeat(60000)]] }]); await enqueue([{ range: "Feedback!A3", values: [["after"]] }]); return queue.length; })()`);
  // a write queued before this fix (saved on the phone, not cut by enqueue) is cut when it is sent
  const stuck = await h.ev(`(async () => { queue.push({ t: 1, data: [{ range: "Feedback!A9", values: [["q".repeat(60000)]] }] }); ls.set("gl.queue", queue); await flush(); return queue.length; })()`);
  check("a phone already stuck on a 60,000-letter cell from before is freed", stuck === 0 && big === 0, { stuck, big });
  check("a 60,000-letter cell is cut to 50,000 and the queue keeps going", q === 0 && big === 0 && h.writes.some(w => /after/.test(w)), { q, big });
  await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
