/* Kyle 27 Dec, FS18: finished sets on a phone have no bar and stand two on a line beside Remove and Add a set. The set and its tick keep 44 px to tap.
   A long set takes more width and moves the next one down. The last taps of a quick double tap on Save never reach what moved under the finger. */
const { open, check } = require("../lib.js");
const S = (load, reps, o) => ({ load: String(load), reps: String(reps), rir: "0", part: "", side: "", v: "", ...o });
(async () => {
  const h = await open({ hash: "#train", now: "2026-12-23T09:00:00", token: true, touch: true, ls: { "gl.holdDone": 1, "gl.trHoldHint": 1, "gl.holdHint": 1, "gl.gymAsk": "2026-12-23" } }), P = h.page;
  await P.waitForTimeout(700);
  const C = await h.ev(`(() => { const r = rows.find(r => r.plain === "Hack squat" && r.week === week); while (r.s.length < 4) r.s.push({ ...r.s[0] }); r.sets = 4; goEx(slides(dayRows(week, day)).findIndex(g => g.includes(r)), false); return '.card[data-i="' + rows.indexOf(r) + '"]'; })()`);
  const put = async (sets, w = 402, ts = "") => { await P.setViewportSize({ width: w, height: w < 375 ? 1000 : 844 });
    await h.ev(`(() => { const r = rows[+${JSON.stringify(C)}.match(/\\d+/)[0]]; r.s.forEach((z, k) => Object.assign(z, { load: "", reps: "", rir: "", part: "", side: "", v: "" }, ${JSON.stringify(sets)}[k] || {})); trSetOpen = ""; settings.ts = "${ts}"; applyTheme(); $("view").innerHTML = ""; render(); document.querySelector(${JSON.stringify(C)} + " .load").scrollIntoView({ block: "center" }); })()`); await P.waitForTimeout(250); await P.evaluate(c => Promise.all([...document.querySelectorAll(c + " .save")].flatMap(e => e.getAnimations()).map(x => x.finished.catch(() => 0))), C);
    return P.evaluate(c => { const R = e => e.getBoundingClientRect(), all = [...document.querySelectorAll(c + " .set.saved")], less = R(document.querySelector(c + " [data-a=setless]")), more = R(document.querySelector(c + " [data-a=setmore]")), open = document.querySelector(c + " .set:not(.saved)"), z = all.length ? R(all[0]).height / all[0].offsetHeight : 1;
      // the height and width of the area where a tap really reaches each part
      const area = (e, f = 1) => { const r = R(e), mx = r.x + r.width * f / 2, my = r.y + r.height / 2, hit = (x, y) => { const q = document.elementFromPoint(x, y); return !!q && q.closest("button") === e; }; let a = 0, d = 0; for (let y = -40; y <= 40; y++) a += hit(mx, my + y); for (let x = -40; x <= 40; x++) d += hit(mx + x, my); return [d / z, a / z]; };
      const boxes = [less, more, ...all.map(R), ...(open ? [R(open)] : [])], meet = (a, b) => a.left < b.right - .6 && b.left < a.right - .6 && a.top < b.bottom - .6 && b.top < a.bottom - .6;
      return { over: boxes.some((a, i) => boxes.some((b, j) => j > i && meet(a, b))), beside: !!all.length && Math.abs(less.y - R(all[0]).y) < 4 && less.x >= R(all[0]).right, inside: boxes.every(b => b.left >= 0 && b.right <= innerWidth + 1), btn: [...document.querySelectorAll(c + " .mo-setab button:not(:disabled)")].map(e => area(e)),
        sets: all.map(e => { const t = R(e.querySelector(".save")), f = e.querySelector(".fsl"); return { y: Math.round(R(e).y), h: e.offsetHeight, bg: getComputedStyle(e).backgroundColor, tick: area(e.querySelector(".save")), set: area(f), say: getComputedStyle(f.querySelector("small"), "::before").content, box: f.children[1].innerText,
          cut: f.children[0].scrollWidth > f.children[0].clientWidth || [...f.children].some(q => { const g = document.createRange(); g.selectNodeContents(q); const r = g.getBoundingClientRect(); return r.width && (Math.min(r.right, R(q).right) > t.right - 27 * z || r.top < R(e).top - 4 * z || r.height > 40 * z || r.bottom > R(e).bottom + 1); }) }; }) }; }, C); };
  const lines = o => new Set(o.sets.map(z => z.y)).size, clean = o => !o.over && o.inside && o.sets.every(z => !z.cut && z.h === 44), ok44 = o => o.sets.every(z => z.tick[0] >= 42 && z.tick[1] >= 42 && z.set[1] >= 42 && z.set[0] >= 40);
  const four = [S(250, 7), S(230, 9), S(230, 8, { part: "1" }), S(210, 8)], hard = [S(282.5, 12, { rir: "4", part: "2" }), S(102.5, 12, { v: "str", rir: "" }), S(40, 7, { side: "8/7" }), S(20, 15, { part: "1", v: "drop" })];
  for (const w of [390, 402, 430]) for (const n of [1, 2, 3, 4]) { const o = await put(four.slice(0, n), w); check(`${w} px, ${n} finished: two on a line beside Remove and Add, nothing cut or on top of another, 44 px taps`, lines(o) === (n < 3 ? 1 : 2) && clean(o) && ok44(o) && o.beside && o.btn.every(b => b[0] >= 42 && b[1] >= 40), o); }
  for (const [w, ts] of [[320, ""], [375, ""], [402, "l"], [402, "xl"], [390, ""]]) for (const q of [four, hard]) { const o = await put(q, w, ts); check(`${w} px ${ts} ${q === hard ? "long sets" : "four sets"}: nothing cut or on top of another`, clean(o) && ok44(o) && o.beside, o); }
  const long = [S(1282.5, 12, { rir: "4", part: "4", v: "drop" }), S(1000, 20, { part: "4", v: "drop" }), S(102.5, 12, { rir: "4" })];
  for (const w of [320, 360, 375]) for (const ts of ["", "l", "xl"]) for (const q of [[S(250, 7)], [S(102.5, 12, { rir: "4" })], [S(1282.5, 12, { rir: "4" })], long, four]) { const o = await put(q, w, ts); check(`${w} px ${ts}, ${q.length} finished from ${q[0].load} kg: nothing cut or on top of another`, clean(o) && ok44(o), o); }
  for (const w of [320, 375, 390, 402]) for (const ts of ["", "l", "xl"]) for (const v of ["", "drop"]) { const o = await put([S(100, 8, { rir: "1", part: "4", v })], w, ts); check(`${w} px ${ts}, one finished with 4 partials ${v}: nothing cut or on top of another`, clean(o) && ok44(o), o); }
  { const o = await put([S(1282.5, 12, { rir: "4", part: "4", v: "snatchgrip" })], 320); check("a text that is too long ends in dots, it never wraps into the next row", clean(o) && ok44(o), o); }
  { const o = await put([S(250, 7)]); check("one finished set says its number and its reps in reserve", /Set/.test(o.sets[0].say) && /RIR/.test(o.sets[0].box), o.sets); check("a finished set has no bar behind it", o.sets[0].bg === "rgba(0, 0, 0, 0)", o.sets[0].bg); }
  { const o = await put([S(250, 7), {}, S(230, 8), S(230, 8)]); check("a set skipped in between: nothing on top of another", clean(o), o); }
  { const o = await put([{}, S(230, 8)]); check("set 1 not done yet: Remove and Add stay under the sets", !o.beside && !o.over, o); }
  { await put(four.slice(0, 2)); const at = () => P.evaluate(c => { const y = s => document.querySelector(c + s).getBoundingClientRect().y; return [y(' .set[data-k="0"]'), y(" .mo-setab"), Math.max(...[...document.querySelectorAll(c + ' .set')].map(e => e.getBoundingClientRect().y))]; }, C), a = await at(); await P.tap(`${C} .set[data-k="0"] .fsl`); await P.waitForTimeout(200); const b = await at(); await h.ev("render(), 1"); const d = await at();
    check("set 1 opens in its own place, and Remove and Add go under the sets, also after a redraw", Math.abs(a[0] - b[0]) < 6 && b[1] > b[2] && d[1] > d[2], [a, b, d]); }
  const reps = () => h.ev(`rows[+${JSON.stringify(C)}.match(/\\d+/)[0]].s.map(z => z.reps).join()`);
  // what a tap does is as before
  await put(four.slice(0, 2)); const row = k => `${C} .set[data-k="${k}"] `;
  await P.tap(row(1) + ".save"); const arm = await P.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return [e.textContent, e.scrollWidth <= e.clientWidth + 1, r.right <= innerWidth]; }, row(1) + ".save");
  check("the first tap on a tick only asks Clear, in full", arm[0] === "Clear" && arm[1] && arm[2], arm);
  check("and the set is kept", await P.evaluate(s => !!document.querySelector(s), row(1) + ".fsl"));
  if (process.env.SHOT) await P.screenshot({ path: process.env.SHOT });
  await P.tap(row(1) + ".fsl"); await P.waitForTimeout(200); const op = await P.evaluate(([a, b]) => [a, b].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.width, r.height]; }), [row(1), row(1) + ".rir"]);
  await P.tap(row(1) + ".n"); check("the number of an open set adds a partial", await h.ev(`rows[+${JSON.stringify(C)}.match(/\\d+/)[0]].s[1].part`) === "1");
  check("a tap on a set opens its boxes on a whole line", op[0][0] > 360 && op[1][0] > 200, op);
  // large text puts the RIR buttons of an open set on a second line: the next set must start below them
  for (const w of [320, 375, 390, 402]) for (const ts of ["", "l", "xl"]) for (const kind of ["sopen", "edited", "nosave"]) { await put([S(250, 7), S(230, 9, { part: "1" })], w, ts);
    const o = await P.evaluate(([s, kind]) => { const e = document.querySelector(s); if (kind === "sopen") e.querySelector(".fsl").click(); else e.classList.add(kind); const g = document.querySelector(s), R = q => q.getBoundingClientRect(); g.scrollIntoView({ block: "center" });
      return { hidden: g.scrollHeight - g.clientHeight, below: R(g.nextElementSibling).top - Math.max(...[...g.querySelectorAll("button,input")].map(q => R(q).bottom)), lost: [...g.querySelectorAll(".rir button")].filter(q => { const r = R(q), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !t || t.closest("button") !== q; }).map(q => q.textContent) }; }, [row(1).trim(), kind]);
    check(`${w} px ${ts}, set 2 ${kind}: each RIR button gets its own tap, the next set is below them and the partial line`, !o.lost.length && o.below > -1 && o.hidden < 6, o); }
  await put([S(250, 7)]); await P.waitForTimeout(1200); await P.fill(row(1) + "[data-a=reps]", "9"); await P.tap(row(1) + '[data-a=rir][data-v="2"]'); const mv = s => P.evaluate(s => document.querySelector(s).getAnimations({ subtree: true }).length, s);
  await P.tap(row(1) + ".save"); await P.waitForTimeout(60); const m1 = await mv(row(1).trim()); await P.waitForTimeout(1100); check("Save plays the motion once and it ends within a second", m1 >= 4 && await mv(row(1).trim()) === 0, m1);
  for (const w of [320, 390]) for (const n of [0, 1]) for (const gap of [90, 250]) { await put(four.slice(0, 2), w); const q = await P.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + 10, r.y + 22]; }, row(n) + ".fsl");
    await P.touchscreen.tap(...q); await P.waitForTimeout(gap); await P.touchscreen.tap(...q); await P.waitForTimeout(300); const g = await h.ev(`rows[+${JSON.stringify(C)}.match(/\\d+/)[0]].s.map(z => z.part || "").join()`), o = await P.evaluate(s => document.querySelector(s).classList.contains("sopen"), row(n).trim());
    check(`${w} px, double tap on set ${n + 1}, ${gap} ms apart: it opens and no partial is added`, !/\d/.test(g) && o, [g, o]); }
  // first check of PR 759: set 2 jumps up beside set 1 on Save, so the second tap of a double tap found Save of set 3 under it
  const count = () => h.ev(`rows[+${JSON.stringify(C)}.match(/\\d+/)[0]].sets`);
  for (const gap of [120, 300, 700]) { await put([]); await P.waitForTimeout(1200); await P.fill(row(0) + "[data-a=reps]", "7"); await P.tap(row(0) + '[data-a=rir][data-v="0"]'); const n0 = await count(), q = await P.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, row(0) + ".save");
    for (let j = 0; j < 3; j++) { await P.touchscreen.tap(...q); await P.waitForTimeout(gap); } check(`3 taps on Save of set 1, ${gap} ms apart: no set is added or removed`, await count() === n0 && /^7,,/.test(await reps()), [n0, await count(), await reps()]); }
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
