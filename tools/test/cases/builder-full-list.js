/* Kyle 24 Dec: the plan builder may use the app's whole exercise list (exercises.js), not only the Library tab. Well-known lifts and lifts
   the person already logs come first; equipment, "Not available", pain, age and training age still decide. A plan in use never changes. */
const { open, check } = require("../lib.js");
const OWN = { sheetMode: "own", sheetId: "friend-sheet", sheetReady: true, goals: ["muscle"], dob: "1996-06-01", ageOk: { band: "adult" } };
const go = (set, o = {}) => open({ now: "2026-12-14T09:00:00", token: true, settings: { ...OWN, ...set }, ...o });
const names = o => `pbBuild(Object.assign(pbDefaults(), { exp: "new", days: 3, mins: 60, kit: "full", pri: [], inj: [], weeks: 9 }, ${JSON.stringify(o)})).ses.flatMap(s => s.ex.map(x => x.name))`;
const SKILL = /planche|maltese|muscle-up|lever|flag|[lv]-sit|ghd|toes-to-bar|\bhold\b|carry|kipping|climb/i;
const HARD = /^(weighted |neutral-grip )?(pull|chin)-up|^weighted dip|parallel bars|shrimp|pistol squat$|nordic|razor|ab wheel/i;
(async () => {
  let h = await go({});
  const lib = new Set(await h.ev("libList().map(e => e.name)"));
  let n = await h.ev(names({}));
  check("new lifter, full gym: the plan uses lifts from outside the Library tab", n.some(x => !lib.has(x)), n);
  check("new lifter, full gym: well-known lifts (chest press, leg press, pulldown, row)", [/chest press/i, /leg press/i, /pulldown/i, /row/i].every(r => n.some(x => r.test(x))), n);
  check("new lifter, full gym: a leg curl and a Romanian deadlift", /leg curl/i.test(n.join()) && /romanian/i.test(n.join()), n);

  // every kit, days, level and priority: no skill, hold or carry; enough exercises; the equipment rule holds
  const bad = [], kits = [], short = [], twice = [];
  for (const kit of ["full", "db", "mc", "bw"]) for (const exp of ["new", "adv"]) for (const days of [2, 3, 4, 6]) for (const pri of [[], ["Chest", "Back", "Quads"], ["Glutes", "Hamstrings", "Biceps"]]) {
    const r = await h.ev(`(() => { const p = pbBuild(Object.assign(pbDefaults(), { exp: "${exp}", days: ${days}, mins: 75, kit: "${kit}", pri: ${JSON.stringify(pri)}, inj: [], weeks: 9 }));
      return { ex: p.ses.map(s => s.ex.map(x => x.name)), off: p.ses.flatMap(s => s.ex.filter(x => !kitHas("${kit}", eqOf(x.name))).map(x => x.name)), warn: p.warn.filter(t => /fits this equipment/.test(t)) }; })()`), t = [kit, exp, days, pri[0]].join(" ");
    r.ex.flat().forEach(x => { if (SKILL.test(x) || (exp === "new" && HARD.test(x))) bad.push(t + ": " + x); });
    kits.push(...r.off); if (r.warn.length || r.ex.some(s => !s.length)) short.push(t + ": " + r.warn.join()); r.ex.forEach(s => { if (new Set(s).size < s.length) twice.push(t); });
  }
  check("96 plans: no gymnastic skill, hold or carry, and nothing too hard for a new lifter", !bad.length, bad.slice(0, 8));
  check("96 plans: only lifts for the equipment picked", !kits.length, kits.slice(0, 8));
  check("96 plans: every muscle has an exercise, no session has the same lift twice", !short.length && !twice.length, [short.slice(0, 4), twice.slice(0, 4)]);

  // the movements of a week, in 72 first-year plans (Kyle's card 24 Dec: 72 of 72 had no pulldown and no overhead press)
  const mv = await h.ev(`(() => { const R = { n: 0, miss: [], unsaid: [], two: [], knee: [], same: 0, swap: [] };
    const M = { squat: [/squat|leg press|lunge|step-up/i, "squat or leg press"], hinge: [/romanian|deadlift|back extension|hamstring bridge/i, "hip hinge"], row: [/\\brow\\b/i, "row"], down: [/pulldown|pull-up|chin-up|pullover/i, "pulldown or pull-up"], press: [/overhead press|shoulder press|pike push-up/i, "overhead press"] };
    for (const kit of ["full", "mc", "db", "bw"]) for (const days of [1, 2, 3, 4, 5, 6]) for (const mins of [45, 60, 75]) { R.n++; const t = [kit, days, mins].join(" "), mk = inj => { settings.issues = inj; settings.issueType = {}; return pbBuild(Object.assign(pbDefaults(), { exp: "new", days, mins, kit, pri: [], inj, weeks: 9 })); };
      const p = mk([]), names = p.ses.flatMap(s => s.ex.map(x => x.name)), k = mk(["knee"]);
      for (const m in M) if (!names.some(n => M[m][0].test(n))) { R.miss.push(t + " " + m); if (!p.warn.some(w => w.includes("no " + M[m][1]) || w.includes("No " + M[m][1]))) R.unsaid.push(t + " " + m); }
      if (p.ses.some(s => s.ex.filter(x => /leg press|hack squat|pendulum|belt squat/i.test(x.name)).length > 1)) R.two.push(t);
      if (k.ses.some(s => s.ex.filter(x => x.group === "Quads").length > 1)) R.knee.push(t);
      if (kit === "full" && days === 3 && JSON.stringify(k.ses.map(s => s.ex.map(x => x.name))) === JSON.stringify(p.ses.map(s => s.ex.map(x => x.name)))) R.same++; }
    settings.issues = []; return R; })()`);
  check("72 first-year plans: only 1-day plans and short bodyweight plans miss a movement, and each plan that misses one says so", mv.n === 72 && mv.miss.every(x => / 1 |^bw \d 45/.test(x)) && !mv.unsaid.length, [mv.miss, mv.unsaid.slice(0, 5)]);
  check("72 first-year plans: never two squat machines in one session", !mv.two.length, mv.two);
  check("72 first-year plans, knee pain: one quad lift a session, and the plan is not the same as without pain", !mv.knee.length && !mv.same, [mv.knee, mv.same]);
  for (const [inj, re] of [["shoulder", /shoulder press|overhead|\bdip/i], ["back", /romanian|deadlift|back extension|bent-over/i], ["elbow", /skull|overhead.*extension/i]]) {
    n = await h.ev(names({ exp: "adv", days: 5, inj: [inj] })); check(`${inj} pain: no lift that loads it`, !n.some(x => re.test(x)), n); }

  // setup says the plan "leaves out lifts that load a sore place": 192 plans, also for a person who has these lifts in the Library (27 Dec)
  const sore = await h.ev(`(() => { const R = {}; settings.issueType = {}; for (const inj of ["back", "shoulder"]) { const S = new Set(); settings.issues = [inj]; for (const kit of ["full", "db", "mc", "bw"]) for (const exp of ["new", "int", "adv"]) for (const style of ["", "power"]) for (const days of [2, 3, 4, 6])
    pbBuild(Object.assign(pbDefaults(), { exp, days, mins: 75, kit, style, pri: [], inj: [inj], weeks: 9 })).ses.forEach(s => { if (!s.ex.length) S.add("EMPTY " + [kit, exp, style, days]); s.ex.forEach(x => S.add(x.name)); }); R[inj] = [...S]; }
    R.said = pbBuild(Object.assign(pbDefaults(), { exp: "int", days: 3, mins: 75, kit: "db", pri: [], inj: ["shoulder"], weeks: 9 })).warn;
    settings.issues = []; return R; })()`);
  const soreBad = { back: /barbell squat|back squat|low-bar|high-bar|EMPTY/i, shoulder: /pullover|incline DB curl|paused bench|barbell bench|wide overhand|wide push|EMPTY/i };
  for (const k in soreBad) check(`${k} pain, 96 plans: no lift that the Equipment book tells to swap, and no empty session`, !sore[k].some(x => soreBad[k].test(x)), sore[k].filter(x => soreBad[k].test(x)));
  check("shoulder pain, dumbbells: the plan says that pain, not time, leaves out the pulldown", sore.said.some(w => /pulldown.*pain you marked/i.test(w)) && !sore.said.some(w => /pulldown.*no room/i.test(w)), sore.said);
  const typed = await h.ev(`(() => { const out = {}; settings.issueType = {};
    for (const [inj, ns] of Object.entries({ back: ["Squat", "BB squat", "Paused squat", "Safety bar squat", "Meadows row", "Reverse-band squat", "Bulgarian squat", "Front squat", "DB box squat", "Bodyweight box squat", "Smith machine squat", "Belt squat"], shoulder: ["Bench", "Flat bench", "Wide grip pulldown", "Spoto press", "Incline hammer curl", "Incline DB press (45 deg)", "Neutral grip bench press", "Dumbell bench press", "Smith bench press", "Lying ham curl", "Incline DB press (30 deg)", "Leg press (45 deg)", "EZ-bar skull crusher"] })) { settings.issues = [inj]; const f = plApi.pbFits({ kit: "full", inj: [inj] }); out[inj] = ns.filter(n => !f({ name: n })); }
    settings.issues = []; return out; })()`);
  check("typed names: the same lifts go, the ones the book advises stay", typed.back.join() === "Squat,BB squat,Paused squat,Safety bar squat,Meadows row,Reverse-band squat" && typed.shoulder.join() === "Bench,Flat bench,Wide grip pulldown,Spoto press,Incline hammer curl,Incline DB press (45 deg)", typed);
  check("back pain keeps leg press and goblet squat; shoulder pain keeps the dumbbell bench and 30 degree incline press", ["Leg press (feet mid)", "Goblet squat"].every(x => sore.back.includes(x)) && ["DB bench press", "Incline DB press (30 deg)"].every(x => sore.shoulder.includes(x)), sore);

  // the gates
  n = await h.ev(`(settings.avoid = ["Machine chest press", "Hack squat", "Leg press (feet mid)"], ${names({})})`);
  check('"Not available" stays out of a new plan', !n.some(x => ["Machine chest press", "Hack squat", "Leg press (feet mid)"].includes(x)), n);
  n = await h.ev(`(settings.avoid = [], settings.gyms = [{ id: "g1", name: "Home", has: { "Machine chest press": false, "Seated cable row": false } }], settings.gymMain = "g1", ${names({})})`);
  check("a lift that the main gym does not have stays out of a new plan", !n.some(x => ["Machine chest press", "Seated cable row"].includes(x)), n);
  n = await h.ev(`(settings.gyms = [], settings.gymMain = "", settings.issueType = {}, ${names({ exp: "adv", kit: "bw", days: 4, inj: ["knee"] })})`);
  check("knee pain, bodyweight: no lunge, split squat, pistol, shrimp or Nordic", !n.some(x => /lunge|split|pistol|shrimp|nordic|sissy|jump/i.test(x)), n);
  await h.browser.close();
  for (const [who, set] of [["age 15", { dob: "2011-06-01", ageOk: { band: "teen", guardian: true }, exp: "3plus" }], ["age 65", { dob: "1961-06-01", exp: "3plus" }]]) {
    h = await go(set); const all = [];
    for (const kit of ["full", "db", "mc", "bw"]) all.push(...await h.ev(names({ exp: "adv", kit, days: 4, pri: ["Back", "Chest", "Quads"] })));
    check(`${who}, "3+ years": the plan has no lift that needs strength or skill first`, all.length > 60 && !all.some(x => HARD.test(x) || SKILL.test(x)), all.filter(x => HARD.test(x) || SKILL.test(x))); await h.browser.close(); }

  // a lift that the person logs leads its muscle, also when it is hard or rare
  const log = (D, list) => { const w1 = D.log.filter(v => +v[0] === 1); list.forEach((nm, i) => { const v = w1[i]; while (v.length < 34) v.push(""); v[2] = nm; v[26] = nm; v[7] = "20"; v[8] = "8"; v[9] = "2"; v[29] = "20"; }); };
  h = await go({}, { mut: D => log(D, ["DB bench press", "Weighted pull-up", "Pendulum squat"]) });
  n = await h.ev(names({}));
  check("lifts the person logs come first (DB bench press, weighted pull-up, pendulum squat)", ["DB bench press", "Weighted pull-up", "Pendulum squat"].every(x => n.filter(y => y === x).length === 2), n);
  await h.browser.close();

  // what the person has does not break the rules (two reviews, 24 Dec)
  const plan2 = (o, D) => go(o.set || {}, { mut: D });
  for (const age of [15, 65]) {
    h = await plan2({ set: { dob: `${2026 - age}-06-01`, exp: "3plus", ageOk: { band: age < 18 ? "teen" : "adult", guardian: true } } }, D => { D.lib.push(["Weighted Pull Up", ...D.lib.find(v => v[0] === "Weighted pull-up").slice(1)], ["Ring dips weighted", ...D.lib.find(v => /^Weighted dip/.test(v[0])).slice(1)]); });
    n = await h.ev(names({ exp: "adv", days: 4 })); check(`age ${age}: hard lifts with their own spelling in the Library stay out too`, !n.some(x => /pull ?up|dips/i.test(x)), n); await h.browser.close(); }
  h = await plan2({}, D => log(D, ["Face pull", "DB pullover", "DB fly"]));
  n = await h.ev(names({ exp: "adv", days: 4 }));
  check("logged face pull and pullover do not take the place of rows, pulldowns and lateral raises", n.some(x => /\brow\b/i.test(x)) && n.some(x => /pulldown/i.test(x)) && n.some(x => /lateral raise/i.test(x)), n);
  const chest = await h.ev(`plApi.pbPool(Object.assign(pbDefaults(), { exp: "adv", kit: "db", inj: [] })).Chest.map(e => [e.name, e.r])`), fly = chest.findIndex(x => x[0] === "DB fly");
  check("a logged DB fly comes before every rare press", fly >= 0 && chest.some(x => x[1] > 2) && fly < chest.findIndex(x => x[1] > 2), [fly, chest.slice(0, 10)]);
  n = await h.ev(names({ exp: "adv", days: 5, kit: "db", pri: ["Triceps"], inj: ["elbow"] }));
  check("elbow pain: no lying, overhead or bodyweight triceps extension", !n.some(x => /skull|lying.*extension|overhead.*extension|bodyweight triceps|tate/i.test(x)), n);
  const calf = await h.ev(`pbBuild(Object.assign(pbDefaults(), { exp: "new", days: 1, mins: 75, kit: "db", pri: ["Hamstrings", "Calves"], inj: [], weeks: 9 })).ses.map(s => s.ex.map(x => x.name).filter(x => /single-leg.*calf/i.test(x)).length)`);
  check("one session never has the single-leg calf raise twice", calf.every(x => x <= 1), calf);
  await h.browser.close();

  // a plan in use: a reload, a week change and a build that is not saved leave the same exercises
  h = await go({}, { sheet: true, ls: { "gl.migCred2": { "friend-sheet": 1 } } });   // the one-time credit update (migCred) already ran, so each Library write here comes from the plan
  const plan = "JSON.stringify([D.prog.map(v => [v[0], v[3]]), rows.map(x => [x.week, x.day, x.plain])])", libN = "libList().map(e => e.name)", p0 = await h.ev(plan), l0 = await h.ev(libN);
  await h.ev(`location.hash = "#plan/build"`); await h.page.waitForTimeout(700); await h.page.evaluate(() => document.querySelector("#view .pbgo").click()); await h.page.waitForTimeout(400);
  check("plan in use: Build alone changes no plan row and no Library row", await h.ev(plan) === p0 && (await h.ev(libN)).length === l0.length);
  await h.ev("week = 4, render()"); check("plan in use: week 4 has the same exercises", await h.ev(plan) === p0);
  await h.page.reload(); await h.page.waitForTimeout(1200); check("plan in use: a reload gives the same exercises", await h.ev(plan) === p0);

  // Use as my plan: the lifts of the plan that were not in the Library are added there, nothing else
  await h.ev(`location.hash = "#plan/build"`); await h.page.waitForTimeout(700); await h.page.evaluate(() => document.querySelector("#view .pbgo").click()); await h.page.waitForTimeout(400);
  // as in a new sheet from the template: this row's first credit is a formula that looks the lift up in the plan
  const [fRow, fC] = await h.ev(`(() => { const i = D.lib.findIndex(v => v[0] && +v[2] && !pb.plan.ses.some(s => s.ex.some(x => x.name === v[0]))); return [i + 5, +D.lib[i][2]]; })()`); h.sheet.set(h.sheet.tabs.get("Library"), fRow - 1, 1, "=N(INDEX(Program!$U$5:$U$45,MATCH($A5,Program!$Q$5:$Q$45,0)))");
  const want = await h.ev("[...new Set(pb.plan.ses.flatMap(s => s.ex.map(x => x.name)))]");
  await h.page.evaluate(() => document.querySelector("[data-act=pbuse]").click()); await h.page.waitForTimeout(2500);
  const sheet = (h.sheet.read("Library!A5:A400") || []).map(r => r[0]).filter(Boolean), added = sheet.filter(x => !l0.includes(x)), due = want.filter(x => !l0.some(y => y.toLowerCase() === x.toLowerCase()));
  check("Use as my plan: the sheet's Library gets the new lifts of the plan and no others", added.length > 0 && added.slice().sort().join() === due.slice().sort().join(), { added, due });
  // the plan's own row holds the lift's real muscle credits (helpers too) and two quick swaps, also for a lift that came from the full list
  const w0 = h.writes.flatMap(w => [...w.matchAll(/Library!B(\d+):T/g)].map(m => +m[1])).filter(r => r - 5 < l0.length);
  check("Use as my plan: Library rows whose credits are formulas become numbers when their lift is not in the plan; no other old row is written", w0.join() === String(fRow) && +h.sheet.read(`Library!C${fRow}:C${fRow}`)[0][0] === fC && !/=/.test(JSON.stringify(h.sheet.read(`Library!B${fRow}:T${fRow}`))), [w0, fRow]);
  const row = (h.sheet.read("Program!A5:AM45") || []).find(r => r[3] === "Machine chest press"), cr = await h.ev(`catOf("Machine chest press").cred.slice(0, 19)`);
  check("Use as my plan: a lift from the full list keeps its helper muscles in the plan", !!row && cr.every((v, k) => (+row[20 + k] || 0) === v) && cr.includes(0.5), row && row.slice(20));
  check("Use as my plan: it has two quick swaps", !!row && !!row[4] && !!row[5], row && row.slice(3, 6));
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // quick swaps leave out lifts that load the sore place, and lifts too hard for a new lifter
  h = await go({ issues: ["knee", "shoulder"], issueType: {} }, { sheet: true, ls: { "gl.migCred2": { "friend-sheet": 1 } } });
  await h.ev(`plApiLoad().then(() => writePlan(pbBuild(Object.assign(pbDefaults(), { exp: "new", days: 4, mins: 75, kit: "full", pri: [], weeks: 9 }))))`); await h.page.waitForTimeout(500);
  const sw = (h.sheet.read("Program!A5:F45") || []).filter(r => r[3]).flatMap(r => [r[4], r[5]]).filter(Boolean);
  check("quick swaps: none loads the sore knee or shoulder, none is too hard for a new lifter", sw.length > 20 && !sw.some(x => /lunge|split|step-up|sissy|shoulder press|overhead press|\bdip/i.test(x) || HARD.test(x)), sw);
  await h.browser.close();

  // a quick swap that is not in the Library, picked through the search, is saved with its own muscle credits, not with those of the lift it replaces
  h = await go({ issues: [], issueType: {} }, { sheet: true, ls: { "gl.migCred2": { "friend-sheet": 1 } } });
  await h.ev(`plApiLoad().then(() => writePlan(pbBuild(Object.assign(pbDefaults(), { exp: "new", days: 3, mins: 60, kit: "db", pri: [] })))).then(() => loadAll()).then(() => 1)`); await h.page.waitForTimeout(800);
  const alt = await h.ev(`(() => { for (const x of rows) { if (x.week !== 1) continue; const p = prog[x.orig] || {}, me = libList().find(e => e.name === x.plain); for (const a of [p.alt1, p.alt2]) { const c = a && catOf(a); if (c && me && !libList().some(e => e.name.toLowerCase() === a.toLowerCase()) && c.cred.join() !== me.cred.join()) return { r: x.r, day: x.day, a, cred: c.cred }; } } return null; })()`);
  check("search a quick swap: the plan has one that is not in the Library and trains other helper muscles", !!alt, alt);
  await h.ev(`location.hash = "#train"`); await h.ev(`week = 1; day = "${alt.day}"; curEx = slideIx(dayRows(week, day), rows.find(x => x.r === ${alt.r})); render(); 1`); await h.page.waitForTimeout(600);
  await h.page.evaluate(r => { const i = window.__i = [...document.querySelectorAll("#view .card[data-i] select[data-a=swap]")].find(s => +s.closest(".card").dataset.i === r); i.value = "__other"; i.dispatchEvent(new Event("change", { bubbles: true })); }, await h.ev(`rows.findIndex(x => x.r === ${alt.r})`)); await h.page.waitForTimeout(500);
  await h.page.fill("#pSearch", alt.a); await h.page.waitForTimeout(500); await h.page.evaluate(n => [...document.querySelectorAll("#plist [data-pick]")].find(b => b.dataset.pick === n).click(), alt.a); await h.page.waitForTimeout(2500);
  const li = (h.sheet.read("Library!A5:A400") || []).findIndex(r => r[0] === alt.a), got = li < 0 ? null : await h.ev(`libCredOf(${JSON.stringify((h.sheet.read(`Library!A${li + 5}:AL${li + 5}`) || [])[0])})`);
  check("search a quick swap: the Library row holds the lift's own credits", !!got && got.join() === alt.cred.join(), { alt, got });
  check("search a quick swap: no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // a row of the person's own in the Library, in capitals and with their own credits, on a sheet that already has the new credits
  h = await go({}, { sheet: true, ls: { "gl.migCred2": { "friend-sheet": 1 } }, mut: D => { const v = Array(38).fill(""); v[0] = "MACHINE CHEST PRESS"; v[1] = "0.25"; v[2] = "1"; v[14] = v[15] = v[16] = "0.5"; D.lib.push(v); } });
  await h.ev(`location.hash = "#plan/build"`); await h.page.waitForTimeout(700); await h.page.evaluate(() => document.querySelector("#view .pbgo").click()); await h.page.waitForTimeout(400);
  await h.page.evaluate(() => document.querySelector("[data-act=pbuse]").click()); await h.page.waitForTimeout(2500);
  const mine = (h.sheet.read("Library!A5:E400") || []).filter(v => /^machine chest press$/i.test(v[0])), used = (h.sheet.read("Program!A5:AM45") || []).find(v => /^machine chest press$/i.test(v[3]));
  check("Use as my plan: a Library row in other capitals stays one row, and the plan takes the person's own credits", mine.length === 1 && +mine[0][1] === 0.25 && +mine[0][2] === 1 && !!used && +used[20] === 0.25 && +used[21] === 1, [mine, used && used.slice(16, 26)]);
  await h.browser.close();
})();
