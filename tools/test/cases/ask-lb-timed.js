// 28 Dec: "Ask your log" read 225 as kg for a person who uses pounds, and a plank of 60 seconds was asked about as 60 reps and listed as an odd number.
const { open, check } = require("../lib.js");
const set = (w, d, plain, load, reps) => `(() => { const y = rows.find(y => y.week === ${w} && y.day === "${d}" && !y._t); y._t = 1; y.plain = "${plain}"; y.vr = ""; y.load = "${load}"; y.s[0] = { reps: "${reps}", rir: "2", load: "${load}", split: "", part: "", side: "", v: "" }; return 1; })()`;
(async () => {
  let h = await open({ now: "2026-12-29T09:00:00", hash: "#train", token: true, sheet: true, settings: { units: { w: "lb" } } });
  await h.ev(set(1, "D1", "Bench press", 142.88, 5)); await h.ev("exLoad().then(() => 1)"); const ask = q => h.ev(`exApi.ask(${JSON.stringify(q)})`);
  for (const q of ["when did I last bench 315?", "when did I last bench 315 lb?"]) { const v = await ask(q); check(`pounds: "${q}" finds the 315 lb set`, /^You last did .* at 315 lb or more on .*: 315 lb × 5/.test(v), v); }
  const no = await ask("when did I last bench 320?"); check("pounds: a load above the log is not found, and the answer says lb", /320 lb/.test(no) && !/You last did/.test(no), no);
  await h.ev(set(2, "D1", "Bench press", 12, 8)); await h.ev(`(() => { const y = rows.find(y => y._t && y.week === 2); y.vr = "Pins"; y.key = "Bench press"; (D.mach = D.mach || []).push([mk(y), "", "", "", "", "", "", "", "", "pin"]); return 1; })()`); await h.ev("new Promise(r => setTimeout(r, 50))");
  const pin = await ask("when did I last bench 10?"); check("pounds: the newest set is on a pin machine, so 10 is a pin and not 10 lb", /at pin 10 or more on .*: pin 12 × 8/.test(pin), pin);
  check("no page errors (lb)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  h = await open({ now: "2026-12-29T09:00:00", hash: "#train", token: true, sheet: true });
  await h.ev(set(1, "D1", "Bench press", 100, 5)); await h.ev(set(1, "D1", "Plank", 0, 60)); await h.ev(set(1, "D1", "Leg press", 80, 60)); await h.ev("exLoad().then(() => 1)");
  const kg = await h.ev(`exApi.ask("when did I last bench 100?")`); check("kg: 100 is still 100 kg", /at 100 kg or more/.test(kg), kg);
  const v = await h.ev(`(() => { const f = n => rows.find(y => y._t && y.plain === n); return JSON.stringify([oddAsk(f("Plank"), 0, "", "60"), !!oddAsk(f("Leg press"), 0, "80", "60"), exApi.oddRows().map(o => o.y.plain)]); })()`).then(JSON.parse);
  check("a plank of 60 seconds is not asked about", v[0] === null, v); check("60 reps of leg press is still asked about", v[1], v); check("the odd numbers list has the leg press and not the plank", v[2].join() === "Leg press", v);
  const q = JSON.parse(await h.ev(`(() => { const y = rows.find(y => y._t && y.plain === "Plank"), ask = (n, r) => { y.plain = n; const a = !!oddAsk(y, 0, "", r); y.plain = "Plank"; return a; }; y.s[0].reps = "600"; const odd = exApi.oddRows().some(o => o.y === y); return JSON.stringify([ask("Plank", "600"), ask("Plank", "300"), ask("Plank shoulder tap", "60"), ask("Side plank hip dip", "60"), odd, ...["L-sit pull-up", "Chin-up hold curl (bodyweight)", "Side plank with top-leg abduction", "Wall walk", "V sit ups", "L-sit pull up", "Sled leg press", "Hip thrust with hold", "Side plank rotation"].map(n => ask(n, "80"))]); })()`));
  check("600 seconds typed for 60 is asked about and is on the odd numbers list, 5 minutes is not", q[0] && !q[1] && q[4], q); check("taps, dips and other lifts that are counted are asked about from 51", q[2] && q[3] && q.length === 14 && q.slice(5).every(Boolean), q);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
