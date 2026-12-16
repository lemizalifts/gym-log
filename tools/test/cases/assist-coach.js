/* Assisted machines (assisted pull-up / dip): a bigger stack number is LESS work. The coach, the PR check, the in-session
   bump and the pain offer must read less help as progress. */
const { open, check } = require("../lib.js");
const NAME = "Assisted pull-up";
const put = (reps, rir, w2) => D => { D.log.filter(r => r[26] === "Leg press (feet low)" && (r[0] === "1" || r[0] === "2")).forEach(v => { while (v.length < 32) v.push(""); v[26] = NAME;
  if (v[0] === "1") { v[7] = "20"; v[4] = "8-10"; [8, 10, 12].forEach(k => { v[k] = String(reps); v[k + 1] = String(rir); }); for (let k = 29; k < 32; k++) v[k] = "20"; }
  else { v[4] = "8-10"; if (w2) { v[7] = String(w2); v[8] = "9"; v[9] = "2"; v[29] = String(w2); } } }); };
const go = (reps, rir, w2) => open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, settings: { gymSkip: "2099-01-01", weight: "80" }, mut: put(reps, rir, w2) });
const C = `(() => { const x = rows.find(r => r.week === 2 && r.plain === ${JSON.stringify(NAME)}); const c = coach(x); return { load: c.load, why: c.why, K: assistK(x), as: isAssist(mk(x)) }; })()`;
(async () => {
  let h = await go(12, 3);
  let a = await h.ev(C); check("assisted, last time easy (3 x 12 at RIR 3 on 20 kg help): less help", a.as && a.K === 80 && a.load < 20 && /help · you had more in the tank/.test(a.why), a);
  await h.ev(`setAssist(${JSON.stringify(NAME)}, false)`); const b = await h.ev(C); check("same lift as a normal machine: more weight (control)", !b.as && b.load > 20 && /^↑ \+/.test(b.why), b);
  check("no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
  h = await go(4, 0); a = await h.ev(C); check("assisted, last time too hard (3 x 4 at RIR 0): more help", a.load > 20 && /^↓ \+.*help · last time was too hard/.test(a.why), a); await h.browser.close();
  // 3 x 8 at RIR 2 in 8-10: on a normal 20 kg machine one 2.5 kg step is +12.5% (too far, so reps go up); with 80 kg
  // bodyweight the work is 60 kg and one step of help is +4%, so the coach takes one step and never more
  h = await go(8, 2); a = await h.ev(C); check("assisted, near target: one step less help at most", a.load === 17.5 || a.load === 20, a); await h.browser.close();
  h = await go(9, 2, 15); a = await h.ev(`isPR(rows.find(r => r.week === 2 && r.plain === ${JSON.stringify(NAME)}))`); check("less help at the same effort is a PR", a === true, a); await h.browser.close();
  h = await go(9, 2, 25); a = await h.ev(`isPR(rows.find(r => r.week === 2 && r.plain === ${JSON.stringify(NAME)}))`); check("more help at the same effort is not a PR", a === false, a); await h.browser.close();
  h = await go(8, 2);
  a = await h.ev(`(() => { const x = rows.find(r => r.week === 2 && r.plain === ${JSON.stringify(NAME)}); x.s[0].load = "20"; x.s[0].reps = "14"; x.s[0].rir = "4"; liveCalibrate(x, 0); const up = x._bump; x.s[0].reps = "4"; x.s[0].rir = "0"; liveCalibrate(x, 0); const dn = x._bump; painAct(x, 4, 20); return { up, dn, pain: x._bump }; })()`);
  check("in the session: stronger than planned = less help", a.up && a.up.up && a.up.w < 20 && /less help/.test(a.up.msg), a.up);
  check("in the session: harder than planned = more help", a.dn && !a.dn.up && a.dn.w > 20 && /more help|Add a little help/.test(a.dn.msg), a.dn);
  check("pain 4: the offer is more help, not less", a.pain && a.pain.w > 20 && /more help/.test(a.pain.msg), a.pain);
  check("no page errors", !h.errs.length, h.errs.slice(0, 2)); await h.browser.close();
})();
