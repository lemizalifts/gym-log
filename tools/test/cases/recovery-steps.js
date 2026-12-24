/* Recovery build steps 5 to 7 (1.90.0): night marks and the baseline, the deload suggestion (R7) and the maintenance
   week (R9) in the Sunday review, Hunger in a cut. ("I feel ill" and pain actions have their own files.) */
const { open, check } = require("../lib.js");
const ci = c => [...c].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const fill = (D, n, f) => { for (let k = 0; k <= n; k++) { const row = D.daily[k] = D.daily[k] || []; while (row.length < 63) row.push(""); f(k, (c, v) => { row[ci(c)] = String(v); }); } };
const key = d => d.toISOString().slice(0, 10);
(async () => {
  /* ---- 1. night marks and the baseline (25 Jan 2027 = Daily index 46) ---- */
  const NOW = "2027-01-25T09:00:00", day = k => { const d = new Date("2027-01-25T12:00:00"); d.setDate(d.getDate() - (46 - k)); return key(d); };
  // HRV about 60 on every night; 6 baseline nights carry a mark
  const bad = [20, 22, 24, 26, 28, 30], hrv = k => 60 + (k % 3);
  const base = async marks => { const h = await open({ now: NOW, token: true, settings: { source: "Garmin" }, ls: { "gl.marks": marks }, mut: D => fill(D, 46, (k, put) => { put("U", hrv(k)); put("V", 50); put("AZ", 4); put("AC", 7.5); }) });
    const r = await h.ev(`(() => { const i = dailyIndexFor(today0()); const b = baseOfSig(i, "hrv"); return { i, n: b.n, ready: b.ready, out: [20, 21, 22, 23, 30].map(wearOut) }; })()`); r.errs = h.errs.slice(0, 2); await h.browser.close(); return r; };
  let a = await base({}); check("no marks: all 28 baseline nights count", a.i === 46 && a.n === 28 && !a.errs.length, a);
  const n0 = a.n;
  a = await base(Object.fromEntries(bad.map(k => [day(k), { alc: 1 }]))); check("alcohol marks: those 6 nights are left out", a.n === n0 - 6 && a.out[0] && !a.out[1], a);
  a = await base({ [day(20)]: { tz: 3 } }); check("3 zones east: 3 nights left out", a.out.join() === "true,true,true,false,false", a.out);
  a = await base({ [day(20)]: { tz: -4 } }); check("4 zones west: 2 nights left out", a.out.join() === "true,true,false,false,false", a.out);
  a = await base({ [day(20)]: { tz: 2 } }); check("2 zones: nothing left out", !a.out[0], a.out);
  a = await base({ [day(20)]: { heat: 1 } }); check("one hot night: kept", !a.out[0], a.out);
  a = await base(Object.fromEntries([18, 19, 20, 22].map(k => [day(k), { heat: 1 }]))); check("4 hot nights in 2 weeks: left out", a.out[0] && a.out[2] && !a.out[1], a.out);
  {
    const h = await open({ now: NOW, token: true, settings: { source: "Garmin", wearSince: day(40) }, mut: D => fill(D, 46, (k, put) => { put("U", hrv(k)); put("AZ", 4); }) });
    const b = await h.ev(`baseOfSig(dailyIndexFor(today0()), "hrv")`); check("new device 6 days ago: the baseline starts again", b.ready === false && b.n === 0, b);
    check("no page errors (new device)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
  /* V6 = N2 (Kyle 16 Dec): no "Last night" row; asked under HRV/RHR only when they are off; alcohol sits with Food */
  const tap = (h, sel) => h.page.evaluate(s => document.querySelector(s).click(), sel).then(() => h.page.waitForTimeout(150));
  const night = (today, ls) => open({ now: NOW, token: true, settings: { source: "Garmin" }, ls: ls || {}, mut: D => fill(D, 46, (k, put) => { put("U", k === 46 ? today : hrv(k)); put("V", 50); put("AZ", 4); put("AC", 7.5); }) });
  {
    const h = await night(61), q = s => h.page.evaluate(s => !!document.querySelector(s), s);
    const c0 = await h.ev(`[secCount(dailyIndexFor(today0()), "morning"), secCount(dailyIndexFor(today0()), "day")]`);
    check("V6: the old Last night row is gone", !(await q(".nightmarks")));
    check("V6: normal HRV and RHR: no night question", !(await q(".nightask")));
    check("V6: Alcohol today sits in the day section", await h.page.evaluate(() => !!document.querySelector('details[data-sec="day"] .nightfood')));
    check("Alcohol is one optional link, no daily Yes/No to answer (Kyle 16 Dec 18:56)", await h.page.evaluate(() => { const f = document.querySelector('.nightfood'); return f.querySelectorAll('button').length === 1 && !!f.querySelector('[data-rec="alcnext"][data-v="1"]') && !f.querySelector('[data-v="0"]'); }));
    await tap(h, '[data-rec="alcnext"][data-v="1"]');
    let m = await h.ev(`[markOf(dailyIndexFor(today0())), markOf(dailyIndexFor(today0()) + 1)]`);
    check("V6: Alcohol today = Yes marks the coming night, not last night", m[1].alc === 1 && !m[0].alc, m);
    const c1 = await h.ev(`[secCount(dailyIndexFor(today0()), "morning"), secCount(dailyIndexFor(today0()), "day")]`);
    check("V6: night marks never change the section counts", JSON.stringify(c0) === JSON.stringify(c1), [c0, c1]);
    await tap(h, '[data-rec="alcnext"][data-v="0"]'); m = await h.ev(`markOf(dailyIndexFor(today0()) + 1)`);
    check("Undo clears it", !m.alc && !m.noalc, m);
    check("no page errors (night, normal)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
  {
    const h = await night(30), txt = () => h.page.evaluate(() => (document.querySelector(".nightask") || {}).innerText || "");
    const t0 = await txt();
    check("V6: HRV far off normal: the question shows", /^Your HRV is off your normal today\. Was anything different last night\?/.test(t0) && /Nothing unusual/.test(t0) && /Hot room/.test(t0) && /Travel/.test(t0), t0);
    check("V6: no Alcohol chip there (it is asked with Food)", !/Alcohol/.test(t0), t0);
    await tap(h, '[data-rec="tz"]'); await tap(h, '[data-rec="tzn"][data-v="5"]'); await tap(h, '[data-rec="tzdir"][data-v="-1"]');
    const m = await h.ev(`markOf(dailyIndexFor(today0()))`); check("V6: Travel taps are stored for last night", m.tz === -5, m);
    check("V6: the box then says the night is marked", /Last night is marked/.test(await txt()));
    check("no page errors (night, off)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
  {
    const h = await night(30); await h.page.evaluate(() => document.querySelector('[data-rec="none"]').click()); await h.page.waitForTimeout(150);
    const t = await h.page.evaluate(() => document.querySelector(".nightask").innerText), m = await h.ev(`markOf(dailyIndexFor(today0()))`);
    check("V6: Nothing unusual closes the question and marks nothing", /nothing unusual/.test(t) && !m.alc && !m.tz && !m.heat && m.none === 1, [t, m]); await h.browser.close();
  }
  {
    const h = await open({ now: NOW, token: true, settings: { source: "None", hideF: ["U", "V"] } });
    check("no wearable fields on Today: no night question, no Alcohol today", await h.page.evaluate(() => !document.querySelector(".nightask, .nightfood"))); await h.browser.close();
  }
  /* ---- 2. deload suggestion R7 and maintenance week R9, review of week 5 on Sun 17 Jan 2027 (Daily index 38) ---- */
  {
    const NOW5 = "2027-01-17T10:00:00", I = 38, dk = k => { const d = new Date("2027-01-17T12:00:00"); d.setDate(d.getDate() - (I - k)); return key(d); };
    // two lifts, first set of weeks 3, 4, 5: 100 kg x 11, 10, 9 at RIR 1 (e1RM -4.8%); "big" = 11, 10, 8 (-7.1%)
    const lifts = big => D => { for (const n of ["Leg press (feet low)", "Pendulum squat"]) [[2, 12], [3, 11], [4, 10], [5, big ? 8 : 9]].forEach(([w, r]) => { const v = D.log.find(q => q[0] === String(w) && q[1] === "D1" && q[26] === n); while (v.length < 32) v.push(""); v[7] = "100"; v[8] = String(r); v[9] = "1"; v[29] = "100"; }); };
    const run = async (o = {}) => { const h = await open({ now: NOW5, hash: "#progress/review", token: true, settings: o.settings, ls: o.ls, mut: D => { (o.lifts === false ? () => {} : lifts(o.big))(D); fill(D, I, (k, put) => { put("AZ", o.steady ? 4 : k >= 18 ? 2 : 4); put("AC", 7.5); put("J", (90 - k * 0.05).toFixed(2)); if (o.kcal) put("K", o.kcal); if (o.hungry) put("BL", k >= 18 ? 4 : 2); }); } });
      const r = await h.ev(`(() => { const d = deloadSug(5), m = maintSug(5); return { pw: pWeek, d: d && { lvl: d.lvl, next: d.next, lifts: (d.lifts || []).map(l => l.n) }, m, sup: r7Support(${I}) }; })()`);
      r.txt = await h.page.evaluate(() => [...document.querySelectorAll("#rvdeload, #rvmaint")].map(e => e.innerText.replace(/\s+/g, " ")).join(" || ")); r.h = h; return r; };
    let a = await run(); check("review opens on week 5", a.pw === 5, a.pw);
    check("2 lifts down 4.8% + readiness under normal: deload week suggested for week 6", a.d && a.d.lvl === 2 && a.d.next === 6 && a.d.lifts.length === 2 && a.sup >= 7 && /A deload week is suggested/.test(a.txt) && /Every session stays in/.test(a.txt), { d: a.d, sup: a.sup, txt: a.txt });
    await a.h.page.evaluate(() => document.querySelector('[data-rec="dlyes"]').click()); await a.h.page.waitForTimeout(250);
    let s = await a.h.ev(`(() => { week = 6; day = "D1"; applyMode(); const rs = dayRows(6, "D1"), x = rs.find(y => y.plain === "Leg press (feet low)"), c = coach(x); return { dl: settings.deloadW, base: settings.deloadBase, sets: rs.map(y => [y.setsBase, y.sets]), rir: x.rir, why: c.why, load: c.load, wk7: dayRows(7, "D1").every(y => y.sets === (y.setsBase ?? y.sets)) }; })()`);
    check("Use it: week 6 has about 40% fewer sets, the same load, RIR 3-4", s.dl.join() === "6" && s.sets.every(([b, n]) => n === Math.max(1, Math.round(b * 0.6))) && s.rir === "3–4" && /^Deload/.test(s.why) && s.load === 100 && Object.keys(s.base[6]).length === 2, s);
    let t = await a.h.page.evaluate(() => document.querySelector("#rvdeload").innerText); check("the review shows it is set, with Undo", /Deload week set for week 6/.test(t) && /Undo/i.test(t), t);
    await a.h.page.evaluate(() => document.querySelector('[data-rec="dlundo"]').click()); await a.h.page.waitForTimeout(200);
    check("Undo takes the deload week off", (await a.h.ev(`(settings.deloadW || []).length`)) === 0);
    await a.h.page.evaluate(() => document.querySelector('[data-rec="dlno"]').click()); await a.h.page.waitForTimeout(200);
    check("Skip: no suggestion for 2 weeks", (await a.h.ev(`deloadSug(5) === null && deloadSug(6) === null && settings.deloadSkip === 6`)) === true);
    check("no page errors (deload)", !a.h.errs.length, a.h.errs.slice(0, 2)); await a.h.browser.close();
    a = await run({ steady: true }); check("lifts down, check-ins normal: no deload suggestion", a.d === null && a.txt === "", { d: a.d, sup: a.sup }); await a.h.browser.close();
    a = await run({ lifts: false }); check("check-ins down, lifts fine: no deload suggestion", a.d === null, a.d); await a.h.browser.close();
    a = await run({ settings: { illLog: [[dk(22), dk(23)]] } }); check("an \"I feel ill\" span that ended 15 days ago (7 days after it are still out): no deload suggestion", a.d === null, a.d); await a.h.browser.close();
    a = await run({ settings: { deloadW: [4] } }); check("deload 2 weeks ago: no new suggestion yet", a.d === null, a.d); await a.h.browser.close();
    // cut: the lift threshold is 5%
    a = await run({ settings: { goals: ["fatloss"] } }); check("fat loss goal, lifts down 4.8%: under the 5% line, no deload", a.d === null, a.d);
    check("fat loss goal, readiness alone: no maintenance week", a.m === null, a.m); await a.h.browser.close();
    a = await run({ settings: { goals: ["fatloss"] }, big: true }); check("fat loss goal, lifts down 7% + readiness, hunger quiet: the deload week only", a.d && a.d.lvl === 2 && /deload week is suggested/.test(a.txt) && !/maintenance/.test(a.txt), a.txt); await a.h.browser.close();
    a = await run({ settings: { goals: ["fatloss"] }, hungry: true });
    check("fat loss goal, hunger up + readiness down for 2 weeks: maintenance week suggested", a.m && a.m.hunger && a.m.ready && !a.m.perf && /A week at maintenance calories is suggested/.test(a.txt) && /Train as planned/.test(a.txt), { m: a.m, txt: a.txt });
    check("targets set by hand: no Use it button, the card says so", !/USE IT/i.test(a.txt) && /set by hand/.test(a.txt), a.txt); await a.h.browser.close();
    a = await run({ settings: { goals: ["fatloss"], age: "15" }, hungry: true }); check("under 18: no maintenance-week card, the target is already at maintenance (Fuel 24A.19)", a.m === null && !/maintenance/.test(a.txt), a.txt); await a.h.browser.close();
    a = await run({ settings: { goals: ["fatloss"], nutri: "auto", height: "180", weight: "90", age: "30", gender: "male" }, hungry: true, big: true, kcal: 2000 });
    check("all three flagged: maintenance week and deload week together", /maintenance calories is suggested/.test(a.txt) && /deload week is suggested/.test(a.txt), a.txt);
    const before = await a.h.ev(`(() => { const n = nutriPlan(); return { kcal: n.kcal, maint: n.maint, adj: n.adj, prot: n.pPer }; })()`);
    await a.h.page.evaluate(() => document.querySelector('[data-rec="mwyes"]').click()); await a.h.page.waitForTimeout(900);
    const after = await a.h.ev(`(() => { const n = nutriPlan(); return { kcal: n.kcal, maint: n.maint, adj: n.adj, mw: n.mw, wk: settings.maintWk, tgt: num(tgt("Calorie target, now")), prot: n.pPer }; })()`);
    check("Use it: calories go to maintenance for 7 days, protein stays the same", before.adj < 0 && before.kcal < before.maint - 100 && after.mw && Math.abs(after.kcal - after.maint) <= 10 && after.tgt === after.kcal && after.wk.from === "2027-01-17" && after.wk.to === "2027-01-23" && after.prot === before.prot && after.prot > 1.6, { before, after });
    t = await a.h.page.evaluate(() => document.querySelector("#rvmaint").innerText); check("the review shows the week is on", /Maintenance week is on/.test(t), t);
    check("a target write went to the sheet", a.h.writes.some(w => /Targets!B/.test(w)), a.h.writes.length);
    check("no page errors (maintenance)", !a.h.errs.length, a.h.errs.slice(0, 2)); await a.h.browser.close();
    // 9 days later the week is over: the cut target is back, and no new suggestion for 14 days
    const h = await open({ now: "2027-01-26T10:00:00", token: true, settings: { goals: ["fatloss"], nutri: "auto", height: "180", weight: "90", age: "30", gender: "male", maintWk: after.wk } });
    const later = await h.ev(`(() => { const n = nutriPlan(); return { adj: n.adj, mw: n.mw, sug: maintSug(6) }; })()`); check("after the week: the cut target is back by itself", later.adj < 0 && !later.mw && later.sug === null, later); await h.browser.close();
  }
  /* ---- 3. hunger is asked only in a cut ---- */
  {
    let h = await open({ now: "2026-12-21T09:00:00", token: true, settings: { goals: ["fatloss"] } });
    check("fat loss goal: Hunger is on the morning check-in", await h.page.evaluate(() => !!document.querySelector('[data-col="BL"]')));
    await h.page.evaluate(() => document.querySelector('.chips[data-col="BL"] button[data-v="4"]').click()); await h.page.waitForTimeout(200);
    await h.page.waitForTimeout(700); check("a Hunger tap goes to Daily column BL", (await h.ev(`dval(dailyIndexFor(today0()), "BL")`)) == 4 && h.writes.some(w => /Daily!BL17/.test(w)), h.writes.slice(-1)); await h.browser.close();
    h = await open({ now: "2026-12-21T09:00:00", token: true, settings: { goals: ["muscle"] } });
    check("muscle goal: no Hunger field", await h.page.evaluate(() => !document.querySelector('[data-col="BL"]'))); await h.browser.close();
  }
  /* ---- 4. ill days and the streak; pain and step-back sessions stay out of the first-set rule ---- */
  {
    const all = D => { for (const v of D.log.filter(r => ["1", "2"].includes(r[0]) && /^D[1-6]$/.test(r[1]) && !(r[0] === "1" && r[1] === "D2"))) { while (v.length < 32) v.push(""); v[7] = "50"; v[8] = "10"; v[9] = "2"; v[29] = "50"; } };
    let h = await open({ now: "2026-12-30T09:00:00", token: true, mut: all });   // Wed of week 3: weeks 1 and 2 done but Tue of week 1
    const s0 = await h.ev(`streaks().weeks`); await h.browser.close();
    h = await open({ now: "2026-12-30T09:00:00", token: true, mut: all, settings: { illLog: [["2026-12-15", "2026-12-15"]] } });
    const s1 = await h.ev(`streaks().weeks`); check("an open planned day ends its week on target; an ill day does not", s0 === 1 && s1 === 2, { s0, s1 });
    const r = await h.ev(`(() => { const x = rows.find(y => y.week === 4 && y.day === "D1"); x.flag = "P4"; const a = painHi(x); x.flag = "P2 G"; const b = painHi(x); settings.ill = { from: "2026-12-01", kind: "body", better: "2026-12-03", s2: "4|D1" }; return { a, b, c: illSess(x), d: illSess(rows.find(y => y.week === 5 && y.day === "D1")), dl: [isDl(9), isDl(6)] }; })()`);
    check("pain 3+ and step-back sessions are marked as left out", r.a && !r.b && r.c && !r.d && r.dl[0] && !r.dl[1], r); await h.browser.close();
  }
})();
