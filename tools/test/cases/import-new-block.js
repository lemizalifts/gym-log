/* Friend 21 Dec: a plan file imported (Me > Import) over an app-built block with one test set stopped at "Finish it first",
   so Train kept the old block. The import screen now offers "Start a new block with this plan", which opens Plan > Build's
   Start the next block card (old block copied to "Block N" tabs, then cleared). Also: a plan with more days than the setup
   answer offers the plan's own days, and a second import on Plan > Import re-renders. */
const fs = require("fs"), path = require("path"), { open, check } = require("../lib.js"), F = require("../friends.js");
const colN = s => s.split("").reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1;
const ORG = { Log: ["log", 5], Program: ["prog", 5], Daily: ["daily", 6], Targets: ["targets", 1], "Weekly Review": ["review", 7] };
// a small fake sheet, the same idea as next-block.js: answers reads, applies writes, copies tabs
function sheet(h) {
  const S = { D: null, tabs: ["Log", "Program", "Daily", "Weekly Review", "Targets"], copies: {} };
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
const b64 = fs.readFileSync(path.join(__dirname, "..", "fixtures", "plan-tab.xlsx")).toString("base64");
const imp = h => h.ev(`(async () => { await importHistory(new File([Uint8Array.from(atob("${b64}"), c => c.charCodeAt(0))], "plan.xlsx")); })()`).then(() => h.page.waitForTimeout(500));
// a 5-day plan file (Push Pull Legs Upper Lower), read by the same reader as Me > Import, then opened the way the import opens it
const ROWS = [["Day", "Exercise", "Sets", "Reps"], ...[["Push", "Bench press"], ["Pull", "Barbell row"], ["Legs", "Back squat"], ["Upper", "Incline press"], ["Lower", "Romanian deadlift"]].flatMap(([d, e]) => [[d, e, "3", "6-8"], ["", "Cable curl", "2", "10-12"]])];
const imp5 = h => h.ev(`(() => { imp = { plan: planFromTabs([{ name: "Plan", rows: ${JSON.stringify(ROWS)}, map: { Day: "wo", Exercise: "ex", Sets: "set", Reps: "reps" } }]), msg: "", file: "plan5.xlsx" };
  if (location.hash === "#plan/import") render(); else location.hash = "#plan/import"; })()`).then(() => h.page.waitForTimeout(500));
const view = h => h.page.evaluate(() => document.getElementById("view").innerText.replace(/\s+/g, " "));
const has = (h, a) => h.page.evaluate(a => !!document.querySelector(`[data-act=${a}]`), a);
const click = (h, a) => h.page.evaluate(a => document.querySelector(`[data-act=${a}]`).click(), a);
(async () => {
  const p = F.PROFILES.find(x => x.name === "new-friend"), NOW = "2026-12-21T20:00:00";   // a Monday, week 2 of the app-built block
  // 1. five-day file, three days picked at setup, nothing logged: the plan's days are offered, then Use this plan
  let h = await open(Object.assign({}, p.opt, { now: NOW, hash: "#me" }));
  await F.onboard(h, {}); await imp5(h);
  const n = await h.ev("imp.plan.weeks[0].sessions.length"), wd0 = await h.ev("settings.wdays.length");
  check("file plan has more days than setup", n > wd0, `${n} vs ${wd0}`);
  check("days error shows the plan's days button", await has(h, "impdays"));
  await click(h, "impdays"); await h.page.waitForTimeout(300);
  check("tapping it sets that many training days", await h.ev("settings.wdays.length") === n);
  check("Use this plan is offered after it", await has(h, "impuse"));
  await h.ev("location.hash = '#plan/import'"); await imp(h);
  check("a second import while on Plan > Import shows the file", /Your plan from plan\.xlsx/.test(await view(h)));
  await h.browser.close();
  // 2. one test set logged in the app-built block: import offers a new block, which archives and then runs the file's plan
  h = await open(Object.assign({}, p.opt, { now: NOW, hash: "#me" }));
  await F.onboard(h, { wdays: [0, 1, 2, 4, 5], days: 5 });
  await h.ev(`(() => { const x = rows.find(r => r.week === 1 && r.r); const v = D.log[x.r - 5]; while (v.length < 34) v.push(""); v[7] = "20"; v[8] = "8"; v[9] = "2"; v[29] = "20"; ls.set("gl.cache", D); digest(); return x.plain; })()`);
  const S = await sheet(h);
  await imp5(h);
  check("logged set still blocks Use this plan", !(await has(h, "impuse")) && /starts a new block/.test(await view(h)));
  check("new block button shown", await has(h, "impnb"));
  await click(h, "impnb"); await h.page.waitForTimeout(1500);
  check("goes to Plan > Build", await h.ev("location.hash") === "#plan/build");
  const c = await h.page.evaluate(() => { const c = document.querySelector("#nbcard"); return c ? { t: c.innerText.replace(/\s+/g, " "), go: !!c.querySelector("[data-act=nbgo]") } : null; });
  check("next block card holds the file's plan, waiting for a confirm", c && c.go && /Archive and start/i.test(c.t), c && c.t.slice(0, 200));
  check("nothing archived before the confirm", !S.tabs.some(t => /^Block /.test(t)));
  await click(h, "nbgo"); await h.page.waitForTimeout(2500);
  check("old block copied to Block 1 tabs", S.tabs.includes("Block 1 Log"), S.tabs.join(","));
  check("test set is in the copy", (S.copies["Block 1 Log"] || []).some(r => r && r[8] === "8"));
  const t = JSON.parse(await h.ev(`JSON.stringify({ pf: planFor(today0()), names: (() => { const q = planFor(today0()); return q ? dayRows(q.week, q.code).map(x => x.plain) : []; })(), want: imp === null })`));
  const first = JSON.parse(await h.ev("JSON.stringify(nb.plan)")) === null;
  check("today is week 1 of the new block", t.pf && t.pf.week === 1 && !!t.pf.code, JSON.stringify(t.pf));
  check("Train today shows the file's lifts", t.names[0] === "Bench press", t.names.join(", "));

  check("card says the block is set", first && /is set/.test(await view(h)));
  await h.ev("location.hash = '#train'"); await h.page.waitForTimeout(800);
  const tv = await view(h); check("Train tab opens on Bench press", /Bench press/i.test(tv), tv.slice(0, 200));
  await h.browser.close();
  // 3. one test set logged AND only 3 days picked at setup (review case): the days go to the new block, then the new block runs
  h = await open(Object.assign({}, p.opt, { now: NOW, hash: "#me" }));
  await F.onboard(h, {});
  await h.ev(`(() => { const x = rows.find(r => r.week === 1 && r.r); const v = D.log[x.r - 5]; while (v.length < 34) v.push(""); v[7] = "20"; v[8] = "8"; v[9] = "2"; v[29] = "20"; ls.set("gl.cache", D); digest(); })()`);
  const S3 = await sheet(h), wd3 = await h.ev("JSON.stringify(settings.wdays)");
  await imp5(h);
  check("3 days + logged: days button shown, new block not yet", await has(h, "impdays") && !(await has(h, "impnb")));
  await click(h, "impdays"); await h.page.waitForTimeout(300);
  check("days kept for the new block only", await h.ev("JSON.stringify(settings.wdays)") === wd3 && await h.ev("settings.wdaysNext.length") === 5);
  check("then the new block button shows", await has(h, "impnb") && /starts a new block/.test(await view(h)));
  await click(h, "impnb"); await h.page.waitForTimeout(1500); await h.page.evaluate(() => document.querySelector("[data-act=nbgo]").click()); await h.page.waitForTimeout(2500);
  check("new block written with 5 training days", S3.tabs.includes("Block 1 Log") && await h.ev("settings.wdays.length") === 5 && await h.ev("dayRows(week, day)[0].plain") === "Bench press");
  await h.browser.close();
  // 4. a failed start keeps the imported plan on screen to try again
  h = await open(Object.assign({}, p.opt, { now: NOW, hash: "#me" }));
  await F.onboard(h, { wdays: [0, 1, 2, 4, 5], days: 5 });
  await h.ev(`(() => { const x = rows.find(r => r.week === 1 && r.r); const v = D.log[x.r - 5]; while (v.length < 34) v.push(""); v[8] = "8"; ls.set("gl.cache", D); digest(); })()`);
  await imp5(h); await click(h, "impnb"); await h.page.waitForTimeout(1200);
  check("offline start: plan kept, no archive card", await h.ev("!!(imp && imp.plan) && !nb.plan"));
  await h.browser.close();
})().catch(e => { console.error(e); process.exit(1); });
