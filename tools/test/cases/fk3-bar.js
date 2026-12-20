/* Kyle 19 Dec 14:03 + 15:06 (picked FK3): after the last planned set the recap no longer opens at once. Train stays open
   with a bar: Coach pick (the muscle group most short this week), Your own (the exercise list), Finish (the recap).
   Deliberate change: before 1.219.0 the recap opened as soon as every planned set was saved. */
const { open, check } = require('../lib.js');
(async () => {
  const h = await open({ hash: '#train', now: '2026-12-19T10:00:00' })   // a Saturday = D6 of week 1: on a rest day Train has no deck, so the bar cannot show;
  const fill = () => h.ev(`(() => { week = 1; day = "D6"; for (const x of dayRows(1, "D6")) for (let q = 0; q < x.sets; q++) if (!x.s[q].reps) put(x, q); render(); })()`);
  await h.page.waitForTimeout(800);
  await h.ev(`window.put = (x, q) => { x.s[q] = { reps: "10", rir: "2", load: "20", split: "", part: "", side: "", v: "" }; const v = D.log[x.r - 5]; v[8 + 2 * q] = "10"; v[9 + 2 * q] = "2"; v[29 + q] = "20"; }`);
  // the other days of week 1 are finished with one set per exercise, so this week has a real gap to fill
  await h.ev(`(() => { const f = ls.get("gl.fin", {}); for (const c of weekCodes().filter(c => c !== "D6")) { for (const x of dayRows(1, c)) put(x, 0); f["1|" + c] = 1; } ls.set("gl.fin", f); })()`);
  await fill(); await h.page.waitForTimeout(600);
  const st = () => h.ev(`({ bar: !!document.querySelector('.fkbar'), text: document.querySelector('.fkbar p')?.textContent || "", deck: !!document.getElementById('deck'), coach: !!document.querySelector('[data-act=fkcoach]'), done: dayDone(1, "D6"), pick: (p => p && { g: p.g, short: p.short, n: p.n, ex: p.x.plain, r: p.x.r, day: p.x.day })(fkPick(1, "D6")), rowsN: dayRows(1, "D6").length })`);
  const a = await st();
  check('every planned set saved: Train stays open with the bar, no recap', a.done && a.bar && a.deck, a);
  check('the week has a gap, so there is a coach pick', !!a.pick, a.pick);
  // RW123 (Kyle 20 Dec, deliberate spec change): with no muscle short the bar says "Your session is done." in place of "Plan done. Every muscle ..."
  check('the bar says the plan is done and names the coach pick', a.pick ? /^Plan done\./.test(a.text) && a.text.includes('Coach pick:') && a.coach : /^Your session is done\. If you are up for it, you can add more to today's plan\.$/.test(a.text), a.text);
  if (a.pick) {
    await h.page.click('[data-act=fkcoach]'); await h.page.waitForTimeout(500);
    const b = await st();
    check('Coach pick adds work, so the bar goes until it is done', !b.bar && !b.done && b.deck, b);
    const sent = JSON.stringify(await h.ev('ls.get("gl.queue", [])')) + h.writes.join(' ');
    check('the added work is saved to the Log', sent.includes('Log!D' + a.pick.r) || (b.rowsN === a.rowsN + 1 && sent.includes('(added)')), sent.slice(-200));
    await fill(); await h.page.waitForTimeout(500);
    const c = await st();
    check('after the coach sets are saved, the gap is smaller, not raised by the new sets', c.bar && (!c.pick || c.pick.g !== a.pick.g || c.pick.short < a.pick.short), [a.pick, c.pick]);
  }
  await h.page.click('.fkbar [data-act=addex]'); await h.page.waitForTimeout(400);
  check('Add an exercise (was Your own) opens the exercise list', await h.ev('!!document.querySelector("#picker") && !document.querySelector("#picker").hidden'), '');
  await h.ev('closePicker()'); await h.page.waitForTimeout(300);
  await h.page.focus('.fkbar .fkslide'); await h.page.keyboard.press('Enter'); await h.page.waitForTimeout(1300);   // RW123: Finish is the slider now
  const d = await st();
  check('Slide to finish opens the recap and the bar goes', !d.bar && !d.deck, d);
  check('no errors', !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
