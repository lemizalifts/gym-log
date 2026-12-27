// Reports #699 and #694: a person who picked pounds still saw kg on Progress and Plan. This opens every Progress and Plan page with lb,
// on the phone and on a PC, and fails on any load in kg. Allowed: a machine marked kg, badges with a fixed weight, a weight class, the SBD page.
const { open, check, until } = require("../lib.js");
const LB = 0.45359237, KGM = "Leg press (feet low)", LBM = "Seated leg curl", NOW = "2027-01-06T09:00:00";
const fill = (r, load, sets, plain) => { while (r.length < 48) r.push(""); if (plain) r[26] = plain; r[7] = load; sets.forEach(([n, q], k) => { r[8 + 2 * k] = n; r[9 + 2 * k] = q; r[29 + k] = load; }); };
const mut = D => {
  D.mach = (D.mach || []).concat([[KGM, "1", "0", "5", "", "", "", "", "", "kg"], [LBM, "1", "0", "10", "", "", "", "", "", "lb"]]);
  // the block before this one: the same lifts, a little lighter
  const old = D.log.map(r => r.slice()); old.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3 && r[2]) fill(r, String(25 + w * 2.5), [["10", "2"], ["9", "1"]]); });
  D.hist = [{ n: 1, start: "2026-09-07", log: old }];
  D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3 && r[2]) fill(r, String(30 + w * 2.5), [["10", "2"], ["9", "1"], ["8", "1"]]); });
  [["D3", "Squat", 150], ["D4", "Competition bench press", 100], ["D5", "Deadlift", 180]].forEach(([d, n, w0]) => { for (let w = 1; w <= 3; w++) fill(D.log.find(r => r[0] === String(w) && r[1] === d), String(w0 + 2.5 * w), [["3", "2"], ["3", "1"], ["3", "1"]], n); });
};
const start = (w, vp, hash) => open({ now: NOW, token: true, hash, vp, mut, settings: { units: { w }, sheetMode: "own", sheetReady: true, goals: ["muscle"] } });
// the smallest parts of the open page that say kg, each with the row it stands in
const kgIn = (h, sel) => h.page.evaluate(([sel, KGM]) => { const out = [], K = /\bkg\b/, T = e => (e.textContent || "").replace(/\d[\d.]* kg class/g, "class");
  for (const root of document.querySelectorAll(sel)) for (const e of root.querySelectorAll("*")) {
    if (e.matches("option,style,script,canvas") || !K.test(T(e)) || [...e.children].some(c => K.test(T(c)))) continue;
    const row = e.closest("tr,button,li,.dsrow,.dexe,.hrow,.kpi,.nexttip,summary") || e, t = T(row).replace(/\s+/g, " ").trim();
    if (e.closest(".badges,.bdtiles")) continue;                                       // "First 100 kg lift"
    if (t.includes(KGM) || root.dataset.kgm) continue;                                 // the machine is marked kg
    if (e.closest(".mrow") && /^(Bar|Empty) kg$/.test(T(e).trim())) continue;          // the name of a setting that is typed in kg
    out.push(t.slice(0, 110)); }
  return [...new Set(out)]; }, [sel, KGM]);
const go = async (h, hash) => { await h.page.evaluate(x => { location.hash = x; }, hash); await h.page.waitForTimeout(700); };
const text = (h, q) => h.page.evaluate(q => ((document.querySelector(q) || {}).textContent || "").replace(/\s+/g, " "), q);
const ready = h => until(h, "!!(progApi && recApi) || route !== 'progress'");
(async () => {
  for (const vp of [[390, 844], [1440, 900]]) {
    const who = vp[0] < 500 ? "phone" : "PC", h = await start("lb", vp, "#progress/overview"); await ready(h); await h.page.waitForTimeout(700);
    const bad = async (name, sel = "#top,#view") => { const l = await kgIn(h, sel); check(`${who}, lb: no load in kg on ${name}`, !l.length, l.slice(0, 12)); };
    // one machine of a second gym, so "Variants and gyms" has a lift; rows are read again at each draw
    await h.ev(`(() => { const y = rows.find(x => x.week === 2 && x.plain === "Belt squat" || x.week === 2 && x.plain === "Hack squat"); y.vr = "City gym"; vrMemo = null; return 1; })()`);
    const subs = await h.ev(`[progSubs().map(x => x[0]), planSubs().map(x => x[0])]`);
    check(`${who}: the test knows every page`, subs[0].join() === "overview,strength,pl,body,review" && subs[1].join() === "week,program,machines,cardio,build", subs);
    for (const s of subs[0].filter(s => s !== "pl")) {
      await go(h, "#progress/" + s);
      if (s === "review") await h.ev(`(pWeek = 3, render(), 1)`);
      if (s !== "strength") { await bad("Progress > " + s); continue; }
      for (const t of ["lifts", "records", "compete", "totals"]) { await h.ev(`(stTab = "${t}", render(), 1)`); await h.page.waitForTimeout(250); await bad("Progress > strength > " + t); }
    }
    for (const s of [...subs[1], "ex"]) { if (s === "ex") await h.ev(`(exPage = "Pendulum squat", 1)`); await go(h, "#plan/" + s); if (s === "build") { await until(h, "!!ptApi && !!document.querySelector('#ptplates')"); await h.page.waitForTimeout(200); } await bad("Plan > " + s); }

    // the places of the two reports, with their numbers
    await go(h, "#progress/overview"); const L1 = Math.round(37.5 / LB);
    let t = await text(h, ".rc-entry"); const vol = await h.ev(`(() => { const o = vrows().filter(y => loggedSets(y) && dateForIndex(dIndexOf(y)).getFullYear() === 2026).reduce((a, y) => a + y.s.reduce((b, z) => b + (+z.reps > 0 ? (trueLoad(y, sLoad(y, z)) || 0) * +z.reps : 0), 0), 0); return Math.round(o / ${LB}).toLocaleString("en-GB"); })()`);
    check(`${who}: the year's total is in lb`, t.includes(`and ${vol} lb logged in 2026`), [vol, t.slice(0, 120)]);
    await go(h, "#progress/strength"); await h.ev(`(stTab = "records", render(), 1)`); t = await text(h, "#reca");
    check(`${who}: the records say 83 lb for 37.5 kg`, L1 === 83 && /Best set 83 lb × 10/.test(t) && /New best Week 3 · 83 lb × 10/.test(t), (t.match(/(Best set|New best Week)[^A-Z]{0,24}/g) || []).slice(0, 4));
    check(`${who}: the machine marked kg stays in kg, the one marked lb keeps its number`, /Leg press \(feet low\)Best set 37\.5 kg × 10/.test(t) && /Seated leg curlBest set 37\.5 lb × 10/.test(t));
    await h.ev(`(stTab = "lifts", render(), 1)`); const an = await h.page.evaluate(() => ({ h: document.querySelector(".dsanch h2").textContent, v: [...document.querySelector(".dsanch tr[data-p='Pendulum squat']").cells].map(c => c.textContent), tip: document.querySelector(".dsanch .mo-band").title }));
    const e1 = await h.ev(`(() => { const y = rows.find(y => y.week === 3 && y.plain === "Pendulum squat"); return Math.round(sessE1(y, { bw: false }, bwAt(dIndexOf(y))).e1 / ${LB}); })()`);
    check(`${who}: Anchor lifts names lb in its heading and shows lb`, an.h === "Anchor lifts, lb" && an.v.includes(String(e1)) && /^Range \d+ to \d+ lb$/.test(an.tip), [an, e1]);
    const fore = await text(h, ".dsfore tr:nth-child(2) td:nth-child(2)"), sq = await h.ev(`plData().squat.e1`); check(`${who}: Forecast is in lb`, Math.abs(+fore.replace(/,/g, "") - sq / LB) <= 0.5, [fore, sq]);
    await h.ev(`(stTab = "totals", render(), 1)`); t = await text(h, ".dstot"); check(`${who}: lifetime totals are in lb`, /lb lifted/.test(t) && !/kg/.test(t), t.slice(0, 100));
    t = await text(h, ".stbvs"); check(`${who}: the best estimated max of two blocks is in lb`, /Best estimated max, lb/.test(t), t.slice(0, 200));
    await go(h, "#progress/review"); await h.ev(`(pWeek = 3, render(), 1)`); const ld = await h.page.evaluate(() => [...document.querySelectorAll('[data-ri="2"] tr')].slice(1).map(r => r.textContent));
    check(`${who}: next week's loads are in lb`, ld.length && ld.every(x => /\d lb/.test(x) || x.includes("Leg press")), ld.slice(0, 3));
    await go(h, "#plan/build"); await h.page.waitForTimeout(400); t = await text(h, "#ptplates");
    check(`${who}: the last top set of the plate card is in lb`, new RegExp(`your last top set was ${L1} lb × 10`).test(t), t.slice(200, 420));
    check(`${who}: the plate table has pound plates and pound steps`, /2\.5 lb\+5 lb/.test(t) && /1\.25 lb\+2\.5 lb/.test(t) && /0\.5 lb\+1 lb/.test(t), t.slice(300, 700));
    // the sheets that open from these pages
    await h.ev(`(openMuscle("Quads"), 1)`); await h.page.waitForTimeout(200); await bad("the muscle sheet", "#muscle"); await h.ev(`(document.getElementById("muscle").remove(), 1)`);
    for (const n of ["Pendulum squat", LBM]) { await h.ev(`(openHistory({ ...rows.find(y => y.plain === ${JSON.stringify(n)}), s: [] }), 1)`); await h.page.waitForTimeout(150); const s = await h.page.evaluate(() => document.querySelector("#history").outerHTML.match(/\d kg\b/g)); check(`${who}, lb: no kg in the history of ${n}`, !s, s); }
    await h.ev(`(document.getElementById("history").remove(), 1)`);
    for (const kind of ["year", "five"]) { await go(h, "#progress/overview"); await h.page.evaluate(k => document.querySelector(`[data-recap=${k}]`).click(), kind); const all = [];
      for (let k = 0; k < 25; k++) { all.push(...await kgIn(h, "#rcap .rc-stage")); if (!await h.page.evaluate(() => { const b = document.querySelector("#rcap [data-rcgo='1']"); if (b) b.click(); return !!b; })) break; }
      check(`${who}, lb: no kg in the recap (${kind})`, !all.length, all); await h.page.evaluate(() => document.querySelector("#rcap [data-rcx]").click()); }
    if (vp[0] < 500) { await h.page.setViewportSize({ width: 320, height: 700 }); const wide = [];
      for (const [p, tab] of [["#progress/strength", "lifts"], ["#progress/strength", "compete"], ["#progress/strength", "totals"], ["#progress/review"], ["#plan/build"], ["#plan/ex"]]) { if (tab) await h.ev(`(stTab = "${tab}", 1)`); await go(h, p); await h.ev(`(${p === "#progress/review" ? "pWeek = 3, " : ""}render(), 1)`); await h.page.evaluate(() => document.querySelectorAll("#view details").forEach(d => { d.open = true; })); await h.page.waitForTimeout(150);
        if (await h.page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(p + " " + (tab || "")); }
      check(`${who}: no sideways scroll at 320 px in lb`, !wide.length, wide); await h.page.setViewportSize({ width: 390, height: 844 }); }
    // no signal, then a fast double tap on the tabs
    h.state.mode = "offline"; await go(h, "#progress/strength"); await h.page.evaluate(() => { for (const v of ["records", "totals", "lifts", "lifts"]) document.querySelector(`[data-sttabs] [data-v="${v}"]`).click(); }); await h.page.waitForTimeout(200);
    check(`${who}: with no signal and fast taps the anchor table is still in lb`, await text(h, ".dsanch h2") === "Anchor lifts, lb");
    check(`${who}: reading in lb changes no load`, await h.ev(`rows.find(y => y.week === 3 && y.plain === "Pendulum squat").load`) === "37.5");
    check(`${who}: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
  // kg, and stone (body weight in stone, loads in kg): nothing turns to pounds, and the anchor table names kg
  for (const w of ["kg", "st"]) {
    const h = await start(w, [390, 844], "#progress/overview"); await ready(h); await h.page.waitForTimeout(700); const lbs = [];
    check(`${w}: the year's total stays in kg`, /and [\d,]+ kg logged in 2026/.test(await text(h, ".rc-entry")));
    await go(h, "#progress/strength"); check(`${w}: Anchor lifts names kg in its heading`, await text(h, ".dsanch h2") === "Anchor lifts, kg", await text(h, ".dsanch h2"));
    const look = async n => { const t = await h.page.evaluate(L => [...document.querySelectorAll("#view tr,#view button,#view p,#view h2,#view .kpi,#view .nutlabel,#view .dsrow")].map(e => e.textContent).filter(t => /\d lb\b|, lb\b|lb lifted/.test(t) && !t.includes(L)), LBM); lbs.push(...t.map(x => n + ": " + x.slice(0, 80))); };
    for (const t of ["lifts", "records", "compete", "totals"]) { await h.ev(`(stTab = "${t}", render(), 1)`); await h.page.waitForTimeout(150); if (t === "records") check(`${w}: the records stay in kg`, /New best Week 3 · 37\.5 kg × 10/.test(await text(h, "#reca"))); await look(t); }
    for (const s of ["program", "build", "ex"]) { if (s === "ex") await h.ev(`(exPage = "Pendulum squat", 1)`); await go(h, "#plan/" + s); await h.page.waitForTimeout(300); if (s === "build") { const t = await text(h, "#ptplates"); check(`${w}: the plate table stays in kg`, /1\.25 kg\+2\.5 kg/.test(t) && /was [\d.]+ kg × /.test(t), t.slice(200, 420)); } await look(s); }
    check(`${w}: no load in lb`, !lbs.length, lbs.slice(0, 6)); check(`${w}: no errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
})();
