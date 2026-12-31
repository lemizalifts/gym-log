/* B1: "Start the next block" (Plan > Build). The plan in the "Next block" tab becomes the plan; the old block goes to
   "Block N ..." tabs first. The fake sheet below answers the reads and applies the writes, so the app can read the new block back. */
const { open, check } = require("../lib.js");
const colN = s => s.split("").reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
const ORG = { Log: ["log", 5], Program: ["prog", 5], Daily: ["daily", 6], Targets: ["targets", 1], "Weekly Review": ["review", 7], Machines: ["mach", 2], Library: ["lib", 5], Tape: ["tape", 5] };
function sheet(h, o = {}) {   // o.tabs: extra tab titles, o.next: rows of the Next block tab, o.badCopy: the archive differs, o.failWrite
  const S = { D: null, tabs: ["Log", "Program", "Daily", "Weekly Review", "Tape", "Targets", ...(o.tabs || [])], copies: {}, posts: [] };
  const cut = (v, r0, c0, c1) => (v || []).slice(r0).map(r => (r || []).slice(c0, c1 + 1));
  const read = rg => { const m = rg.match(/^'?([^'!]+)'?!([A-Z]+)(\d+):([A-Z]+)(\d+)$/); if (!m) return []; const [, tab, a, r0, b] = m;
    if (tab === "Next block") return o.next || [];
    const bl = tab.match(/^Block \d+ (.+)$/); if (bl) { const c = S.copies[tab]; if (!c) return []; const [, org] = ORG[bl[1]]; return cut(o.badCopy ? c.slice(0, 3) : c, +r0 - org, colN(a), colN(b)); }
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
      if (/values:batchUpdate/.test(u.pathname)) { if (o.failWrite && (body.data || []).some(d => /^Program!A5/.test(d.range))) return route.abort(); S.posts.push({ kind: "values", body }); body.data.forEach(write); return ok({}); }
      if (/:batchUpdate$/.test(u.pathname)) { S.posts.push({ kind: "sheets", body });
        for (const r of body.requests || []) if (r.duplicateSheet) { const t = S.tabs[r.duplicateSheet.sourceSheetId - 1]; S.tabs.push(r.duplicateSheet.newSheetName); if (ORG[t]) S.copies[r.duplicateSheet.newSheetName] = JSON.parse(JSON.stringify(S.D[ORG[t][0]])); }
        return ok({}); }
      return ok({});
    });
    return S; });
}
const logWeek1 = D => { let n = 0; D.log.forEach(v => { if (v && String(v[0]) === "1" && v[26] && n < 12) { while (v.length < 34) v.push(""); v[7] = "60"; v[8] = "10"; v[9] = "2"; v[10] = "9"; v[11] = "1"; v[29] = "60"; v[30] = "60"; n++; } }); };
const card = h => h.page.evaluate(() => { const c = document.querySelector("#nbcard"), d = c && c.closest("details"); if (d) d.open = true; return c ? { t: (d || c).innerText.replace(/\s+/g, " "), go: !!c.querySelector("[data-act=nbgo]"), off: !!(c.querySelector("[data-act=nbgo]") || {}).disabled, date: (c.querySelector("#nbDays .on") || {}).dataset?.nbd || (c.querySelector("#nbDate") || {}).value || "" } : null; });
const click = (h, a) => h.page.evaluate(a => document.querySelector(`#nbcard [data-act=${a}]`).click(), a);
const wait = (h, ms) => h.page.waitForTimeout(ms);
const NOW = "2027-02-17T09:00:00";   // a Wednesday in week 10 of the seed block
async function nextRows(h) {   // the rows the builder saves to the Next block tab
  return h.ev(`(() => { const p = pbBuild(pbDefaults()); const rows = [["note"], [], ["Week", "Day", "Session", "Exercise", "Sets", "Reps", "RIR", "Rest", "Muscle"]];
    p.weeks.forEach(w => w.sessions.forEach(s => s.ex.forEach(x => rows.push([w.w + (w.deload ? " (deload)" : ""), s.code, s.name, x.name, String(x.sets), String(x.reps), String(x.rir), String(x.rest), x.group])))); return rows; })()`);
}
(async () => {
  // 1. no Next block tab
  let h = await open({ now: NOW, hash: "#plan/build", token: true, mut: logWeek1 }), S = await sheet(h);
  let c = await card(h); check("the builder page has the card", !!c && /Start the next block/.test(c.t), c);
  await click(h, "nbcheck"); await wait(h, 500); c = await card(h);
  check("no tab: it says so and writes nothing", /no "Next block" tab/.test(c.t) && !S.posts.length, c.t.slice(-140));
  const next = await nextRows(h); check("the builder gives a plan to save", next.length > 40, next.length);
  await h.browser.close();

  // 2. the full run
  h = await open({ now: NOW, hash: "#plan/build", token: true, mut: logWeek1, ls: { "gl.mode": { "1|D1": { time: 30 } }, "gl.fin": { "1|D1": 1 }, "gl.rvauto": { "8": { at: 1, got: [["Chest", "ADD"]] } }, "gl.rvsteps": { "8": { sets: 1 } } },
    settings: { deloadW: [5], deloadAt: { 5: "2027-01-11" }, deloadSkip: 7, rvAutoW: 8, rvFocus: { 3: "sleep" }, rvMiss: { "3|D2": "work" } } }); S = await sheet(h, { tabs: ["Next block"], next });
  const before = await h.ev(`JSON.stringify({ start: tgt("Week 1 start"), logged: rows.filter(loggedSets).length, top: setsText(rows.find(loggedSets)), key: mk(rows.find(loggedSets)) })`).then(JSON.parse);
  await click(h, "nbcheck"); await wait(h, 600); c = await card(h);
  check("it reads the tab and shows the plan", c.go && /8 Weeks 6 Sessions \d+ Exercises/i.test(c.t), c.t.slice(0, 260));
  check("the first day is the next Monday", c.date === "2027-02-22", c.date);
  check("it says what is kept and what starts again", /Kept New "Block 1" tabs/i.test(c.t) && /Resets Log, check-ins and measurements/i.test(c.t) && /12 logged exercise rows/.test(await h.page.evaluate(() => document.querySelector("#nbcard details.more").textContent)) && /cannot be undone/i.test(c.t));
  check("nothing is written before the second press", S.posts.length === 0);
  check("three Mondays to pick from", await h.page.evaluate(() => [...document.querySelectorAll("#nbDays [data-nbd]")].map(b => b.dataset.nbd).join()) === "2027-02-22,2027-03-01,2027-03-08");
  await h.page.evaluate(() => document.querySelector('#nbDays [data-nbd="2027-03-01"]').click()); await wait(h, 200); c = await card(h); check("a tap picks another Monday", c.date === "2027-03-01" && !c.off, c.date);
  await h.ev(`nb.date = "2027-02-24"; render()`); await wait(h, 200); c = await card(h);
  check("a day that is not a Monday blocks the button", c.off && /Monday/.test(c.t), c.t.slice(-120));
  await h.page.evaluate(() => document.querySelector('#nbDays [data-nbd="2027-02-22"]').click()); await wait(h, 200);
  await click(h, "nbgo"); await wait(h, 2500); c = await card(h);
  const a = S.posts.find(p => p.kind === "sheets" && p.body.requests.some(r => r.duplicateSheet)), w = S.posts.find(p => p.kind === "values" && p.body.data.some(d => d.range === "Program!A5:AM45"));
  check("the copy is made before the write", S.posts.indexOf(a) >= 0 && S.posts.indexOf(a) < S.posts.indexOf(w));
  const dup = a && a.kind === "sheets" ? a.body.requests.filter(r => r.duplicateSheet).map(r => r.duplicateSheet.newSheetName) : [];
  check("first request: five copy tabs, frozen as values", dup.join("|") === "Block 1 Log|Block 1 Program|Block 1 Daily|Block 1 Weekly Review|Block 1 Tape" && a.body.requests.filter(r => r.copyPaste && r.copyPaste.pasteType === "PASTE_VALUES").length === 5, dup);
  const rg = w && w.kind === "values" ? w.body.data.map(d => d.range) : [];
  check("second request: one write clears the block and puts the plan in", S.posts.filter(p => p.kind === "sheets" && p.body.requests.some(r => r.duplicateSheet)).length === 1 && S.posts.filter(p => p.kind === "values" && p.body.data.some(d => d.range === "Program!A5:AM45")).length === 1 && ["Log!H5:T700", "Log!AD5:AV700", "Daily!G6:I177", "'Weekly Review'!BC7:BC31", "Program!A5:AM45", "Log!A5:F398", "Daily!F6:F177"].every(r => rg.includes(r)), rg);
  check("Day marks (BM), enjoyment (BN) and session end (BO:BP) are cleared with the other Daily inputs", rg.some(r => /^Daily!BK\d+:BP\d+$/.test(r)), rg.filter(r => /^Daily!B/.test(r)));
  check("formula columns are not touched", !rg.some(r => /^Log!(G|U|V|W|X|Y|Z)\d/.test(r) || /^Daily!(A|B|C|D|E|J|AE|AL|BG|BH|BI|BJ)\d/.test(r)), rg);
  const tg = w.body.data.find(d => /^Targets!B/.test(d.range)); check("the new week 1 start is written", tg && tg.values[0][0] === "2027-02-22", tg);
  const lg = w.body.data.find(d => d.range === "Log!A5:F398"); check("the Log starts at week 1 of the new plan", lg && String(lg.values[0][0]) === "1" && lg.values[0][2] === next[3][3], lg && lg.values[0]);
  check("the card says the block is set", /Block 2 is set/.test(c.t) && /Block 1/.test(c.t), c.t);
  const after = await h.ev(`JSON.stringify({ start: tgt("Week 1 start"), logged: rows.filter(loggedSets).length, n: rows.length, lb: (settings.lastBlock || {}), mode: ls.get("gl.mode", null), fin: ls.get("gl.fin", null), week })`).then(JSON.parse);
  check("the app read the new block back: no logged sets, new start", after.logged === 0 && after.start === "2027-02-22" && after.n > 40, { logged: after.logged, start: after.start, n: after.n });
  check("the old block's copy holds the logged sets", S.copies["Block 1 Log"].filter(v => v && v[8] === "10").length === 12);
  check("the last sets of each lift are kept", after.lb.n === 1 && after.lb.tops[before.key] === before.top, [before.key, before.top, after.lb.tops && after.lb.tops[before.key]]);
  check("session state of the old block is gone from the phone", after.mode === null && after.fin === null, [after.mode, after.fin]);
  // coach hunt 22 Dec: settings keyed by block week stayed, so the old block's week 5 deload came back in the new week 5
  const wk = await h.ev(`JSON.stringify({ dl: settings.deloadW || null, skip: settings.deloadSkip ?? null, auto: settings.rvAutoW ?? null, foc: settings.rvFocus || null, miss: settings.rvMiss || null, isDl5: isDl(5), rva: ls.get("gl.rvauto", null), rvs: ls.get("gl.rvsteps", null), old: (settings.blocks || {})[1] })`).then(JSON.parse);
  check("the old block's deload weeks, skips, 04:00 mark, missions and missed reasons do not carry into the new block", !wk.dl && wk.skip === null && wk.auto === null && !wk.foc && !wk.miss && !wk.isDl5 && wk.rva === null && wk.rvs === null, wk);
  check("they are kept with the old block in settings.blocks", wk.old && wk.old.old && JSON.stringify(wk.old.old.deloadW) === "[5]" && wk.old.old.rvAutoW === 8, wk.old);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3));
  // the first card of a lift done in the old block
  const hasOld = await h.ev(`(() => { const x = rows.find(y => y.week === 1 && lastBlockOf(y)); if (!x) return null; week = 1; day = x.day; location.hash = "#train"; curEx = slideIx(dayRows(week, day), x); render(); return x.plain; })()`);
  if (hasOld) { await wait(h, 400); const t = await h.page.evaluate(() => [...document.querySelectorAll(".card[data-i] .last")].map(e => e.innerText).join(" | ")); check("its card shows the last block's sets", /Last block: /.test(t), t.slice(0, 200)); }
  else console.log("note  the built plan shares no lift with the seed block, card line not checked");
  for (const hash of ["#today", "#train", "#progress", "#plan/week", "#me"]) { await h.page.evaluate(x => { location.hash = x; }, hash); await wait(h, 350); }
  check("every page opens on the new block (5 days before its start)", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // 3. the copy differs from the Log: stop before anything is cleared
  h = await open({ now: NOW, hash: "#plan/build", token: true, mut: logWeek1 }); S = await sheet(h, { tabs: ["Next block"], next, badCopy: true });
  await click(h, "nbcheck"); await wait(h, 600); await click(h, "nbgo"); await wait(h, 1500); c = await card(h);
  check("copy not the same: no clear, no plan write", !S.posts.some(p => p.kind === "values" && p.body.data.some(d => /^Log!H5|^Program!A5/.test(d.range))) && /nothing was cleared/.test(c.t), c.t.slice(-200));
  check("the app still shows the old block", await h.ev(`rows.filter(loggedSets).length === 12 && tgt("Week 1 start") === "${before.start}" && D.prog.length > 0`));
  await h.browser.close();

  // 4. the write fails: block as it was; a second run does not copy again
  h = await open({ now: NOW, hash: "#plan/build", token: true, mut: logWeek1 }); const o4 = { tabs: ["Next block"], next, failWrite: true }; S = await sheet(h, o4);
  await click(h, "nbcheck"); await wait(h, 600); await click(h, "nbgo"); await wait(h, 1500); c = await card(h);
  check("write fails: it says the block is as it was", /Your block is as it was/.test(c.t) && !S.posts.some(p => p.kind === "values" && p.body.data.some(d => /^Log!H5|^Program!A5/.test(d.range))), c.t.slice(-200));
  check("the phone is back on the old block", await h.ev(`rows.filter(loggedSets).length === 12 && tgt("Week 1 start") === "${before.start}" && D.prog.length > 0 && !settings.lastBlock`));
  o4.failWrite = false; await click(h, "nbgo"); await wait(h, 2500); c = await card(h);
  check("second press: no second copy, the plan is written", S.posts.filter(p => p.kind === "sheets" && p.body.requests.some(r => r.duplicateSheet)).length === 1 && S.posts.filter(p => p.kind === "values" && p.body.data.some(d => d.range === "Program!A5:AM45")).length === 1 && S.tabs.filter(t => /^Block \d+ Log$/.test(t)).length === 1 && /Block 2 is set/.test(c.t), [S.posts.map(p => p.kind), c.t.slice(0, 120)]);
  check("no page errors in the failure runs", !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();

  // 5. the older plan import still refuses a block with logged sets
  h = await open({ now: NOW, hash: "#plan/build", token: true, mut: logWeek1 });
  check("writePlan without the new option still refuses", await h.ev(`(planCheck({ weeks: [{ w: 1, sessions: [{ code: "D1", name: "A", ex: [{ name: "Bench press", sets: 3, reps: "8-10", rir: "2" }] }] }] }).err || "").includes("already logged")`));
  await h.browser.close();
})();
