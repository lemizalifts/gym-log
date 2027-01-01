// Mission "Protein: 150 g a day" (#724): the card says 150 g, but the count used the protein target of today.
const { open, check } = require("../lib.js");
(async () => {
  const h = await open({ now: "2026-12-23T18:00:00", hash: "#today", token: true });
  const at = (f, tgt) => h.ev(`(() => { const i0 = riI0(1); for (let k = 0; k < 3; k++) { const d = D.daily[i0 + k]; while (d.length < 20) d.push(""); d[11] = "160"; } let r = D.targets.find(x => x && /^Protein target/.test(x[0])); if (!r) D.targets.push(r = ["Protein target", ""]); r[1] = "${tgt}"; return rvMissionNow("${f}", 1); })()`);
  let t = await at("Protein: 150 g a day", 200); check("160 g a day meets a mission of 150 g, also with a target of 200 g", /met on 3 of 7 days/.test(t), t);
  t = await at("Protein: 180 g a day", 120); check("160 g does not meet a mission of 180 g, also with a target of 120 g", /met on 0 of 7 days/.test(t), t);
  t = await at("Protein every day", 200); check("CONTROL a mission with no number uses the target", /met on 0 of 7 days/.test(t), t);
  t = await at("Protein at 3 meals", 200); check("a number that is not the app's own grams does not count as the target", /met on 0 of 7 days/.test(t), t);
  check("no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
