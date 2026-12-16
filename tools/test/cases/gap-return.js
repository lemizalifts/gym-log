/* 1.97.0: Log column AV "Done at", rule R12 (back after a gap, per muscle), the time-of-day match of the first-set rule,
   and the one-time move of Hunger from the phone to Daily column BL. */
const { open, check, logSet } = require("../lib.js");
const NOW = "2027-01-11T18:10:00";   // Monday of week 5, session D1 (quads)
const LIFTS = ["Leg press (feet low)", "Pendulum squat"];
// weeks 3 and 4 logged at 100 kg x 12 (RIR 1); stamps = (days before NOW, hour); week 5 optional first set
const seed = (o = {}) => D => { for (const n of LIFTS) [[3, 12], [4, 12], ...(o.w5 ? [[5, o.w5]] : [])].forEach(([w, r]) => { const v = D.log.find(q => q[0] === String(w) && q[1] === "D1" && q[26] === n); while (v.length < 48) v.push("");
    v[7] = "100"; v[8] = String(r); v[9] = "1"; v[29] = "100"; if (w < 5) { v[10] = "11"; v[11] = "1"; v[12] = "10"; v[13] = "1"; v[30] = v[31] = "100"; }
    if (o.last != null) { const d = new Date(NOW); d.setDate(d.getDate() - (w === 5 ? 0 : o.last + (4 - w) * 7)); const hh = w === 5 ? o.h5 : 18; v[47] = d.toISOString().slice(0, 10) + "T" + String(hh).padStart(2, "0") + ":00"; } }); };
const look = async o => { const h = await open({ now: NOW, hash: "#train", token: true, mut: seed(o) });
  const r = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === "Leg press (feet low)"); curEx = slideIx(dayRows(week, day), x); render(); const c = coach(x); return { week, day, gap: x.gap, sets: x.sets, base: x.setsBase, note: x.modeNote, load: c.load, fail: failDue(x), calf: (dayRows(week, day).find(y => /calf/i.test(y.plain)) || {}).gap }; })()`);
  await h.page.waitForTimeout(250); r.card = await h.page.evaluate(() => [...document.querySelectorAll(".card")].find(c => /Leg press/.test(c.innerText)).querySelector(".coach")?.innerText || ""); r.val = await h.page.evaluate(() => [...document.querySelectorAll(".card")].find(c => /Leg press/.test(c.innerText)).querySelector("[data-a=load]").value); r.errs = h.errs.slice(0, 2); await h.browser.close(); return r; };
(async () => {
  let a = await look({ last: 7 }); check("week 5 D1 is open", a.week === 5 && a.day === "D1", a);
  check("quads trained 7 days ago: no change", !a.gap && a.sets === a.base && !a.errs.length, a);
  a = await look({}); check("no \"Done at\" stamps (old rows): no change", !a.gap && a.sets === a.base, a);
  a = await look({ last: 20 }); check("quads last trained 20 days ago: 1 set fewer, about 10% less load, no failure set", a.gap === 20 && a.sets === a.base - 1 && /back after 20 days · 1 set fewer/.test(a.note) && !a.fail, a);
  check("the card says why and fills the lighter load", /about 10% today · quads last trained 20 days ago/.test(a.card) && +a.val < 100 && +a.val >= 85, { card: a.card, val: a.val, coach: a.load });
  check("another muscle of the session with no stamp is not changed", !a.calf, a.calf);
  a = await look({ last: 41 }); check("41 days: half the sets, about 25% less load", a.gap === 41 && a.sets === Math.max(1, Math.round(a.base * 0.5)) && /about 25% today/.test(a.card) && +a.val <= 80 && +a.val >= 70, a);
  check("training words only", !/detrain|atrophy|injur|medical/i.test(a.card + a.note), a.card);
  // "Done at" is written with the first set
  {
    const h = await open({ now: NOW, hash: "#train", token: true, mut: seed({ last: 7 }) });
    const i = await h.ev(`rows.indexOf(dayRows(week, day).find(y => y.plain === "Leg press (feet low)"))`);
    await h.ev(`curEx = slideIx(dayRows(week, day), rows[${i}]); render()`); await h.page.waitForTimeout(200);
    await logSet(h, i, 0, 10, 2, 100); await h.page.waitForTimeout(900);
    const at = await h.ev(`rows[${i}].at`), r = await h.ev(`rows[${i}].r`);
    check("first set: the row gets its date and time", at === "2027-01-11T18:10", at);
    check("it is written to Log column AV as text", h.writes.some(w => w.includes("Log!AS" + r + ":AV" + r) && w.includes("'2027-01-11T18:10")), h.writes.length);
    check("it is in the phone cache too", (await h.ev(`D.log[${r} - 5][47]`)) === "2027-01-11T18:10");
    await h.page.clock.fastForward(20 * 60 * 1000); await logSet(h, i, 1, 9, 2, 100); await h.page.waitForTimeout(700);
    check("a later set does not move the stamp", (await h.ev(`rows[${i}].at`)) === "2027-01-11T18:10");
    check("no page errors (stamp)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
  // time-of-day match of the first-set rule: weeks 3 and 4 at 18:00, week 5 first set 3 reps short
  const r3 = async o => { const h = await open({ now: NOW, hash: "#train", token: true, mut: seed(o) }); const v = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === "Leg press (feet low)"); const f = r3Calc(x); return f ? f.lvl : null; })()`); await h.browser.close(); return v; };
  check("same time of day, first set 3 reps short: the first-set rule fires", (await r3({ last: 7, w5: 9, h5: 18 })) === "cut");
  check("11 hours from the usual time: the rule stays quiet", (await r3({ last: 7, w5: 9, h5: 7 })) === null);
  check("2 hours from the usual time: it fires", (await r3({ last: 7, w5: 9, h5: 20 })) === "cut");
  check("no stamps at all: it fires as before", (await r3({ w5: 9 })) === "cut");
  check("back after a gap: the first-set rule stays quiet", (await r3({ last: 20, w5: 9, h5: 18 })) === null);
  // Hunger typed on the phone before 1.97.0 moves to the sheet once
  {
    const h = await open({ now: "2026-12-21T09:00:00", token: true, settings: { goals: ["fatloss"] }, ls: { "gl.sore": { "2026-12-19": { hunger: 3, Quads: 2 }, "2026-12-20": { hunger: 4 } } }, mut: D => { const row = D.daily[10] = D.daily[10] || []; while (row.length < 64) row.push(""); row[63] = "5"; } });
    await h.ev(`migHunger()`); await h.page.waitForTimeout(400);
    const v = await h.ev(`[dval(9, "BL"), dval(10, "BL"), dval(9, "s:Quads")]`);
    check("phone Hunger goes to Daily BL; a typed cell is kept; soreness stays", v[0] == 3 && v[1] == 5 && v[2] == 2 && h.writes.some(w => /Daily!BL15/.test(w)) && !h.writes.some(w => /Daily!BL16/.test(w)), v);
    const n = h.writes.length; await h.ev(`migHunger()`); await h.page.waitForTimeout(300); check("it runs once per sheet", h.writes.length === n);
    check("no page errors (hunger move)", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
})();
