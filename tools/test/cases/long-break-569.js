/* Rulebook OL15, issue 569: after 84 days or more away, the first session back on a lift is half of the last load, then at most +10% (or one step) a week until
   the load from before the break, with the best since the return next to the old best. 14 to 27 and 28 to 83 days keep their rules. */
const { open, check, moreAll } = require("../lib.js");
const L = "Leg press (feet low)", day = 864e5, iso = t => new Date(t).toISOString().slice(0, 16), T0 = Date.parse("2026-12-28T18:00:00Z");   // week 3's planned Monday
// weeks 1 and 2 at 100 kg, the last of them `gap` days before T0; done = the loads of the sessions since, one a week from T0
const seed = (gap, done, o = {}) => D => { const put = (w, load, reps, rir, t) => { const v = D.log.find(q => q[0] === String(w) && q[1] === "D1" && q[26] === L); while (v.length < 48) v.push("");
    v[7] = String(load); for (let k = 0; k < 3; k++) { v[8 + 2 * k] = String(reps); v[9 + 2 * k] = String(rir); v[29 + k] = String(load); } v[47] = iso(t); };
  if (!o.none) { put(1, 100, 12, 1, T0 - (gap + 7) * day); put(2, o.last || 100, 12, 1, T0 - gap * day); }
  done.forEach((l, i) => put(3 + i, l, 12, 3, T0 + i * 7 * day)); };
const look = async (gap, done = [], o = {}) => {
  // a long gap needs a late clock: the stamps may not lie more than 60 days before the block
  const move = Math.max(0, gap - 60) * day, sh = D => { seed(gap, done, o)(D); D.log.forEach(v => { if (v[47] && v[26] === L) v[47] = iso(Date.parse(v[47] + ":00Z") + move); }); };
  const now = T0 + move + done.length * 7 * day + (o.later || 0) * day, h = await open({ now: iso(now) + ":00", hash: "#train", token: true, mut: sh, settings: o.settings }); if (o.before) await h.ev(o.before);
  const r = await h.ev(`(() => { week = ${3 + done.length}; day = "D1"; const x = dayRows(week, day).find(y => y.plain === "${L}"); curEx = slideIx(dayRows(week, day), x); render(); const c = coach(x); return { gap: x.gap, sets: x.sets, base: x.setsBase, rir: x.rir, load: c.load, reps: c.reps, back: !!c.back, why: c.why, none: !!c.none, range: range(x.reps) }; })()`);
  await moreAll(h); await h.page.waitForTimeout(250);   // on the phone the full reason opens with More
  Object.assign(r, await h.page.evaluate(L => { const c = [...document.querySelectorAll(".card")].find(c => c.innerText.includes(L.split(" (")[0])); return { card: c.querySelector(".coach").innerText, val: +c.querySelector('[data-a="load"]').value }; }, L));
  if (o.why) r.sheet = await h.page.evaluate(async () => { document.querySelector('.tc .cv[data-cg="why"]').click(); await new Promise(r => setTimeout(r, 700)); return (document.querySelector("#cgsheet") || {}).innerText || ""; });
  r.errs = h.errs.slice(0, 3); await h.browser.close(); return r; };
(async () => {
  let a = await look(7); check("trained last week: the normal coach", !a.gap && !a.back && a.load >= 100 && a.sets === a.base, a); const usual = a;
  a = await look(27); check("27 days: 1 set fewer, about 10% less", !a.back && a.sets === a.base - 1 && /about 10% today/.test(a.card) && a.val >= 87.5 && a.val < 100, a);
  for (const g of [28, 83]) { a = await look(g); check(`${g} days: half the sets, about 25% less`, a.gap === g && !a.back && a.sets === Math.round(a.base / 2) && /about 25% today/.test(a.card) && a.val >= 72.5 && a.val <= 80, a); }
  for (const g of [84, 200]) { a = await look(g, [], { why: g === 84 }); check(`${g} days: half of the last load, half the sets, in the rep range`, a.gap === g && a.back && a.val === 50 && a.sets === Math.round(a.base / 2) && a.reps >= a.range[0] && a.reps <= a.range[1] && new RegExp(g + " days away").test(a.card) && !/25%/.test(a.card), a);
    if (g === 84) check("84 days: Why this weight? says the same number", /Today\s+50/.test(a.sheet) && /half of your last weight/.test(a.sheet), a.sheet.slice(-500)); }
  a = await look(100, [], { none: true }); check("no load from before: find a load, as for a new lift", a.none && !a.back, a);
  // six weeks back after 100 days, each at the load the coach gave
  const done = [], T = []; for (let w = 0; w < 6; w++) { a = await look(100, done); T.push(a); done.push(a.val); check(`week ${w + 1} back: no errors`, !a.errs.length, a.errs); }
  check("weeks 1 to 6 after 100 days", done[0] === 50 && done.every((v, i) => !i || (v > done[i - 1] && v <= Math.max(done[i - 1] * 1.1, done[i - 1] + 5) + 1e-6)) && done[5] < 100, done);
  check("the sets are back in week 2, as after 28 days", T[0].sets === Math.round(T[0].base / 2) && T[1].sets === T[1].base, T.map(t => t.sets));
  check("one line: the best since the return next to the old best", /best since: 50 kg × 12, before: 100 kg × 12/.test(T[1].card) && !/best since/.test(T[0].card), T[1].card);
  a = await look(100, [50], { later: -4 }); check("a second session in the first week stays at the same load", a.val === 50, a);
  a = await look(100, [100]); check("already back at the old load: the normal coach", !a.back && a.load >= 100, a);
  a = await look(100, [70]); check("went faster than the plan: no step back", a.back && a.val > 70 && a.val <= 77.5, a);
  // review of 24 Dec
  a = await look(100, [50, 55, 60], { later: 33 }); check("40 days away again during the way back: about 25% less, as always", a.gap === 40 && a.val <= 47.5 && /about 25% today/.test(a.card), a);
  a = await look(100, [50, 55, 60], { later: 13 }); check("20 days away again: about 10% less", a.gap === 20 && a.val >= 52.5 && a.val < 60 && /about 10% today/.test(a.card), a);
  a = await look(100, [], { last: 1000 }); check("a typo before the break is not the base", a.val === 50 && /half of your last 100 kg/.test(a.card), a);
  a = await look(100, [], { before: `settings.mtop = { [mk(rows.find(y => y.plain === "${L}"))]: 100 }` }); check("half a load is not shown as the heaviest setting", a.val === 50 && !/Heaviest setting/.test(a.card), a);
  a = await look(100, [], { before: "settings.deloadW = [3]" }); check("the first session back in a deload week is half too", a.val === 50, a);
  a = await look(100, [50], { before: "settings.deloadW = [4]" }); check("a deload week later on: no step up", a.val === 50, a);
  const LB = `{ const m0 = machOf; machOf = k => ({ ...m0(k), unit: "kg", step: 6.8 }); }`, lab = [27, 34, 41, 48, 54, 61];
  for (const [d, want] of [[[27], 34], [[27, 34], 41]]) { a = await look(100, d, { last: 61, before: LB }); check(`a lb stack, ${d.length} week(s) back: a real label, one step up`, lab.includes(a.back ? a.val : 0) && a.val <= want && a.val >= d[d.length - 1], a); }
  a = await look(100, [], { settings: { dob: "2011-06-01", ageOk: { band: "teen", guardian: true } } }); check("age 15: the plan stays as it was", !a.back && /about 25% today/.test(a.card), a);
  a = await look(100, [50], { settings: { units: { w: "lb" } }, last: 100 }); check("pounds: the way back is in pounds, on a real step", a.back && a.val >= 110 && a.val <= 125 && a.val % 5 === 0 && /\d lb/.test(a.card) && !/\d ?kg/.test(a.card), a);
  a = await look(100, [], { settings: { units: { w: "lb" } } }); check("pounds: half of the last load", a.back && a.val === 110 && /half of your last 220 lb/.test(a.card), a);
  check("training words only", !/detrain|atrophy|injur|medical/i.test(T.map(t => t.card).join()));
})();
