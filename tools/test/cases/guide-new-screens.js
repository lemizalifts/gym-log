// Kyle 24 Dec: the ? guides match the new phone screens. A step whose part sits in a closed line or under More tools opens it.
const { open, check, settle } = require("../lib.js");
const fill = (v, plain, load) => { while (v.length < 47) v.push(""); v[2] = v[26] = plain; v[7] = load; v[8] = "3"; v[9] = "2"; v[29] = load; };
const mut = D => { [["D1", "Squat", 142.5], ["D2", "Competition bench press", 90], ["D3", "Deadlift", 175]].forEach(([d, n, w0]) => { for (let w = 1; w <= 4; w++) { const r = D.log.find(r => r[0] === String(w) && r[1] === d); if (r) fill(r, n, String(w0 + 2.5 * w)); } }); };
const walk = async (h, hash) => {
  await h.page.evaluate(x => { location.hash = x; }, hash); await settle(h.page);
  await h.page.click("#top .gdbtn"); await h.page.waitForSelector("#guide", { timeout: 8000 }); const out = [];
  for (let n = 0; n < 14; n++) {
    const a = await h.ev(`(() => { if (!guideOn) return null; const [el, t] = guideOn.steps[guideOn.k], d = el && (el.matches("details") ? el : el.querySelector(":scope > details.stl"));
      return { t, cls: el ? el.className : "", h: el ? el.getBoundingClientRect().height : 1, shut: !!d && !d.open }; })()`);
    if (!a) break; out.push(a); await h.page.click("#guide [data-g=next]"); await h.page.waitForTimeout(60);
  }
  return out;
};
(async () => {
  // Tuesday: the first lift is on a machine
  let h = await open({ now: "2026-12-15T09:00:00", hash: "#today" });
  for (const [r, n] of [["#today", 9], ["#train", 9], ["#plan/week", 4], ["#plan/program", 4], ["#plan/machines", 3], ["#plan/cardio", 5], ["#plan/build", 5], ["#progress/overview", 5], ["#progress/body", 3], ["#progress/review", 7], ["#me", 8]]) {
    const s = await walk(h, r);
    check(`phone ${r}: ${n} steps, each on a part that shows and is open`, s.length === n && s.every(x => x.h > 0 && !x.shut), s.length === n ? s.filter(x => !x.h || x.shut) : s.map(x => x.t.slice(0, 40)));
    if (r === "#train") check("Train: More tools is closed again after the guide", await h.ev('!!document.querySelector("#deck .tfold[hidden]")'));
    if (r === "#progress/review") check("Review: the lines are closed again after the guide", await h.ev('!document.querySelector("#view .stl[open]")'));
  }
  await h.ev('(settings.trMode = "cardio", 1)'); let s = await walk(h, "#train");
  check("Train on Cardio: the cardio guide, not the lifting guide", s.length === 5 && /^Cardio helps/.test(s[0].t), s.map(x => x.t.slice(0, 40)));
  for (const m of ["str", "body", "iron", "grind"]) check(`Train on ${m} with none in the plan: no ? button`, await h.ev(`(settings.trMode = "${m}", render(), !document.querySelector("#top .gdbtn"))`));
  await h.ev('(settings.trMode = "lift", render(), 1)'); check("Train on Muscle: the ? button is there", await h.ev('!!document.querySelector("#top .gdbtn")'));
  check("no errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  h = await open({ now: "2027-01-13T09:00:00", hash: "#today", mut, settings: { std: "m" } });
  for (const [r, n] of [["#progress/pl", 8], ["#progress/strength", 4]]) { s = await walk(h, r);
    check(`phone ${r} with sets: ${n} steps, each open`, s.length === n && s.every(x => x.h > 0 && !x.shut), s.map(x => [x.t.slice(0, 40), x.shut])); }
  check("no errors with sets", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
