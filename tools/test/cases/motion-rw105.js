/* RW105 look A (Kyle 20 Dec): Remove a set and Add a set are two equal buttons under the set rows. Add: the new row slides out
   from under the last one and a + flies to the new set number. Remove: the last row slides back up and goes. Both buttons stay
   on the card and turn grey when they cannot be used. Reduce motion: the rows change with no movement. */
const { open, check } = require("../lib.js");
const NOW = "2026-12-19T10:00:00";   // a Saturday; the test sets week 1, D6 so Train shows an exercise card
const st = h => h.ev(`(() => { const c = document.querySelector('.card[data-i]'), x = rows[+c.dataset.i], q = s => c.querySelector('.mo-setab [data-a=' + s + ']');
  const box = b => b && (r => ({ w: Math.round(r.width), h: Math.round(r.height), tap: Math.round(Math.max(r.height, parseFloat(getComputedStyle(b, "::after").height) || 0)), l: Math.round(r.left), t: Math.round(r.top) }))(b.getBoundingClientRect());
  return { sets: x.sets, base: x.setsBase, col: D.log[x.r - 5][3], r: x.r, rowsShown: c.querySelectorAll('.set[data-k]').length, oldCtl: !!c.querySelector('.setadj'),
    less: box(q('setless')), more: box(q('setmore')), lessOff: !!(q('setless') || {}).disabled, moreOff: !!(q('setmore') || {}).disabled,
    lessTxt: (q('setless') || {}).textContent, moreTxt: (q('setmore') || {}).textContent }; })()`);
const tap = (h, a) => h.page.evaluate(a => document.querySelector(".card[data-i] .mo-setab [data-a=" + a + "]").click(), a);   // by script: the tab bar can cover the button
const moving = h => h.page.evaluate(() => ({ wrap: document.querySelectorAll(".card[data-i] .mo-setw").length, clip: [...document.querySelectorAll(".card[data-i] .mo-setw")].some(w => getComputedStyle(w).display !== "contents"), fly: document.querySelectorAll(".mo-setfly").length,
  numHidden: [...document.querySelectorAll(".card[data-i] .set .n")].some(n => n.style.color === "transparent") }));
const two = (name, s) => {
  check(name + ": two buttons, Remove a set on the left and Add a set on the right", !s.oldCtl && s.less && s.more && /Remove a set/.test(s.lessTxt) && /Add a set/.test(s.moreTxt) && s.less.l < s.more.l && s.less.t === s.more.t, s);
  if (name === "phone") check(name + ": both are tags with a tap area of 44 px", s.less.h < 34 && s.less.tap >= 44 && s.more.tap >= 44, [s.less, s.more]);   // Kyle 24 Dec: tags like History
  else check(name + ": both buttons are 34 px high and the same width", s.less.h >= 34 && s.more.h >= 34 && Math.abs(s.less.w - s.more.w) <= 1, [s.less, s.more]);
};
(async () => {
  // ---- phone ----
  let h = await open({ hash: "#train", now: NOW });
  await h.ev('(week = 1, day = "D6", curEx = 0, render())'); await h.page.waitForTimeout(600);
  const a = await st(h); two("phone", a);
  check("phone: no horizontal scroll", await h.page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0);
  // Add: the real plan changes (Log col D, sent to the sheet) and the new row slides in
  await tap(h, "setmore"); await h.page.waitForTimeout(80);
  const m1 = await moving(h), b = await st(h);
  check("Add a set adds one row and saves the new count for this row only", b.sets === a.sets + 1 && b.base === a.sets + 1 && b.rowsShown === a.rowsShown + 1 && b.col === String(b.base), [a, b]);
  const sent = JSON.stringify(await h.ev('ls.get("gl.queue", [])')) + h.writes.join(" ");
  check("the new count goes to the sheet (Log col D)", sent.includes("Log!D" + b.r), sent.slice(-200));
  check("Add: the new row is in a clipping wrapper and the + is flying", m1.wrap === 1 && m1.fly === 1 && m1.numHidden, m1);
  await h.page.evaluate(() => document.querySelector(".card[data-i] .mo-setw [data-a=reps]").focus());   // a reps box tapped while the row slides
  await h.page.waitForTimeout(900);
  const m2 = await moving(h);
  check("Add: a reps box tapped during the slide keeps its focus", await h.page.evaluate(() => document.activeElement && document.activeElement.matches(".card[data-i] .set:last-of-type [data-a=reps], .card[data-i] .mo-setw [data-a=reps]")));
  check("Add: after the motion the wrapper no longer clips, the flying + is gone and the number shows", !m2.clip && !m2.fly && !m2.numHidden, m2);
  // Remove: the real plan changes and a copy of the old last row slides back up
  await tap(h, "setless"); await h.page.waitForTimeout(80);
  const m3 = await moving(h), c = await st(h);
  check("Remove a set takes one row away and saves the count", c.sets === a.sets && c.rowsShown === a.rowsShown && c.col === String(a.sets), c);
  check("Remove: the old last row slides away in a clipping wrapper", m3.wrap === 1, m3);   // the copy has no data-k, so code that finds a row by number never picks it
  check("Remove: the sliding copy cannot be tapped", await h.page.evaluate(() => { const w = document.querySelector(".card[data-i] .mo-setw .set"); return !!w && w.inert; }));
  await h.page.waitForTimeout(500);
  check("Remove: the copy is gone after the motion", !(await moving(h)).wrap && (await st(h)).rowsShown === a.rowsShown);
  // the most sets: Add turns grey
  for (let k = 0; k < 8 && !(await st(h)).moreOff; k++) { await tap(h, "setmore"); await h.page.waitForTimeout(120); }
  const mx = await st(h);
  check("Add a set is greyed out at the most sets a row holds (5)", mx.moreOff && mx.base === 5 && !mx.lessOff, mx);
  // down to 1 set: Remove turns grey
  for (let k = 0; k < 8 && !(await st(h)).lessOff; k++) { await tap(h, "setless"); await h.page.waitForTimeout(120); }
  const mn = await st(h);
  check("Remove a set is greyed out at 1 set", mn.lessOff && mn.sets === 1 && mn.rowsShown === 1 && !mn.moreOff, mn);
  await tap(h, "setless"); await h.page.waitForTimeout(100);
  check("a grey Remove a set does nothing", (await st(h)).sets === 1);
  await h.page.waitForTimeout(500);
  check("phone: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- reduce motion: the rows change at once, nothing moves ----
  h = await open({ hash: "#train", now: NOW, settings: { motion: "less" } });
  await h.ev('(week = 1, day = "D6", curEx = 0, render())'); await h.page.waitForTimeout(600);
  const r0 = await st(h);
  await tap(h, "setmore"); await h.page.waitForTimeout(30);
  const r1 = await st(h), rm1 = await moving(h);
  check("reduce motion: Add a set adds the row at once with no slide and no flying +", r1.rowsShown === r0.rowsShown + 1 && !rm1.wrap && !rm1.fly && !rm1.numHidden, [r1, rm1]);
  await tap(h, "setless"); await h.page.waitForTimeout(30);
  const r2 = await st(h), rm2 = await moving(h);
  check("reduce motion: Remove a set takes the row away at once", r2.rowsShown === r0.rowsShown && !rm2.wrap, [r2, rm2]);
  check("reduce motion: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();

  // ---- PC ----
  h = await open({ hash: "#train", now: NOW, vp: [1440, 900] });
  await h.ev('(week = 1, day = "D6", curEx = 0, render())'); await h.page.waitForTimeout(600);
  check("PC: the desktop layout is on", await h.ev('document.documentElement.classList.contains("dsk")'));
  const p0 = await st(h); two("PC", p0);
  await tap(h, "setmore"); await h.page.waitForTimeout(900);
  check("PC: Add a set adds one row", (await st(h)).rowsShown === p0.rowsShown + 1);
  await tap(h, "setless"); await h.page.waitForTimeout(500);
  check("PC: Remove a set takes it away again", (await st(h)).rowsShown === p0.rowsShown);
  check("PC: no page errors", !h.errs.length, h.errs.slice(0, 3)); await h.browser.close();
})();
