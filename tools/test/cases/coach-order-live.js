/* Kyle, 31 Dec: hard sets that are done lower the target of a later lift for the same muscle. The card of that lift is already on the page, so it changes when the set is saved. */
const { open, check, logSet } = require("../lib.js");
(async () => {
  const h = await open({ token: true, hash: "#train", now: "2026-12-14T09:00:00" }); await h.page.waitForTimeout(400);
  const [a, b] = await h.ev(`(() => { const R = dayRows(week, day), b = R.find((x, k) => R.slice(0, k).some(y => ORD.shares(x, y))), a = R.find(y => y !== b && ORD.shares(b, y)), p = rows.find(y => y.plain === b.plain && y.week === b.week - 1);
    { const v = D.lib.find(v => v && v[0] === b.plain); while (v.length < 21) v.push(""); v[20] = "TA"; } p.load = "20"; p.at = "2026-12-07T18:00"; [14, 13, 12].forEach((r, k) => Object.assign(p.s[k], { reps: String(r), rir: "1", load: "20", split: "10/5/5" })); render(); return [rows.indexOf(a), rows.indexOf(b)]; })()`);
  await h.page.waitForTimeout(300);
  const seen = () => h.ev(`document.querySelector('.card[data-i="${b}"] .coach').textContent.match(/× (\\d+)/)[1]`), box = `.card[data-i="${b}"] .set[data-k="0"] input[data-a="reps"]`, one = await seen();
  await h.page.evaluate(q => { document.querySelector(q).value = "11"; }, box);
  const plates = `.card[data-i="${b}"] [data-a="horn"]`, onPlates = () => h.page.$$eval(plates, l => l.map(e => e.value).join("/"));
  await h.page.evaluate(q => document.querySelectorAll(q).forEach((e, k) => { e.value = [5, 7.5, 10][k]; e.dispatchEvent(new Event("input", { bubbles: true })); }), plates);
  for (let k = 0; k < 3; k++) { await logSet(h, a, k, 10, 0, 30); await h.page.waitForTimeout(1500); }
  check("3 sets of the lift above are saved: the next card shows fewer reps", +await seen() < +one, [one, await seen()]);
  check("... and reps already typed there stay", await h.page.inputValue(box) === "11", await h.page.inputValue(box));
  check("... and so do the plates typed there", await onPlates() === "5/7.5/10" && await h.page.inputValue(`.card[data-i="${b}"] [data-a="load"]`) === "22.5", await onPlates());
  // only a note is typed: the weight box follows the new target, or the old weight is saved
  const box2 = await h.ev(`(() => { const R = dayRows(week, day), a = rows[${a}], b = rows[${b}], p = rows.find(y => y.plain === b.plain && y.week === b.week - 1); D.lib.find(v => v && v[0] === b.plain)[20] = ""; p.load = "40"; ls.del("gl.loaddraft"); ls.del("gl.tdraft");
    b.rir = "0"; [range(b.reps)[0], range(b.reps)[0], range(b.reps)[0]].forEach((r, k) => Object.assign(p.s[k], { reps: String(r), rir: "0", load: "40", split: "" })); const s = a.s; a.s = s.map(z => ({ ...z, reps: "", rir: "" })); render();
    const c = document.querySelector('.card[data-i="${b}"]'), n = document.createElement("textarea"), was = c.querySelector("[data-a=load]").value; n.value = "seat 4"; c.append(n); a.s = s; orderCards(a);
    const d = document.querySelector('.card[data-i="${b}"]'); return { was, box: d.querySelector("[data-a=load]").value, note: d.querySelector("textarea:last-child")?.value, coach: coach(b).load }; })()`);
  check("a note is typed there: the weight box still follows the new target, and the note stays", +box2.box === box2.coach && +box2.box < +box2.was && box2.note === "seat 4", box2);
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
})();
