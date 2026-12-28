// Card maker (28 Dec): a circuit starts every lift inside 5 minutes, so it was taken as typed in after the session: no card that day, a plain base card later.
const { open, check } = require("../lib.js");
const T0 = new Date("2026-12-22T17:00:00").getTime();
const run = async plan => {   // plan(sets of each lift) -> [[minute, lift, set]]; "edit" is a correction, not a new set
  const h = await open({ now: "2026-12-22T17:00:00", hash: "#train", token: true, sheet: true }); await h.ev("cmLoad().then(() => 1)");
  const n = JSON.parse(await h.ev(`(() => { const rs = dayRows(week, day); rs.forEach(x => { x.at = ""; x.s = x.s.map(z => ({ ...z, reps: "", rir: "" })); }); return JSON.stringify(rs.map(x => x.sets)); })()`));
  for (const [min, i, k] of plan(n)) { await h.page.clock.setFixedTime(new Date(T0 + min * 6e4)); await h.ev(i === "edit" ? "(stampSession(false), 1)" : `(() => { const x = dayRows(week, day)[${i}]; x.load = "50"; x.s[${k}] = { ...x.s[${k}], reps: "8", rir: "2", load: "50" }; stampSession(true); x.at = x.at || nowStamp(); return 1; })()`); }
  const f = JSON.parse(await h.ev(`(finishSess(), JSON.stringify(cmApi.facts(week, day)))`)); check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); return f; };
const rounds = (n, lift, round, from = 0) => { const o = []; for (let k = 0; k < Math.max(...n); k++) n.forEach((s, i) => { if (k < s) o.push([from + k * round + i * lift, i, k]); }); return o; };
(async () => {
  const c = await run(n => rounds(n, 0.5, 12)); check("a circuit of rounds over 24 minutes or more gives a full card", c && !c.base && c.text.min >= 20, c && [c.base, c.text]);
  const t = await run(n => [...rounds(n, 0.02, 0.2), [25, "edit"]]); check("all sets typed in at once, with an edit 25 minutes later, still give no full card", t === null, t);
  const o = await run(n => { const p = rounds(n, 0.02, 0.2); p[p.length - 1][0] = 25; return p; }); check("typed in at once, with one forgotten set 25 minutes later, too", o === null, o);
})();
