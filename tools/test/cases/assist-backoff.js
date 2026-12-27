/* Back-off sets on an assisted machine: a lighter set has more help, worked out on bodyweight minus the help. */
const { open, check } = require("../lib.js");
const NAME = "Assisted pull-up", N = JSON.stringify(NAME);
const mut = D => { D.log.filter(r => r[26] === "Leg press (feet low)" && (r[0] === "1" || r[0] === "2")).forEach(v => { while (v.length < 32) v.push(""); v[26] = NAME; v[4] = "6-8"; v[7] = "30";
  if (v[0] === "1") { [8, 10, 12].forEach(k => { v[k] = "6"; v[k + 1] = "1"; }); for (let k = 29; k < 32; k++) v[k] = "30"; } }); };
(async () => {
  for (const [what, weight, unit] of [["bodyweight 80 kg", "80", ""], ["no bodyweight", "", ""], ["pounds", "80", "lb"]]) {
    const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, settings: { gymSkip: "2099-01-01", weight, boff: { [NAME]: 1 }, ...(unit ? { units: { w: "lb" } } : {}) }, mut });
    await h.page.waitForTimeout(900);
    const go = (help, sets) => h.ev(`(() => { const x = rows.find(r => r.week === 2 && r.plain === ${N}); x.s.forEach((z, k) => { const v = ${JSON.stringify(sets)}[k] || ["", ""]; z.reps = v[0]; z.rir = v[1]; z.load = v[0] === "" ? "" : String(v[2] ?? ${help}); }); x._bump = null; const b = sessApi.backoff(x); return { ...b, K: assistK(x), line: sessApi.card(x).replace(/<[^>]*>/g, "") }; })()`);
    const a = await go(30, [["6", "1"]]);
    check(`${what}: back-off sets get more help than the top set (30)`, a.W > 30 && a.W < a.K && (a.K - a.W) / (a.K - 30) <= 0.97 + 1e-9 && (a.K - a.W) / (a.K - 30) > 0.7, a);
    check(`${what}: the line says help and gives no estimated max`, (unit ? / lb help/ : / kg help/).test(a.line) && / help, \d reps in reserve/.test(a.line) && !/estimated max/.test(a.line), a.line);
    const hard = await go(30, [["6", "1"], ["4", "0", a.W]]); check(`${what}: a hard back-off set: still more help`, hard.W > a.W && /hard: more help/.test(hard.line), hard);
    const easy = await go(30, [["6", "1"], ["8", "5", a.W]]); check(`${what}: an easy back-off set: never more help, never less than the top set`, easy.W <= a.W && easy.W >= 30, easy);
    const low = await go(40, [["6", "1"]]); check(`${what}: a weaker top set than last time (more help) = one set fewer`, low.down >= 5 && low.n === a.n - 1, low);
    if (weight && !unit) { const none = await go(0, [["6", "1"]]); check("top set with no help: the back-off sets get some", none.W > 0 && !none.bad, none); }
    if (!unit) { await h.ev(`setAssist(${N}, false)`); const n = await h.ev(`(() => { const x = rows.find(r => r.week === 2 && r.plain === ${N}); saveMach(mk(x), { 10: "unassist,pin" }); x.s.forEach((z, k) => { z.reps = k ? "" : "6"; z.rir = k ? "" : "1"; z.load = k ? "" : "30"; }); return { ...sessApi.backoff(x), K: assistK(x) }; })()`); check(`${what}: the same lift as a normal machine still goes lighter (control)`, !n.K && n.W < 30, n); }
    check(`${what}: no page errors`, !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  }
})();
