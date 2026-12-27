/* Kyle 27 Dec: "Too much wasted space here" on a finished set. Two finished sets share one line on a phone, one alone is a lower row,
   and each part (number, set, tick) keeps its own 44 px tap area. A row that cannot pair keeps the whole line. */
const { open, check } = require("../lib.js");
const S = (load, reps, o) => ({ load: String(load), reps: String(reps), rir: "0", part: "", side: "", v: "", ...o });
(async () => {
  const h = await open({ hash: "#train", now: "2026-12-23T09:00:00", token: true, touch: true, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-23" } }), P = h.page;
  await P.waitForTimeout(700);
  const C = await h.ev(`(() => { const r = rows.find(r => r.plain === "Hack squat" && r.week === week); while (r.s.length < 4) r.s.push({ ...r.s[0] }); r.sets = 4; goEx(slides(dayRows(week, day)).findIndex(g => g.includes(r)), false); return '.card[data-i="' + rows.indexOf(r) + '"]'; })()`);
  const put = async (sets, w = 402, ts = "") => { await P.setViewportSize({ width: w, height: 844 });
    await h.ev(`(() => { const r = rows[+${JSON.stringify(C)}.match(/\\d+/)[0]]; r.s.forEach((z, k) => Object.assign(z, { load: "", reps: "", rir: "", part: "", side: "", v: "" }, ${JSON.stringify(sets)}[k] || {})); trSetOpen = ""; settings.ts = "${ts}"; applyTheme(); render(); document.querySelector(${JSON.stringify(C)} + " .load").scrollIntoView({ block: "center" }); })()`); await P.waitForTimeout(250);
    return P.evaluate(c => [...document.querySelectorAll(c + " .set.saved")].map(e => { const b = e.getBoundingClientRect();
      // the height and width of the area where a tap really reaches each part
      const tap = [".n", ".fsl", ".save"].map(s => { const t = e.querySelector(s), r = t.getBoundingClientRect(), mx = r.x + r.width / 2, my = r.y + r.height / 2, hit = (x, y) => { const z = document.elementFromPoint(x, y); return !!z && z.closest("button") === t; }; let a = 0, d = 0; for (let y = -30; y <= 30; y++) a += hit(mx, my + y); for (let x = -30; x <= 30; x++) d += hit(mx + x, my); return [d, a]; });
      const f = e.querySelector(".fsl"), tk = e.querySelector(".save").getBoundingClientRect();
      const cut = [...f.children].some(z => { const g = document.createRange(); g.selectNodeContents(z); const q = g.getBoundingClientRect(); return q.width && (q.right > tk.x + 9 || q.top < b.top - 1 || q.bottom > b.bottom + 1); });
      return { y: Math.round(b.y), x: Math.round(b.x), h: Math.round(b.height), tap, cut }; }), C); };
  const lines = o => new Set(o.map(z => z.y)).size, // the equipment line above and the buttons below already reached a few px into the first and the last row
  ok44 = o => o.every((z, k) => z.tap.every(([a, b], j) => a >= 42 && b >= (k || j === 2 ? 41 : 33))), clean = o => o.every(z => !z.cut);
  const four = [S(250, 7), S(230, 9), S(230, 8, { part: "1" }), S(282.5, 12, { rir: "4", part: "2" })];
  for (const w of [390, 402, 430]) { const o = await put(four, w); check(`${w} px: four finished sets take two lines, nothing cut, 44 px taps`, lines(o) === 2 && o.every(z => z.h === 44) && clean(o) && ok44(o), o); }
  for (const [w, ts] of [[320, ""], [375, ""], [402, "l"], [402, "xl"]]) { const o = await put(four, w, ts); check(`${w} px ${ts}: no room for two, one set on each line`, lines(o) === 4 && clean(o), o); }
  for (const w of [320, 402]) { const o = await put([S(250, 7)], w); check(`${w} px: one finished set is a lower row with 44 px taps on the set and the tick`, o[0].h === 34 && clean(o) && o[0].tap.every(([a, b], j) => b >= (j ? 43 : 25)), o); }
  { const o = await put(four.slice(0, 3)); check("three finished sets: a pair, then one whole line", lines(o) === 2 && o[2].h === 44 && ok44(o.slice(0, 2)), o); }
  { const o = await put([S(250, 7), {}, S(230, 8), S(230, 8)]); check("a set skipped in between: no half line with a hole", lines(o) === 3, o); }
  const reps = () => h.ev(`rows[+${JSON.stringify(C)}.match(/\\d+/)[0]].s.map(z => z.reps).join()`);
  // what a tap does is as before
  await put(four.slice(0, 2)); const row = k => `${C} .set[data-k="${k}"] `;
  await P.waitForTimeout(1600);
  const tk = await P.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.right, r.y + r.height / 2]; }, row(0) + ".save");
  for (const d of [-7, -2]) await P.touchscreen.tap(tk[0] + d, tk[1]);   // past the 44 px around the circle
  check("a tap just beside the first tick does not add a partial to the next set", !(await P.getAttribute(row(1).trim(), "data-part")));
  await P.tap(row(1) + ".save"); const arm = await P.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [e.textContent, e.scrollWidth <= e.clientWidth + 1, r.right <= innerWidth]; }, row(1) + ".save");
  check("the first tap on a tick only asks Clear, in full", arm[0] === "Clear" && arm[1] && arm[2], arm);
  check("and the set is kept", await P.evaluate(s => !!document.querySelector(s), row(1) + ".fsl"));
  if (process.env.SHOT) await P.screenshot({ path: process.env.SHOT });
  await P.tap(row(1) + ".fsl"); await P.waitForTimeout(200); const op = await P.evaluate(([a, b]) => [a, b].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.width, r.height]; }), [row(0), row(1) + ".rir"]);
  check("a tap on a set opens its boxes on a whole line", op[0][0] > 380 && op[1][0] > 200, op);
  await h.ev(`(setTag(mk(rows[+${JSON.stringify(C)}.match(/\\d+/)[0]]), "uni"), 1)`); await put([]); { const o = await put([S(40, 7, { side: "8/7" }), S(40, 7, { side: "8/7" })]); check("left and right reps: whole lines, not cut", lines(o) === 2 && o.every(z => z.tap[1][0] > 40) && clean(o), o); }
  await h.ev(`(setTag(mk(rows[+${JSON.stringify(C)}.match(/\\d+/)[0]]), "uni"), 1)`);   // off again
  // first check of PR 759: set 2 jumps up beside set 1 on Save, so the second tap of a double tap found Save of set 3 under it
  for (const [taps, gap] of [[2, 120], [2, 250], [2, 700], [4, 180]]) { await put([S(250, 7)]); await P.waitForTimeout(1200);
    for (const [k, n] of [[2, "6"], [1, "8"]]) { await P.fill(row(k) + "[data-a=reps]", n); await P.tap(row(k) + '[data-a=rir][data-v="1"]'); }
    const q = await P.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, row(1) + ".save");
    for (let j = 0; j < taps; j++) { await P.touchscreen.tap(...q); await P.waitForTimeout(gap); }
    await P.waitForTimeout(400); const got = await reps(), err = await P.evaluate(c => document.querySelectorAll(c + " .set .err").length, C);
    check(`${taps} taps on Save, ${gap} ms apart: only that set is saved`, /^7,8,,/.test(got) && !err, [got, err]); }
  await P.tap(row(2) + '[data-a=rir][data-v="0"]');   // a new choice, then Save at once
  await P.tap(row(2) + ".save"); await P.waitForTimeout(400); check("and the next set saves with its own tap", /^7,8,6,/.test(await reps()));
  check("no page errors", !h.errs.length, h.errs); await h.browser.close();
})();
