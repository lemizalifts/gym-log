// Friend feedback 21 Dec: with no wearable, bedtime and wake time fill time in bed and hours of sleep (time in bed minus 30 min,
// Recovery Encyclopedia 7.1). A number the person typed is kept. A wearable user's boxes are never filled.
const { open, check } = require("../lib.js");
const { PROFILES } = require("../friends.js");
const pr = n => PROFILES.find(p => p.name === n).opt;
const ON = { "gl.onboarded": true }, ADULT = { ageOk: { band: "adult" } };
const setT = (c, v) => `(() => { document.querySelectorAll("details.sec").forEach(d => d.open = true); const e = document.querySelector('#view input[data-col="${c}"]'); e.value = "${v}"; e.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`;
const read = `(() => { const hm = c => { const f = document.querySelector('#view .f[data-col="' + c + '"]'); return f ? f.querySelector("[data-hm=h]").value + ":" + f.querySelector("[data-hm=m]").value : null; };
  return { AB: dval(tDay, "AB"), AC: dval(tDay, "AC"), bAB: hm("AB"), bAC: hm("AC"), fx: (document.querySelector('#view .f[data-col="AC"] .fx') || {}).textContent || "" }; })()`;
(async () => {
  const o = pr("friend-3wk"), h = await open(Object.assign({}, o, { ls: ON, settings: Object.assign({}, o.settings, ADULT, { source: "None" }) }));
  await h.page.waitForTimeout(600);
  await h.ev(`(["Z","AA","AB","AC"].forEach(c => { pending[c] = ""; }), render(), 1)`); await h.page.waitForTimeout(300);
  await h.ev(setT("Z", "23:15")); await h.ev(setT("AA", "07:00")); await h.page.waitForTimeout(200);
  let r = await h.ev(read);
  check("no wearable: 23:15 to 07:00 fills 7 h 45 m in bed", +r.AB === 7.75 && r.bAB === "7:45", r);
  check("no wearable: hours of sleep is 30 min less (7 h 15 m) and says it is an estimate", +r.AC === 7.25 && r.bAC === "7:15" && /Estimate/.test(r.fx), r);
  await h.ev(setT("AA", "06:30")); await h.page.waitForTimeout(200); r = await h.ev(read);
  check("a new wake time moves both filled boxes", +r.AB === 7.25 && +r.AC === 6.75, r);
  await h.ev(`(() => { const f = document.querySelector('#view .f[data-col="AC"]'); f.querySelector("[data-hm=h]").value = "6"; const m = f.querySelector("[data-hm=m]"); m.value = "10"; m.dispatchEvent(new Event("change", { bubbles: true })); return 1; })()`);
  await h.ev(setT("Z", "22:30")); await h.page.waitForTimeout(200); r = await h.ev(read);
  check("a typed hours of sleep is kept; time in bed still moves", +r.AC === 6.17 && +r.AB === 8 && !/Estimate/.test(r.fx), r);
  await h.ev(setT("AA", "")); await h.page.waitForTimeout(200); r = await h.ev(read);
  check("clearing the wake time empties the filled time in bed and keeps the typed hours of sleep", r.AB === "" && r.bAB === ":" && +r.AC === 6.17, r);
  await h.ev(`(["Z","AA","AB","AC"].forEach(c => { pending[c] = ""; }), pending.Z = "23:00", pending.AA = "07:00", localStorage.removeItem("gl.sleepAuto"), render(), 1)`); await h.page.waitForTimeout(300);
  await h.ev(setT("AA", "07:00")); await h.page.waitForTimeout(200); r = await h.ev(read);
  check("times saved before this rule: re-entering the same wake time fills both boxes", +r.AB === 8 && +r.AC === 7.5, r);
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  const w = await open(Object.assign({}, o, { ls: ON, settings: Object.assign({}, o.settings, ADULT, { source: "Whoop" }) }));
  await w.page.waitForTimeout(600);
  await w.ev(`(["Z","AA","AB","AC"].forEach(c => { pending[c] = ""; }), render(), 1)`); await w.page.waitForTimeout(300);
  await w.ev(setT("Z", "23:15")); await w.ev(setT("AA", "07:00")); await w.page.waitForTimeout(200);
  r = await w.ev(read);
  check("wearable user: time in bed and hours of sleep stay empty", r.AB === "" && r.AC === "", r);
  await w.browser.close();
})();
