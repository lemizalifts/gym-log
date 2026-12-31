/* Kyle, 31 Dec: hard sets that are done lower the target of a later lift for the same muscle. The card of that lift is already on the page, so it changes when the set is saved. */
const { open, check, logSet } = require("../lib.js");
(async () => {
  const h = await open({ token: true, hash: "#train", now: "2026-12-14T09:00:00" }); await h.page.waitForTimeout(400);
  const [a, b] = await h.ev(`(() => { const R = dayRows(week, day), b = R.find((x, k) => R.slice(0, k).some(y => ORD.shares(x, y))), a = R.find(y => y !== b && ORD.shares(b, y)), p = rows.find(y => y.plain === b.plain && y.week === b.week - 1);
    p.load = "20"; p.at = "2026-12-07T18:00"; [14, 13, 12].forEach((r, k) => Object.assign(p.s[k], { reps: String(r), rir: "1", load: "20" })); render(); return [rows.indexOf(a), rows.indexOf(b)]; })()`);
  await h.page.waitForTimeout(300);
  const seen = () => h.ev(`document.querySelector('.card[data-i="${b}"] .coach').textContent.match(/× (\\d+)/)[1]`), box = `.card[data-i="${b}"] .set[data-k="0"] input[data-a="reps"]`, one = await seen();
  await h.page.evaluate(q => { document.querySelector(q).value = "11"; }, box);
  for (let k = 0; k < 3; k++) { await logSet(h, a, k, 10, 0, 30); await h.page.waitForTimeout(1500); }
  check("3 sets of the lift above are saved: the next card shows fewer reps", +await seen() < +one, [one, await seen()]);
  check("... and reps already typed there stay", await h.page.inputValue(box) === "11", await h.page.inputValue(box));
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
})();
