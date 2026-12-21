/* Feedback 21 Dec: a machine at its heaviest setting. The coach stops adding load and moves to reps (up to 30 at RIR 0-1),
   then a slow lowering with a pause in the stretch, then one side at a time (Hypertrophy Encyclopedia 1.4 and 2.5). */
const { open, check } = require("../lib.js");
const EX = "Leg press (feet low)";
const lift = (L, reps) => D => { const v = D.log.find(r => r[0] === "1" && r[26] === EX); while (v.length < 32) v.push(""); v[7] = String(L); [8, 10, 12].forEach(k => { v[k] = String(reps); v[k + 1] = "0"; }); for (let k = 29; k < 32; k++) v[k] = String(L); };
const run = async (L, reps, top, act) => { const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, mut: lift(L, reps) });
  if (top != null) await h.ev(`settings.mtop = { [mk(dayRows(week, day).find(y => y.plain === ${JSON.stringify(EX)}))]: ${top} }`);
  await h.ev(`curEx = slideIx(dayRows(week, day), dayRows(week, day).find(y => y.plain === ${JSON.stringify(EX)})); render()`); await h.page.waitForTimeout(300);
  if (act) { await h.page.evaluate(a => document.querySelector(`.coach [data-a=${a}]`)?.click(), act); await h.page.waitForTimeout(300); }
  const r = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === ${JSON.stringify(EX)}); const c = coach(x); return { load: c.load, reps: c.reps, t: c.t, why: c.why, top: !!c.top, ev: evKey(c, x), mtop: settings.mtop || {} }; })()`);
  r.card = await h.page.evaluate(() => [...document.querySelectorAll(".coach")].map(e => e.innerText).join(" | ")); r.errs = h.errs.slice(0, 3); await h.browser.close(); return r; };
(async () => {
  let a = await run(100, 15); check("no top set: the coach adds load and offers the maxed-out link", a.load > 100 && !a.top && /Machine maxed out at 100 kg\?/.test(a.card), a);
  a = await run(100, 15, null, "topset"); check("one tap marks 100 kg as the top and the coach adds reps", a.top && a.load === 100 && a.reps === 16 && a.t === 1 && Object.values(a.mtop)[0] === 100 && /Heaviest setting: 100 kg/.test(a.card) && /add reps, up to 30/.test(a.card) && !a.errs.length, a);
  check("the evidence chip names book section 1.4", a.ev === "1.4" && /Book 1\.4/.test(a.card), a.card.slice(0, 300));
  a = await run(100, 29, 100); check("29 reps: target 30, not more", a.reps === 30 && /add reps/.test(a.why), a);
  a = await run(100, 30, 100); check("30 reps reached: slow lowering and a pause in the stretch", a.load === 100 && /lower over 3 s and pause 2 s/.test(a.why), a);
  a = await run(100, 15, 100, "topx"); check("Change clears the top and the coach adds load again", !a.top && a.load > 100 && !Object.keys(a.mtop).length, a);
  a = await run(100, 15, 120); check("top above the coach's load: no change", !a.top && a.load > 100, a);
})();
