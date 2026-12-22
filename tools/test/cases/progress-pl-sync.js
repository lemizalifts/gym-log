// Progress hunt 22 Dec (second device): the powerlifting goals and bests come from App settings, which another phone, an older app
// or a hand edit in the sheet can fill with "-5", "9999" or "abc". The page then showed "Road to -5 kg" and a top set of "8,982.5 kg x 3".
// Checks: only values the boxes accept are used (20-600 kg, class 30-200 kg, an ISO date), good values from another phone are kept.
const { open, check } = require("../lib.js");
const pad = v => { while (v.length < 48) v.push(""); return v; };
const fill = (r, load, sets) => { pad(r); r[7] = load; sets.forEach(([q, s], k) => { r[8 + 2 * k] = q; r[9 + 2 * k] = s; r[29 + k] = load; }); };
const base = D => D.log.forEach(r => { const w = +r[0]; if (w >= 1 && w <= 3 && r[2]) fill(r, String(30 + w * 2.5), [["10", "2"], ["9", "1"], ["8", "1"]]); });
const go = async pl => { const h = await open({ now: "2027-01-06T09:00:00", token: true, hash: "#progress/pl", vp: [390, 844], mut: base, settings: { pl } });
  await h.page.evaluate(() => { location.hash = "#progress/overview"; location.hash = "#progress/pl"; }); await h.page.waitForTimeout(1500);
  return { h, txt: await h.page.evaluate(() => document.querySelector("#view").innerText), cfg: await h.ev("JSON.parse(JSON.stringify(plCfg()))") }; };
(async () => {
  let { h, txt, cfg } = await go({ date: "2027-03-01", name: "", goal: { squat: -5, bench: "abc", deadlift: 1e9 }, start: { squat: "9999", bench: "-1", deadlift: "Infinity" }, cls: "0" });
  check("bad goals from another device do not show (no negative or 4-digit kg)", !/-\d+(\.\d+)? kg|\d,\d{3}(\.\d)? kg|NaN|Infinity/.test(txt), (txt.match(/.{0,30}(-\d+ kg|\d,\d{3}(\.\d)? kg).{0,20}/g) || []).slice(0, 3));
  check("bad values are dropped from the plan", JSON.stringify(cfg.goal) === "{}" && JSON.stringify(cfg.start || {}) === "{}" && cfg.cls == null, cfg);
  check("no page errors (bad values)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  ({ h, txt, cfg } = await go({ date: "not a date", goal: { squat: "182,5", bench: "120", deadlift: "180 kg" }, start: { deadlift: 220 }, cls: "83" }));
  check("good values from another device are kept (182,5 -> 182.5, \"120\" -> 120, \"180 kg\" -> 180, class 83)", cfg.goal.squat === 182.5 && cfg.goal.bench === 120 && cfg.goal.deadlift === 180 && cfg.start.deadlift === 220 && cfg.cls === 83 && cfg.date === "", cfg);
  check("no page errors (good values)", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
  ({ h, txt, cfg } = await go({ goal: [], start: [] }));
  await h.ev("(() => { plCfg().goal.squat = 150; plCfg().start = plCfg().start || {}; plCfg().start.bench = 100; saveSettings(); })()");
  const kept = await h.ev("JSON.parse(localStorage.getItem('gl.settings')).pl");
  check("a goal or best set where a list was stored is saved (list from a hand edit)", kept && kept.goal && kept.goal.squat === 150, kept); await h.browser.close();
  ({ h, txt, cfg } = await go("junk"));
  check("a settings value that is not an object starts an empty plan", cfg && typeof cfg.goal === "object" && !h.errs.length, [cfg, h.errs.slice(0, 2)]); await h.browser.close();
})();
