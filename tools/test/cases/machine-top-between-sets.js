/* Kyle's note 26 Dec: after set 1 the box between the sets still said "Use 110 kg" with the machine's maximum typed as 100. */
const { open, check, logSet } = require("../lib.js");
const EX = "Leg press (feet low)";
(async () => {
  const run = async (load, top, late, rir = 3) => {
    const h = await open({ now: "2026-12-21T09:00:00", hash: "#train", token: true, settings: { strict: "push" } });
    const i = await h.ev(`(() => { const x = dayRows(week, day).find(y => y.plain === ${JSON.stringify(EX)}); x.vr = "New press"; x.reps = "6-12"; if (${rir === 2}) x.rir = "1"; curEx = slideIx(dayRows(week, day), x); render(); return rows.indexOf(x); })()`);
    const type = async v => { await h.ev(`(() => { const x = rows[${i}]; x._setup = "load"; document.querySelector('.card[data-i="${i}"]').outerHTML = card(x, ${i}); })()`);
      await h.page.fill(`.card[data-i="${i}"] [data-mtop]`, String(v)); await h.page.press(`.card[data-i="${i}"] [data-mtop]`, "Tab"); await h.page.waitForTimeout(200); };
    const bump = () => h.page.evaluate(i => document.querySelector(`.card[data-i="${i}"] .bump`)?.innerText || "", i);
    if (top && !late) await type(top);
    await logSet(h, i, 0, 13, rir, load); await h.page.waitForTimeout(400);
    const r = { before: await bump() };
    if (late) { await type(top); r.after = await bump(); }
    r.top = await h.ev(`topOf(rows[${i}])`); r.errs = h.errs.slice(0, 3); await h.browser.close(); return r;
  };
  let r = await run(100); check("no maximum: a heavier load is offered", /Use 1[1-9]\d/i.test(r.before), r);
  r = await run(100, 100, true); check("maximum typed after the set: the heavier load goes away", /Use 1[1-9]\d/i.test(r.before) && r.after === "" && r.top === 100 && !r.errs.length, r);
  r = await run(100, 100); check("maximum typed before the set: no heavier load is offered", r.before === "" && r.top === 100, r);
  r = await run(90, 100); check("under the maximum: the offer stops at the maximum", /Use 100 kg/i.test(r.before), r);
  r = await run(100, 300); check("a maximum far above: no change", /Use 1[1-9]\d/i.test(r.before), r);
  r = await run(100, 100, true, 2); check("Kyle's set: 100 kg x 13, 2 left, plan 1, on Push", /Use 1\d\d/i.test(r.before) && r.after === "", r);
})();
