const { open, rested, until, check } = require("../lib.js"), O = { now: "2026-12-21T09:00:00", hash: "#train", token: true, sheet: true };
// Add exercise: reps and RIR that were typed went back to 8-12 and 1-2 after a tap on the number of sets or on an extra.
(async () => {
  const h = await open(O); await rested(h);
  const box = () => h.ev('[$("pReps").value, $("pRir").value].join("|")'), tap = q => h.page.evaluate(q => document.querySelector("#picker " + q).click(), q);
  await h.ev('(openPicker("add"), choose(libList()[0].name, libList()[0].cred), $("pReps").value = "5", $("pRir").value = "3", 1)');
  await tap('[data-pf=sets] [data-v="4"]'); check("typed reps and RIR stay after a tap on sets", await box() === "5|3", await box());
  await tap("[data-pmod]"); check("and after a tap on an extra", await box() === "5|3", await box());
  await tap("[data-act=paddok]"); await until(h, "!queue.length && rows.some(x => /added/.test(x.name))", 9000);
  const v = await h.ev('(x => [x.sets, x.reps, x.rir])(rows.find(x => /added/.test(x.name)))'); check("the new exercise has them", v.join("|") === "4|5|3", v);
  await h.ev('(openPicker("add"), choose(libList()[1].name, libList()[1].cred), 1)'); check("the next exercise starts with 8-12 and 1-2", await box() === "8-12|1-2", await box());
  check("no page errors", !h.errs.length, h.errs); process.exit();
})();
