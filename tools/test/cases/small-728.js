// #728: a clear name for one number on the screen
const { open, check } = require("../lib.js");
(async () => {
  const at = async (o, f) => { const h = await open({ fast: true, token: true, ...o }); await f(h); check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close(); };
  await at({ now: "2026-12-31T09:00:00", hash: "#plan/machines" }, async h => {
    const t = await h.plan(`(() => { const y = G_.rows[0]; y.vr = "Pin C"; y.load = "7"; y.s[0] = { reps: "10", rir: "1", load: "7", split: "", part: "", side: "", v: "" }; G_.D.mach.push([y.plain + VSEP + "Pin C", "1", "", "1", "0", "", "", "", "", "pin", "pin", "", ""]); G_.tagMemo = null; const line = () => (exPhone([y.plain], new Set([y.plain]), () => "", () => "Chest", ""), exLine(y.plain)), a = line(); y.vr = ""; return [a, line()]; })()`);
    check("#728 a pin number is a pin number in the exercise list", /pin 7 · in your plan/.test(t[0]), t[0]); check("CONTROL the same lift in kg", /7 kg · in your plan/.test(t[1]), t[1]); });
})();
