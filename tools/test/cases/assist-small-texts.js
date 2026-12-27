/* The next rank tip never asks for less than bodyweight, the history filter finds the top set on an assisted machine, and an
   easy back-off set says "2.5% on" only when the weight goes up. */
const { open, check } = require("../lib.js");
const LP = "Leg press (feet low)", S = { std: "m", gender: "male", dob: "1996-06-01", weight: "80", ageOk: { band: "adult" }, goals: ["muscle"], gymSkip: "2099-01-01" };
const fill = (v, name, loads, sets) => { while (v.length < 47) v.push(""); v[26] = name; v[7] = String(loads[0]); loads.forEach((w, k) => { v[29 + k] = String(w); [v[8 + 2 * k], v[9 + 2 * k]] = sets[k]; }); };
const put = (name, loads, sets) => D => { for (let w = 1; w <= 4; w++) fill(D.log.find(r => r[0] === String(w) && r[26] === LP), name, loads, sets); };
(async () => {
  for (const [w, reps] of [["kg", "1"], ["kg", "5"], ["lb", "3"]]) {
    const h = await open({ now: "2027-01-14T19:00:00", hash: "#progress", settings: { ...S, units: { w } }, mut: put("Pull-up", [0, 0], [[reps, "1"], [reps, "1"]]) });
    const t = await h.ev(`(openMuscle("Back"), (document.querySelector("#muscle .nexttip") || {}).innerText || "")`), m = /Pull-up at (-?[\d.]+) (kg|lb) × (\d+)/.exec(t);
    check(`pull-ups for ${reps} (${w}): the tip asks for more reps with no added weight`, m && +m[1] === 0 && m[2] === w && +m[3] > +reps && +m[3] < 13, t); check("no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  }
  for (const [name, loads, want] of [["Assisted pull-up", ["50", "20", "35"], "warm,top,back"], ["Leg press", ["35", "50", "40"], "warm,top,back"]]) {
    const h = await open({ now: "2027-01-14T19:00:00", hash: "#train", settings: S, mut: put(name, loads, [["6", "3"], ["6", "1"], ["6", "1"]]) }); await h.page.waitForTimeout(1200);
    await h.ev(`(openHistory(vrows().find(y => keyOf(y) === ${JSON.stringify(name)} && loggedSets(y))), 1)`); await h.page.waitForTimeout(500);
    const l = await h.ev(`[...document.querySelectorAll("#history .hrow")].map(r => [...r.querySelectorAll(".hsets>span[data-l]")].map(s => s.dataset.l).join()).find(Boolean)`);
    check(`${name}, ${loads.join(", ")}: history says ${want}`, l === want, l); await h.browser.close();
  }
  const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, settings: { ...S, boff: { [LP]: 1 } } }); await h.page.waitForTimeout(1200);
  const bo = (top, back) => h.ev(`(() => { const x = rows.find(r => r.week === 2 && r.plain === ${JSON.stringify(LP)}), v = [["6", "1", ${top}]].concat(${back} ? [["20", "5", ${back}]] : []); x.s.forEach((z, k) => { [z.reps, z.rir, z.load] = (v[k] || ["", "", ""]).map(String); }); const b = sessApi.backoff(x); return { W: b.W, note: b.note }; })()`);
  for (const top of [40, 200]) { const a = await bo(top, 0), b = await bo(top, a.W); check(`easy back-off set at ${a.W} kg: the text fits the next weight`, b.W > a.W ? /2\.5% on/.test(b.note) : /keep this weight/.test(b.note), [a, b]); }
  await h.browser.close();
})();
