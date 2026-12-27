/* Assisted machine, one session typed ten times too big (300 for 30): it must not move the coach, the back-off sets or the pain
   offer. Real changes of help, and a second session near the big number, still count. */
const { open, check } = require("../lib.js");
const NAME = "Assisted pull-up", N = JSON.stringify(NAME);
const mut = hs => D => D.log.filter(r => r[26] === "Leg press (feet low)" && +r[0] >= 1 && +r[0] <= hs.length + 1).forEach(v => { while (v.length < 32) v.push(""); v[26] = NAME; v[4] = "8-10"; const h = hs[+v[0] - 1];
  v[7] = h == null ? "" : String(h); [8, 10, 12].forEach(k => { v[k] = h == null ? "" : "9"; v[k + 1] = h == null ? "" : "2"; }); for (let k = 29; k < 32; k++) v[k] = h == null ? "" : String(h); });
const go = async (hs, set = {}) => {
  const h = await open({ now: "2027-01-13T09:00:00", hash: "#train", token: true, settings: { gymSkip: "2099-01-01", weight: "", boff: { [NAME]: 1 }, ...set }, mut: mut(hs) });
  const r = await h.ev(`(() => { const x = rows.find(r => r.week === ${hs.length + 1} && r.plain === ${N}), c = coach(x); Object.assign(x.s[0], { reps: "6", rir: "1", load: "30" }); const back = sessApi.backoff(x).W; x._bump = null; painAct(x, 4, 30); return { K: assistK(x), load: c.load, why: c.why, back, pain: x._bump && x._bump.w }; })()`);
  r.errs = h.errs.slice(0, 2); await h.browser.close(); return r;
};
(async () => {
  for (const [what, set, tol] of [["no bodyweight", {}, 0], ["no bodyweight, pounds", { units: { w: "lb" } }, 0.6], ["bodyweight 80 kg", { weight: "80" }, 0]]) {
    const a = await go([30, 30, 30], set), same = b => ["K", "load", "back", "pain"].every(k => Math.abs(b[k] - a[k]) <= tol);
    let b = await go([300, 30, 30], set); check(`${what}: an old 300 typed for 30 gives the same numbers as 30`, same(b) && !b.errs.length, [a, b]);
    b = await go([30, 300, 30], set); check(`${what}: the same typo one session later`, same(b), [a, b]);
    b = await go([30, 30, 300], set); check(`${what}: the typo in the last session: the coach stays near 30 and says why`, Math.abs(b.load - 30) < 1 && /looks like a typo/.test(b.why) && b.back === a.back && b.pain === a.pain, [a, b]);
  }
  let r = await go([90, 60, 30]); check("help that went down from 90 to 30 is real: worked out from 90", r.K === 180, r);
  r = await go([30, 30, 60]); check("twice the help is on purpose: no typo line", r.K === 120 && !/typo/.test(r.why) && r.load > 40, r);
  r = await go([10, 10, 60]); check("six times the help can be a real bad day: the coach never goes back to 10", r.K === 120 && !/typo/.test(r.why) && r.load > 40, r);
  r = await go([40, 300, 30]); check("help that falls from 40 to 30 with a 300 between: still a typo", r.K === 80 && r.load >= 25 && r.back < 40, r);
  r = await go([40, 35, 300]); check("300 after 40 and 35: the coach stays at 35", r.load === 35 && /typo/.test(r.why), r);
  r = await go([5, 60, 60]); check("a second session at the big number: it is real", r.K === 120 && !/typo/.test(r.why) && r.load > 40, r);
})();
