/* dt-d: cardio on Today, Train, Plan and Progress; Train's week on a rest day; Sunday review applied at 04:00;
   Intro replay mid-block; setup goals after an age change; the hidden rest timer and the keyboard.
   One check per GitHub issue. Run one issue with: node tools/test/cases/dt-d-cardio-plan.js 281 */
const { open, check, logSet, lines, pass, until } = require("../lib.js");
const { PROFILES, onboard, logWeeks } = require("../friends.js");
const nf = PROFILES.find(p => p.name === "new-friend").opt, f3 = PROFILES.find(p => p.name === "friend-3wk").opt;
const only = process.argv[2], T = {};
const txt = h => h.page.evaluate(() => document.querySelector("#view").innerText.replace(/\n+/g, " | "));
const go = async (h, hash) => { await h.page.evaluate(x => { location.hash = x; }, hash); await pass(h, 600); };

T[281] = async () => {
  const out = [];
  for (const [goals, extra] of [[["sport", "muscle"], {}], [["mobility", "muscle"], {}], [["fitness", "muscle"], { cardioPlan: false }]]) {
    const h = await open({ fast: true, now: "2027-01-30T10:00:00", hash: "#train", settings: Object.assign({ goals, age: "30", trMode: "cardio" }, extra), ls: { "gl.practiceAsked": 1 }, mut: D => { D.cardio = [["2027-01-30", "Other", "60", "hard", "", "", "07:30"]]; } });
    await lines(h); await pass(h, 1500);   // the numbers count up
    const kpi = await h.ev(`[...document.querySelectorAll("#view .kpi")].map(k => k.innerText.replace(/\\s+/g, " ")).find(t => /Cardio min/.test(t)) || ""`);
    await go(h, "#progress/cardio");
    out.push({ goals: goals[0], kpi, prog: (await txt(h)).slice(0, 1500) }); await h.browser.close();
  }
  const sp = out[0].prog, mo = out[1].prog;
  check("#281 no /150 on the Cardio min tile for Sport, Mobility or no cardio plan, and Progress > Cardio has the Sport and Mobility counts",
    out.every(o => /^60 Cardio min$/.test(o.kpi)) && /Hard session \| ?1 of 1/i.test(sp) && /Cardio sessions \| ?1 of 2/i.test(sp) && /Cardio sessions \| ?1 of 2/i.test(mo), out);
};

T[280] = async () => {
  const sat = await open({ fast: true, now: "2027-01-30T10:00:00", settings: { goals: ["fitness", "muscle"], age: "30" }, ls: { "gl.practiceAsked": 1 }, mut: D => { D.cardio = [["2027-01-25", "Run", "30", "mod", "", "", "07:30"]]; } });
  const a = await txt(sat); await sat.browser.close();
  const sun = await open({ fast: true, now: "2027-01-31T10:00:00", settings: { goals: ["fitness", "muscle"], age: "30" }, ls: { "gl.practiceAsked": 1 }, mut: D => { D.cardio = [["2027-01-25", "Run", "30", "mod", "", "", "07:30"], ["2027-01-31", "Bike", "30", "easy", "", "", "08:00"]]; } });
  const b = await txt(sun); await sun.browser.close();
  check("#280 Today shows planned cardio on a lifting day and the cardio done today on a rest day",
    /Cardio today: [^|]*30 min/i.test(a) && /Cardio today: 30 min done/i.test(b), [(a.match(/Cardio today[^|]*/) || ["none"])[0], (b.match(/Cardio today[^|]*/) || ["none"])[0]]);
};

T[279] = async () => {
  const h = await open({ fast: true, now: "2027-01-27T10:00:00", settings: { goals: ["fitness", "muscle"], age: "30", trMode: "cardio" }, ls: { "gl.practiceAsked": 1 } });
  await h.page.evaluate(() => { const b = [...document.querySelectorAll("button")].find(b => /no thanks/i.test(b.innerText)); b && b.click(); });
  await h.page.evaluate(() => document.querySelector("[data-act=totrain]").click()); await pass(h, 600);
  const m = await h.ev("settings.trMode"), t = (await txt(h)).slice(0, 160); await h.browser.close();
  check("#279 the Train button of today's lifting session opens the lifting session, not Cardio", m === "lift" && !/YOUR CARDIO PLAN/i.test(t), { m, t });
};

T[300] = async () => {
  const h = await open({ fast: true, now: "2027-01-27T10:00:00", hash: "#progress", settings: { goals: ["fitness", "muscle"], age: "30", trMode: "lift" }, ls: { "gl.practiceAsked": 1 }, mut: D => { D.cardio = [["2027-01-25", "Run", "30", "mod", "", "", "07:30"], ["2027-01-26", "Bike", "25", "mod", "", "", "07:30"]]; } });
  const tabs = await h.ev(`[...document.querySelectorAll("#top .segs a, #top .segs button, #top [role=tab]")].map(a => a.innerText.trim()).join(",")`);
  await go(h, "#progress/cardio"); const t = await txt(h); await h.browser.close();
  check("#300 a lifter (Muscle type) with a cardio goal has the Cardio tab in Progress with this week's minutes", /cardio/i.test(tabs) && /Cardio minutes/.test(t) && /This week 55 of 60 min/.test(t), { tabs, t: t.slice(0, 120) });
};

T[299] = async () => {
  const h = await open({ fast: true, now: "2027-01-27T18:00:00", hash: "#plan/week", settings: { goals: ["fitness", "muscle"], age: "34" }, mut: D => { D.cardio = [["2027-01-25", "Run", "30", "mod", "", "", "07:30"], ["2027-01-27", "Bike", "25", "hard", "", "", "07:30"]]; } });
  const t = await txt(h); await h.browser.close();
  check("#299 Plan > Week shows the cardio done and the cardio planned on each day", /Cardio 30 min done/i.test(t) && /Cardio 25 min done/i.test(t) && /Cardio planned/i.test(t), t.slice(0, 400));
};

T[302] = async () => {
  const h = await open(Object.assign({ fast: true }, f3, { now: "2026-12-21T05:00:00", hash: "#today", mut: D => { logWeeks(1)(D); while (D.review.length < 3) D.review.push([]); const r = D.review[1]; while (r.length < 60) r.push(""); r[0] = "1"; r[53] = "ADD"; r[58] = "HOLD"; } }));
  await h.ev("setTab = true; render(); 1"); await pass(h, 900);
  await go(h, "#progress/review"); await lines(h); const t = await txt(h), w = await h.ev("pWeek");
  const btn = await h.ev(`(() => { const b = document.querySelector("#view [data-riwk='1']"); if (!b) return false; b.click(); return true; })()`); await pass(h, 400);
  await lines(h); const w2 = await h.ev("pWeek"), t2 = await txt(h); await h.browser.close();
  check("#302 Progress > Review on the new week says the last review was applied for you and opens it", /applied for you at 04:00/i.test(t) && btn && w2 === 1 && /Applied for you at 04:00/.test(t2), { w, w2, t: t.slice(0, 300) });
};

T[305] = async () => {
  const cacheWrites = h => h.ev(`(() => { window.__w = [];
    const put = (tab, r0, c0, vals) => { const k = { Program: "prog", Log: "log", Daily: "daily" }[tab], off = { prog: 5, log: 5, daily: 6 }[k]; if (!k) return;
      vals.forEach((v, i) => { const row = D[k][r0 - off + i] || (D[k][r0 - off + i] = []); v.forEach((x, j) => { while (row.length <= c0 + j) row.push(""); row[c0 + j] = x === "" || x == null ? "" : String(x); }); }); };
    const col = s => [...s].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
    const realApi = api; api = async (m, p, b) => { if (m === "GET") return realApi(m, p, b); window.__w.push(b);
      for (const d of (b && b.data) || []) { const g = /^(\\w+)!([A-Z]+)(\\d+)/.exec(d.range); if (g) put(g[1], +g[3], col(g[2]), d.values); } ls.set("gl.cache", D); return {}; };
    loadAll = async () => { digest(); render(); }; return 1; })()`);
  const h = await open(Object.assign({ fast: true }, nf, { hash: "#today" }));
  await onboard(h, { split: "fb3", wdays: [0, 2, 4], goals: ["muscle"] });
  await cacheWrites(h); await go(h, "#plan/build");
  await h.page.evaluate(() => document.querySelector("[data-act=pbedit].btn")?.click()); await pass(h, 400);
  await h.page.locator("[data-act=pbbuild]").click(); await pass(h, 800);
  await h.page.locator("[data-act=pbuse]").click(); await pass(h, 2500);
  const kcal0 = await h.ev('tgt("Calorie target, now")');
  await go(h, "#train"); await logSet(h, 0, 0, 8, 2, 40); await pass(h, 400);
  await go(h, "#me"); await h.ev('document.querySelector("[data-act=intro]").click(); 1'); await pass(h, 500);
  await onboard(h, { split: "fb2", wdays: [1, 3], goals: ["muscle"], start: "2026-12-14" }); await pass(h, 800);
  const s = JSON.parse(await h.ev('JSON.stringify({ days: settings.days, wdays: settings.wdays, next: settings.wdaysNext, kcal: tgt("Calorie target, now") })'));
  const msg = await h.ev('$("banner").innerText'); await h.browser.close();
  check("#305 Intro replay mid-block keeps the block's 3 days for food, saves Tue and Thu for the next block, and says so",
    s.days === 3 && JSON.stringify(s.wdays) === "[0,2,4]" && JSON.stringify(s.next) === "[1,3]" && s.kcal === kcal0 && /next block/i.test(msg) && /Tue and Thu/.test(msg), { s, kcal0, msg });
};

T[327] = async () => {
  const out = [];
  for (const now of ["2026-12-14T09:00:00", "2026-12-16T09:00:00"]) {   // Sun 20 Dec has no week 1 session left: Train opens on the next one, Tue of week 2
    const h = await open(Object.assign({ fast: true }, nf, { vp: [390, 844], now }));
    await onboard(h, { name: "Sam", gender: "female", age: 30, goals: ["muscle"], styles: ["pump"], exp: "start", act: "some", wdays: [1, 3], mins: 60, wear: "None", split: "fb2", start: "2026-12-14" });
    await go(h, "#train"); out.push(now.slice(0, 10) + " " + await h.page.evaluate(() => (document.body.innerText.match(/W(?:ee)?k \d+/g) || []).slice(0, 2).join(" ; ").replace(/Wk/g, "Week")));
    await h.browser.close();
  }
  check("#327 Train shows Week 1 on the rest days of week 1 that have a week 1 session after them (Tue/Thu plan)", out.every(s => !/Week 2/.test(s) && /Week 1/.test(s)), out);
};

T[328] = async () => {
  const A = { kit: "full", hurt: "no", name: "Sam", gender: "female", hu: "cm", wu: "kg", start: "2026-12-14", styles: ["pump"], exp: "start", act: "some", wdays: [0, 2, 4], mins: 60, wear: "None", split: "fb3" };
  const h = await open(Object.assign({ fast: true }, nf, { vp: [390, 844] })), pg = h.page, seen = {};
  const fwd = async () => { await pg.evaluate(() => document.getElementById("obGo").click()); await pass(h, 450); };
  const back = async () => { await pg.evaluate(() => document.querySelector("[data-ob=back]").click()); await pass(h, 450); };
  for (let i = 0; i < 30; i++) { const k = await h.ev("OB[ob.step]");
    if (k === "goals") { await h.ev('Object.assign(ob, { age: 30, guard: false, goals: ["fatloss", "strength"] }); obFoot()'); await fwd(); break; }
    await h.ev("Object.assign(ob, " + JSON.stringify(Object.assign({ age: 30 }, A)) + "); obFoot()"); await fwd(); }
  while ((await h.ev("OB[ob.step]")) !== "age") await back();
  await h.ev("Object.assign(ob, { age: 15, guard: true }); obFoot()"); await fwd();
  for (let i = 0; i < 30; i++) { const k = await h.ev("ob ? OB[ob.step] : null"); if (!k) break;
    if (k === "goals" || k === "done") seen[k] = await pg.evaluate(() => document.getElementById("obStage").innerText.replace(/\n+/g, " | "));
    await h.ev("Object.assign(ob, " + JSON.stringify(A) + "); obFoot()"); await fwd(); if (k === "done") break; }
  await until(h, "settings.goals"); await pass(h, 2500); const g = await h.ev("JSON.stringify(settings.goals)"); await h.browser.close();
  check("#328 after Back and an age under 18, the goals page and the last page no longer say Lose fat, matching the saved goals",
    !/Lose fat/i.test(seen.goals || "x Lose fat") && !/Lose fat/i.test(seen.done || "x Lose fat") && g === '["strength"]', { g, goals: (seen.goals || "").slice(0, 200), done: ((seen.done || "").match(/Goals[^|]*\|?[^|]*/) || [""])[0] });
};

T[328.5] = async () => {   // the same on the PC setup (obpc.js)
  const h = await open({ ls: { "gl.onboarded": false }, vp: [1833, 1000] }), p = h.page;
  await p.waitForSelector("#onboard.obpc .op-rail", { timeout: 8000 }).catch(() => {});
  const go = async () => { await p.click("#onboard .op-page:not(.leaving) #obpGo"); await p.waitForTimeout(450); };
  await go(); await p.fill("#obpName", "Sam Test"); await p.click("[data-pk=gender][data-v=female]");
  await h.ev('Object.assign(ob, { goals: ["fatloss", "strength"] }); 1');
  await p.fill("[data-tn=by]", "2011"); await p.dispatchEvent("[data-tn=by]", "input"); await p.waitForTimeout(150); await p.click("[data-pa=guard]"); await go();
  const g = await h.ev("JSON.stringify([ob.age, ob.goals])"); await h.browser.close();
  check("#328 PC setup: an age under 18 drops Lose fat from the answers", /^\[1[3-7],\["strength"\]\]$/.test(g), g);
};

T[317] = async () => {
  const h = await open({ fast: true, now: "2027-01-27T10:00:00", vp: [1366, 768], hash: "#plan" }); const hits = [];
  for (const r of ["#plan", "#today", "#me"]) { await go(h, r); await h.page.evaluate(() => document.activeElement.blur());
    for (let i = 0; i < 40; i++) { await h.page.keyboard.press("Tab"); if (await h.page.evaluate(() => !!document.activeElement.closest("#timer"))) hits.push(r + ":" + i); } }
  await h.browser.close();
  check("#317 the hidden rest timer takes no keyboard focus", !hits.length, hits.slice(0, 6));
};

(async () => { for (const k of Object.keys(T)) if (!only || only === k) { try { await T[k](); } catch (e) { check("#" + k + " ran", false, String(e).slice(0, 300)); } } process.exit(process.exitCode || 0); })();
