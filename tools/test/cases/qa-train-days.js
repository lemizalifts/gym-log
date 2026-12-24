// QA (19 Dec): a new user who picks Mon, Wed and Fri in setup gets their plan on Mon, Wed and Fri, on the phone setup and
// on the PC setup, before and after Build the block > Use as my plan. The sheet template's Program column B (Mon..Sat)
// must not win over the days they picked. The owner's linked sheet keeps its Program column B days.
const { open, check } = require("../lib.js");
const { PROFILES, onboard } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend"), owner = PROFILES.find(p => p.name === "owner");
const DAYS = `["14","15","16","17","18","19","20"].map(d => (planFor(new Date("2026-12-" + d + "T12:00:00")) || {}).code || "rest").join(" ")`;
// Sheets writes land in the phone cache (the harness has no sheet to read back), as friends.js importPlan does
const cacheWrites = h => h.ev(`(() => { window.__w = [];
  const put = (tab, r0, c0, vals) => { const k = { Program: "prog", Log: "log", Daily: "daily" }[tab], off = { prog: 5, log: 5, daily: 6 }[k]; if (!k) return;
    vals.forEach((v, i) => { const row = D[k][r0 - off + i] || (D[k][r0 - off + i] = []); v.forEach((x, j) => { while (row.length <= c0 + j) row.push(""); row[c0 + j] = x === "" || x == null ? "" : String(x); }); }); };
  const col = s => [...s].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
  const realApi = api; api = async (m, p, b) => { if (m === "GET") return realApi(m, p, b); window.__w.push(b);
    for (const d of (b && b.data) || []) { const g = /^(\\w+)!([A-Z]+)(\\d+)/.exec(d.range); if (g) put(g[1], +g[3], col(g[2]), d.values); } ls.set("gl.cache", D); return {}; };
  loadAll = async () => { digest(); render(); }; return 1; })()`);

async function run(tag, vp, finish) {
  const h = await open(Object.assign({}, nf.opt, { vp })), p = h.page;
  await finish(h);
  check(`${tag}: setup keeps Mon, Wed, Fri`, (await h.ev("JSON.stringify(settings.wdays)")) === "[0,2,4]", await h.ev("JSON.stringify(settings.wdays)"));
  const pre = await h.ev(DAYS);
  check(`${tag}: before the build, 14-20 Dec are D1 rest D2 rest D3 rest rest`, pre === "D1 rest D2 rest D3 rest rest", pre);
  await cacheWrites(h); if (!/#plan\/build/.test(await p.evaluate(() => location.hash))) { await p.evaluate(() => { location.hash = "#plan/build"; }); await p.waitForTimeout(600); }
  await p.evaluate(() => document.querySelector("[data-act=pbedit].btn")?.click()); await p.waitForTimeout(400);   // the plan page after setup: Change something opens the full builder
  await p.locator("[data-act=pbbuild]").click(); await p.waitForTimeout(800);
  await h.ev("window.__w.length = 0"); await p.locator("[data-act=pbuse]").click(); await p.waitForTimeout(2500);
  const data = await h.ev("window.__w.flatMap(b => (b && b.data) || [])");
  const prog = data.find(d => /^Program!A5/.test(d.range)), daily = data.find(d => /^Daily!F6/.test(d.range));
  const ab = prog ? [...new Set(prog.values.filter(r => r[0]).map(r => r[0] + "=" + r[1]))].join() : "no write";
  check(`${tag}: Program write gives D1=Mon, D2=Wed, D3=Fri`, ab === "D1=Mon,D2=Wed,D3=Fri", ab);
  const f = daily ? daily.values.slice(4, 11).map(r => r[0]).join(" ") : "no write";   // rows 10-16 = Mon 14 to Sun 20 Dec
  check(`${tag}: Daily F puts D1, D2, D3 on Mon, Wed, Fri`, f === "D1 Rest D2 Rest D3 Rest Rest", f);
  const post = await h.ev(DAYS);
  check(`${tag}: after the build, planFor follows Mon, Wed, Fri`, post === "D1 rest D2 rest D3 rest rest", post);
  const wd = await h.ev(`["D1","D2","D3"].map(wdName).join()`);
  check(`${tag}: the session days read Mon, Wed, Fri (Train tabs, "Next: ... on Wed.")`, wd === "Mon,Wed,Fri", wd);
  await p.evaluate(() => { location.hash = "#train"; }); await p.waitForTimeout(1200);
  const tabs = await p.evaluate(() => [...document.querySelectorAll("[data-tday],[data-dkgo]")].map(b => b.textContent.slice(0, 3)).join());
  check(`${tag}: Train shows Mon, Wed, Fri`, /^Mon,Wed,Fri$/.test(tabs), tabs);
  check(`${tag}: no page errors`, !h.errs.length, h.errs.slice(0, 3));
  await h.browser.close();
}

(async () => {
  // phone setup, answered through its own steps; then the PC setup's finish (obpc.js hands its answers to the same obFinish)
  await run("phone", [390, 844], h => onboard(h, { wdays: [0, 2, 4], split: "fb3", start: "2026-12-14" }));
  await run("PC", [1833, 1000], async h => {
    await h.page.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
    await h.ev(`Object.assign(ob, { name: "Sam", gender: "male", age: 24, goals: ["muscle"], exp: "new", wdays: [0, 2, 4], mins: 60, act: "light", hu: "cm", wu: "kg", start: "2026-12-14", split: "fb3" }); 1`);
    await h.ev("obFinish()"); await h.page.waitForTimeout(3600);
  });
  // the owner's linked sheet: Program column B days are read as before (D1 Mon .. D6 Sat), no wdays
  const o = await open(owner.opt);
  const od = await o.ev(DAYS), ow = await o.ev(`["D1","D2","D3","D4","D5","D6"].map(wdName).join()`);
  check("owner: Program column B days unchanged (D1..D6 on Mon..Sat)", od === "D1 D2 D3 D4 D5 D6 rest" && ow === "Mon,Tue,Wed,Thu,Fri,Sat", od + " | " + ow);
  check("owner: no page errors", !o.errs.length, o.errs.slice(0, 3));
  await o.browser.close();
})();
